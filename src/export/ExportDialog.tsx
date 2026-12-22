import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { backOf, backUsed, spineTitle } from '../editor/layout';
import { BACK } from '../editor/types';
import { useAlbums } from '../albums/store';
import type { Album } from '../albums/types';
import type { PhotoRecord } from '../library/types';
import { useThumbnailUrl } from '../library/useObjectUrls';
import { brand } from '../ui/brand/tokens';
import { Dialog } from '../ui/Dialog';
import { ensureReadAccess } from './access';
import {
  ExportUnavailable,
  exportAlbum,
  exportCover,
  exportCoverSheet,
  exportWarnings,
  printCoverSheet,
  type ExportKind,
  type ExportRequest,
  type ExportResult,
  type WarningItem,
} from './exportAlbum';
import { PRINT_PROFILES, printSpec, type PrintProfileId } from './profiles';

type Phase =
  /** D-97: only the photos and pages concerned; skipped when there is none */
  | { name: 'check' }
  | { name: 'choose' }
  | { name: 'running'; done: number; total: number; remainingMs?: number }
  | { name: 'done'; result: ExportResult; fileName: string }
  | { name: 'error' };

// EV-21 (D-51 provisional): chosen by intention, the book first, then the family; JPG pages folded away
const MAIN_KINDS: ExportKind[] = ['print', 'share'];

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

/** A photo or a page to check, with what it looks like, and the way to it (D-97) */
function CheckItem({
  item,
  photo,
  onGo,
}: {
  item: WarningItem;
  photo?: PhotoRecord;
  onGo(): void;
}) {
  const { t } = useTranslation();
  const url = useThumbnailUrl(photo?.id ?? null);
  const page = item.page + 1;
  const values = { page, count: item.count, other: (item.other ?? 0) + 1 };
  const isBack = item.page === BACK;
  return (
    <li className="export__check">
      <span className="export__check-photo" aria-hidden="true">
        {url && <img src={url} alt="" />}
      </span>
      <span className="export__check-text">
        <strong>
          {isBack
            ? t(item.kind === 'missing' ? 'export.check.backMissing' : 'export.check.back')
            : t(`export.check.${item.kind}.title`, values)}
        </strong>
        <span className="field__help">{t(`export.check.${item.kind}.help`, values)}</span>
        <button type="button" className="export__check-go" onClick={onGo}>
          {isBack ? t('export.warnings.goToBack') : t('export.warnings.goToPage', { number: page })}
        </button>
      </span>
    </li>
  );
}

/**
 * « Imprimer ou partager », step by step (D-98, EV-93; J4, decision D-16): check the photos
 * concerned, choose the book, the PDF for the family or JPG pages, then the file and what to do
 * with it. Over the whole screen, the layout staying as it was underneath.
 */
