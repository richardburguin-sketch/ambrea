import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAlbums } from '../albums/store';
import type { Album } from '../albums/types';
import type { PhotoRecord } from '../library/types';
import { brand } from '../ui/brand/tokens';
import { Dialog } from '../ui/Dialog';
import { ensureReadAccess } from './access';
import {
  ExportUnavailable,
  exportAlbum,
  exportCover,
  exportWarnings,
  type ExportKind,
  type ExportRequest,
  type ExportResult,
  type WarningKind,
} from './exportAlbum';
import { PRINT_PROFILES, printSpec, type PrintProfileId } from './profiles';

type Phase =
  | { name: 'choose' }
  | { name: 'running'; done: number; total: number; remainingMs?: number }
  | { name: 'done'; result: ExportResult; fileName: string }
  | { name: 'error' };

// EV-21 (D-51 provisional): chosen by intention, the book first, then the family, then the rest
const KINDS: ExportKind[] = ['print', 'share', 'jpg'];
const WARNING_KINDS: WarningKind[] = ['lowQuality', 'emptySlots', 'emptyPages', 'duplicates'];

/**
 * Time left, from the pace of the pages already done (A-J3.5-RM-05); unknown until two pages are
 * done, so the first, slower page (fonts, first photos) does not mislead.
 */
export function remainingMs(startedAt: number, now: number, done: number, total: number) {
  if (done < 2 || total <= done) return undefined;
  return ((now - startedAt) / done) * (total - done);
}