export function ExportDialog({
  album,
  byFingerprint,
  onClose,
  onGoToPage,
}: {
  album: Album;
  byFingerprint: Map<string, PhotoRecord>;
  onClose(): void;
  onGoToPage(pageIndex: number, slot?: number): void;
}) {
  const { t, i18n } = useTranslation();
  const setColophon = useAlbums((s) => s.setColophon);
  const [kind, setKind] = useState<ExportKind>('print');
  const [profile, setProfile] = useState<PrintProfileId>('saal');
  const abort = useRef<AbortController | null>(null);
  const colophon = album.colophon !== false;
  const warnings = useMemo(() => exportWarnings(album, byFingerprint), [album, byFingerprint]);
  // Decided when opening: the number of steps never changes on the way
  const [toCheck] = useState(warnings.items.length > 0);
  const [phase, setPhase] = useState<Phase>(toCheck ? { name: 'check' } : { name: 'choose' });
  const [otherOpen, setOtherOpen] = useState(false);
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
    for (const page of album.layout ? [...album.layout.pages, backOf(album.layout)] : []) {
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
  // One sheet where the printer gives its measures; otherwise the front, and the back if used
  const sheet = printCoverSheet(album, profile);
  const hasBack = Boolean(album.layout && backUsed(album.layout));
  const downloadCover = async (part: 'sheet' | 'cover' | 'back') => {
    setCoverError(false);
    try {
      await ensureReadAccess(photoSources());
      const blob =
        part === 'sheet'
          ? await exportCoverSheet(request('print'))
          : await exportCover(request('print'), part === 'back' ? 'back' : 'front');
      download(
        blob,
        safeName(t(`export.files.${part}`, { title: album.title, profile: profileName })),
      );
    } catch (error) {
      console.error('Ambrea: cover export failed', error);
      setCoverError(true);
    }
  };

  const running = phase.name === 'running';
  const number = new Intl.NumberFormat(i18n.language);

  const steps = toCheck ? ['check', 'choose', 'done'] : ['choose', 'done'];
  const stepName = phase.name === 'running' || phase.name === 'error' ? 'choose' : phase.name;
  const step = steps.indexOf(stepName) + 1;
  const stepRef = useRef<HTMLDivElement>(null);

  const back = () => {
    if (running) {
      if (stopping) return;
      setStopping(true);
      abort.current?.abort();
    } else if (phase.name === 'done') setPhase({ name: 'choose' });
    else if (stepName === 'choose' && toCheck) setPhase({ name: 'check' });
    else onClose();
  };
  const title =
    phase.name === 'check'
      ? t('export.check.title', { count: warnings.items.length })
      : phase.name === 'running'
        ? t('export.preparingTitle')
        : phase.name === 'done'
          ? t('export.done.title')
          : t('export.kindLabel');
  const kindOption = (k: ExportKind) => (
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
  );

  return (
    // One window per step: it starts at its top, read out from « Étape 2 sur 3 », and the phone's
    // back goes one step back each time
    <Dialog
      key={stepName}
      fullScreen
      initialFocus={stepRef}
      title={title}
      header={
        <div
          ref={stepRef}
          tabIndex={-1}
          className="export__steps"
          role="img"
          aria-label={t('export.step', { step, total: steps.length })}
          data-testid="export-steps"
        >
          {steps.map((name, index) => (
            <span key={name} data-done={index < step || undefined} />
          ))}
        </div>
      }
      onClose={back}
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
        ) : (
          <>
            <button type="button" className="button button--secondary" onClick={back}>
              {t(step === 1 ? 'export.leave' : 'export.back')}
            </button>
            {phase.name === 'check' ? (
              <button type="button" className="button" onClick={() => setPhase({ name: 'choose' })}>
                {t('export.next')}
              </button>
            ) : phase.name === 'done' ? (
              <button type="button" className="button" onClick={onClose}>
                {t('export.finish')}
              </button>
            ) : (
              <button
                type="button"
                className="button"
                disabled={unavailable}
                onClick={() => void start()}
              >
                {t('export.start')}
              </button>
            )}
          </>
        )
      }
    >
      {phase.name === 'check' && (
        <>
          <p className="field__help">{t('export.check.lead')}</p>
          <ul className="export__checks" data-testid="export-warnings">
            {warnings.items.map((item) => (
              <CheckItem
                key={`${item.kind}-${item.page}-${item.slot ?? ''}`}
                item={item}
                photo={item.fingerprint ? byFingerprint.get(item.fingerprint) : undefined}
                onGo={() => onGoToPage(item.page, item.slot)}
              />
            ))}
          </ul>
        </>
      )}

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
          <div className="export__card">
            <strong className="export__file">{phase.fileName}</strong>
            <p className="field__help">
              {t('export.done.where', { size: number.format(megabytes(phase.result.blob.size)) })}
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
          </div>
          {kind === 'print' && (
            <div className="export__card">
              <h3>{t('export.done.next')}</h3>
              <ol className="export__next">
                <li>{t(profile === 'saal' ? 'export.done.goSaal' : 'export.done.goPrinter')}</li>
                <li>{t('export.done.dropFile')}</li>
                <li>{t('export.done.dropCover')}</li>
              </ol>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => void downloadCover(sheet ? 'sheet' : 'cover')}
              >
                {t(sheet ? 'export.done.sheet' : 'export.done.cover')}
              </button>
              {sheet ? (
                <p className="field__help" data-testid="cover-help">
                  {t('export.done.sheetHelp', { count: (album.layout?.pages.length ?? 1) - 1 })}
                </p>
              ) : (
                <>
                  {hasBack && (
                    <button
                      type="button"
                      className="button button--secondary"
                      onClick={() => void downloadCover('back')}
                    >
                      {t('export.done.back')}
                    </button>
                  )}
                  <p className="field__help" data-testid="cover-help">
                    {profile === 'saal'
                      ? hasBack && t('export.done.saalFront')
                      : album.layout &&
                        t('export.done.spine', { title: spineTitle(album.layout, album.title) })}
                  </p>
                </>
              )}
              {coverError && (
                <p className="export__warn" role="alert">
                  {t('export.error')}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {phase.name === 'error' && (
        <p className="export__warn" role="alert">
          {t('export.error')}
        </p>
      )}

      {stepName === 'choose' && !running && (
        <>
          <fieldset className="export__kinds">
            <legend className="visually-hidden">{t('export.kindLabel')}</legend>
            {MAIN_KINDS.map(kindOption)}
            <details
              className="export__printer"
              open={otherOpen || kind === 'jpg'}
              onToggle={(event) => setOtherOpen(event.currentTarget.open)}
            >
              <summary>{t('export.other')}</summary>
              {kindOption('jpg')}
            </details>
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