/** Characters and endings Windows does not accept in a file name */
const safeName = (name: string) =>
  name
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\\/:*?"<>|]+/g, '-')
    .replace(/[. ]+$/, '')
    .trim();

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Opens a file made here in a new tab (the phone's viewer for a PDF); its address lives a while */
function openFile(blob: Blob) {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
}

/** Page count read out to screen readers: by steps of about 10 %, and the last page */
const announced = (done: number, total: number) => {
  if (total <= 0) return 0;
  if (done >= total) return total;
  const step = Math.ceil(total / 10);
  return Math.floor(done / step) * step;
};

const megabytes = (bytes: number) => Math.max(0.1, Math.round(bytes / 1e5) / 10);

/** « Exporter l'album » (J4, decision D-16): PDF for a printer, JPG page by page, light PDF. */
export function ExportDialog({
  album,
  byFingerprint,
  onClose,
  onGoToPage,
}: {
  album: Album;
  byFingerprint: Map<string, PhotoRecord>;
  onClose(): void;
  onGoToPage(pageIndex: number): void;
}) {
  const { t, i18n } = useTranslation();
  const setColophon = useAlbums((s) => s.setColophon);
  const [kind, setKind] = useState<ExportKind>('print');
  const [profile, setProfile] = useState<PrintProfileId>('saal');
  const [phase, setPhase] = useState<Phase>({ name: 'choose' });
  const abort = useRef<AbortController | null>(null);
  const colophon = album.colophon !== false;
  const warnings = useMemo(() => exportWarnings(album, byFingerprint), [album, byFingerprint]);
  const unavailable = kind === 'print' && !printSpec(profile, album.format);
  const profileName = t(`export.profiles.${profile}`);

  const fileName = (k: ExportKind) =>
    safeName(
      k === 'print'
        ? t('export.files.print', { title: album.title, profile: profileName })
        : k === 'jpg'
          ? t('export.files.jpg', { title: album.title })
          : t('export.files.share', { title: album.title }),
    );

  const request = (k: ExportKind): ExportRequest => ({
    album,
    byFingerprint,
    kind: k,
    profile,
    colophon: colophon ? brand.colophon : null,
    shareColophon: brand.colophon,
    producer: brand.name,
    jpegName: (n, total) =>
      safeName(
        t('export.files.page', {
          title: album.title,
          number: String(n).padStart(String(total).length < 2 ? 2 : String(total).length, '0'),
        }),
      ),
  });

  const photoSources = () => {
    const ids: string[] = [];
    for (const page of album.layout?.pages ?? []) {
      for (const slot of page.slots) {
        const photo = slot ? byFingerprint.get(slot.fingerprint) : undefined;
        if (photo) ids.push(photo.sourceId);
      }
    }
    return ids;
  };

  const start = async () => {
    // Shown at once, so a double click does not start a second export (review of PR #12)
    setPhase({ name: 'running', done: 0, total: 0 });
    setStopping(false);
    const startedAt = performance.now();
    const controller = new AbortController();
    abort.current = controller;
    try {
      // While the click still counts as a user gesture: read access to the folders
      await ensureReadAccess(photoSources());
      const result = await exportAlbum({
        ...request(kind),
        signal: controller.signal,
        onProgress: (done, total) =>
          setPhase({
            name: 'running',
            done,
            total,
            remainingMs: remainingMs(startedAt, performance.now(), done, total),
          }),
      });
      const name = fileName(kind);
      download(result.blob, name);
      setPhase({ name: 'done', result, fileName: name });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setPhase({ name: 'choose' });
      } else {
        console.error('Ambrea: export failed', error instanceof ExportUnavailable ? '' : error);
        setPhase({ name: 'error' });
      }
    } finally {
      abort.current = null;
    }
  };

  const [coverError, setCoverError] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [printerOpen, setPrinterOpen] = useState(false);
  const downloadCover = async () => {
    setCoverError(false);
    try {
      await ensureReadAccess(photoSources());
      const blob = await exportCover(request('print'));
      download(
        blob,
        safeName(t('export.files.cover', { title: album.title, profile: profileName })),
      );
    } catch (error) {
      console.error('Ambrea: cover export failed', error);
      setCoverError(true);
    }
  };

  const running = phase.name === 'running';
  const number = new Intl.NumberFormat(i18n.language);

  return (
    <Dialog
      title={t('export.title')}
      onClose={() => {
        abort.current?.abort();
        onClose();
      }}
      testId="export-dialog"
      actions={
        running ? (
          // EV-35: « Arrêt en cours… » at once, the export stops at the end of the page in hand
          <button
            type="button"
            className="button button--secondary"
            // aria-disabled: the keyboard focus stays on the button (review of PR #38)
            aria-disabled={stopping || undefined}
            data-testid="export-stop"
            onClick={() => {
              if (stopping) return;
              setStopping(true);
              abort.current?.abort();
            }}
          >
            {t(stopping ? 'export.stopping' : 'export.cancel')}
          </button>
        ) : phase.name === 'done' ? (
          <button type="button" className="button" onClick={onClose}>
            {t('export.close')}
          </button>
        ) : (
          <>
            <button type="button" className="button button--secondary" onClick={onClose}>
              {t('export.close')}
            </button>
            <button
              type="button"
              className="button"
              disabled={unavailable}
              onClick={() => void start()}
            >
              {t('export.start')}
            </button>
          </>
        )
      }
    >
      {phase.name === 'running' && (
        <div className="export__progress">
          <p aria-hidden="true">
            {phase.total > 0
              ? t('export.progress', { done: phase.done, total: phase.total })
              : t('export.preparing')}
          </p>
          <progress
            max={phase.total || 1}
            value={phase.done}
            aria-label={t('export.progressLabel')}
          />
          {phase.remainingMs !== undefined && (
            <p className="export__remaining" data-testid="export-remaining">
              {phase.remainingMs < 60_000
                ? t('export.remainingSoon')
                : t('export.remaining', { count: Math.ceil(phase.remainingMs / 60_000) })}
            </p>
          )}
          {/* Screen readers hear the progress by steps of 10 %, not at every page */}
          <p className="visually-hidden" role="status">
            {announced(phase.done, phase.total) > 0
              ? t('export.progress', {
                  done: announced(phase.done, phase.total),
                  total: phase.total,
                })
              : t('export.preparing')}
          </p>
        </div>
      )}

      {phase.name === 'done' && (
        <div className="export__done" role="status">
          <p>
            <strong>{t('export.done.title')}</strong>
          </p>
          <p>
            {t('export.done.file', {
              name: phase.fileName,
              size: number.format(megabytes(phase.result.blob.size)),
            })}
          </p>
          {/* EV-82, D-71: see the album at once; a button, as browsers block opening by themselves */}
          {phase.result.blob.type === 'application/pdf' && (
            <button
              type="button"
              className="button button--secondary"
              data-testid="export-open"
              onClick={() => openFile(phase.result.blob)}
            >
              {t('export.done.open')}
            </button>
          )}
          {phase.result.reduced > 0 && (
            <p className="export__warn">
              {t('export.done.reduced', { count: phase.result.reduced })}
            </p>
          )}
          {phase.result.missing > 0 && (
            <p className="export__warn">
              {t('export.done.missing', { count: phase.result.missing })}
            </p>
          )}
          {phase.result.tooLarge && <p className="export__warn">{t('export.done.tooLarge')}</p>}
          {kind === 'print' && (
            <>
              <p>{t('export.done.coverApart')}</p>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => void downloadCover()}
              >
                {t('export.done.cover')}
              </button>
              {coverError && (
                <p className="export__warn" role="alert">
                  {t('export.error')}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {phase.name === 'error' && (
        <p className="export__warn" role="alert">
          {t('export.error')}
        </p>
      )}

      {phase.name === 'choose' && (
        <>
          {warnings.firstPage !== null && (
            // Proofreading before the export (D-40, EV-55): each warning with its own page (EV-37)
            <div role="note" data-testid="export-warnings">
              <ul className="export__warnings">
                {WARNING_KINDS.filter((kind) => warnings[kind] > 0).map((kind) => (
                  <li key={kind} className="export__warning">
                    <span>{t(`export.warnings.${kind}`, { count: warnings[kind] })}</span>
                    <button
                      type="button"
                      className="button button--quiet"
                      onClick={() => onGoToPage(warnings.pages[kind] ?? 0)}
                    >
                      {t('export.warnings.goToPage', { number: (warnings.pages[kind] ?? 0) + 1 })}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <fieldset className="export__kinds">
            <legend className="field__label">{t('export.kindLabel')}</legend>
            {KINDS.map((k) => (
              <label key={k} className="export__kind">
                <input
                  type="radio"
                  name="export-kind"
                  value={k}
                  checked={kind === k}
                  onChange={() => setKind(k)}
                />
                <span>
                  <strong>{t(`export.kinds.${k}.title`)}</strong>
                  <span className="field__help">{t(`export.kinds.${k}.help`)}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {kind === 'print' && (
            // EV-21: the printer is a detail, folded away while the default suits
            <details
              className="field export__printer"
              open={printerOpen || unavailable}
              onToggle={(event) => setPrinterOpen(event.currentTarget.open)}
            >
              <summary data-testid="export-printer-summary">
                {t('export.printerSummary', { printer: t(`export.profiles.${profile}`) })}
              </summary>
              <label className="field__label" htmlFor="export-profile">
                {t('export.profileLabel')}
              </label>
              <select
                id="export-profile"
                className="field__input"
                value={profile}
                onChange={(event) => setProfile(event.target.value as PrintProfileId)}
              >
                {PRINT_PROFILES.map((p) => (
                  <option key={p} value={p}>
                    {t(`export.profiles.${p}`)}
                  </option>
                ))}
              </select>
              {unavailable ? (
                <p className="export__warn">{t('export.unavailable')}</p>
              ) : (
                <p className="field__help">{t('export.printHelp')}</p>
              )}
            </details>
          )}

          {kind === 'share' ? (
            // EV-52 (D-32): the mention is part of the PDF to share
            <p className="field__help" data-testid="share-colophon">
              {t('export.colophonShare', { colophon: brand.colophon })}
            </p>
          ) : (
            <label className="export__colophon">
              <input
                type="checkbox"
                checked={colophon}
                onChange={(event) => void setColophon(album.id, event.target.checked)}
              />
              <span>{t('export.colophon', { colophon: brand.colophon })}</span>
            </label>
          )}
        </>
      )}
    </Dialog>
  );
}
