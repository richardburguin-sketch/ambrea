import { useId, useMemo, useRef, useState } from 'react';
import { dedupePhotos, isHidden, useLibrary } from '../library/store';
import type { PhotoRecord } from '../library/types';
import { useTranslation } from 'react-i18next';
import { useAccount } from '../cloud/account';
import { Dialog } from '../ui/Dialog';
import { cleanTitle } from './store';
import { ALBUM_FORMATS, ALBUM_NAME_INPUT_MAX, type AlbumFormat } from './types';

/** Months « AAAA-MM », both included */
export interface Period {
  from: string;
  to: string;
}

const monthOf = (takenAt: number) => new Date(takenAt).toISOString().slice(0, 7);

/**
 * « Coups de cœur » of a period (D-19), in the library as shown (no identical copy, nothing
 * hidden), oldest first.
 */
export function favoritesOfPeriod(
  photos: PhotoRecord[],
  visibility: Record<string, boolean>,
  period: Period,
): PhotoRecord[] {
  const [from, to] = period.from <= period.to ? [period.from, period.to] : [period.to, period.from];
  return dedupePhotos(photos).filter((p) => {
    if (!p.favorite || p.status !== 'ok' || p.dateEstimated || isHidden(p, visibility))
      return false;
    const month = monthOf(p.takenAt);
    return month >= from && month <= to;
  });
}

interface NameDialogProps {
  mode: 'create' | 'rename';
  initial?: string;
  onSubmit(title: string): void;
  onClose(): void;
}

/** "Nouvel album" / "Renommer l'album": the name only (D-31), Entrée validates, Échap cancels
 * (CT-J2-01). */
export function AlbumNameDialog({ mode, initial = '', onSubmit, onClose }: NameDialogProps) {
  const { t } = useTranslation();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const valid = cleanTitle(title) !== '';

  const submit = (event?: React.FormEvent) => {
    event?.preventDefault();
    // A double Entrée or double click creates one album only
    if (!valid || submitted) return;
    setSubmitted(true);
    onSubmit(cleanTitle(title));
  };

  return (
    <Dialog
      title={t(mode === 'create' ? 'albums.dialog.createTitle' : 'albums.dialog.renameTitle')}
      onClose={onClose}
      initialFocus={inputRef}
      testId="album-name-dialog"
      actions={
        <>
          <button type="button" className="button button--secondary" onClick={onClose}>
            {t('albums.dialog.cancel')}
          </button>
          <button
            type="submit"
            form={`${inputId}-form`}
            className="button"
            disabled={!valid || submitted}
          >
            {t(mode === 'create' ? 'albums.dialog.create' : 'albums.dialog.rename')}
          </button>
        </>
      }
    >
      <form id={`${inputId}-form`} onSubmit={submit} className="field">
        <label htmlFor={inputId} className="field__label">
          {t('albums.dialog.nameLabel')}
        </label>
        <input
          ref={inputRef}
          id={inputId}
          className="field__input"
          value={title}
          // A longer name saved before is never cut on renaming (A-v079-02)
          maxLength={Math.max(ALBUM_NAME_INPUT_MAX, title.length)}
          autoComplete="off"
          onChange={(event) => setTitle(event.target.value)}
          onFocus={(event) => event.target.select()}
        />
      </form>
    </Dialog>
  );
}

/** « Format du livre » (EV-50, D-30): changed at any time, the pages take the new shape */
export function AlbumFormatDialog({
  current,
  onSubmit,
  onClose,
}: {
  current: AlbumFormat;
  onSubmit(format: AlbumFormat): void;
  onClose(): void;
}) {
  const { t } = useTranslation();
  const name = useId();
  const [format, setFormat] = useState(current);
  return (
    <Dialog
      title={t('albums.format.label')}
      onClose={onClose}
      testId="album-format-dialog"
      actions={
        <>
          <button type="button" className="button button--secondary" onClick={onClose}>
            {t('albums.dialog.cancel')}
          </button>
          <button type="button" className="button" onClick={() => onSubmit(format)}>
            {t('albums.format.save')}
          </button>
        </>
      }
    >
      <fieldset className="format-choice">
        <legend className="visually-hidden">{t('albums.format.label')}</legend>
        {ALBUM_FORMATS.map((value) => (
          <label key={value} className="format-choice__option">
            <input
              type="radio"
              name={name}
              value={value}
              checked={format === value}
              onChange={() => setFormat(value)}
            />
            <span
              className={`format-choice__shape format-choice__shape--${value}`}
              aria-hidden="true"
            />
            <span>{t(`albums.format.${value}`)}</span>
          </label>
        ))}
        <p className="field__help">{t('albums.format.help')}</p>
      </fieldset>
    </Dialog>
  );
}

/** « Mes coups de cœur par date » (EV-51, D-31): the favourites of a period, ready to be added */
export function FavoritesDialog({
  onChoose,
  onClose,
}: {
  onChoose(photos: PhotoRecord[]): void;
  onClose(): void;
}) {
  const { t } = useTranslation();
  const photos = useLibrary((s) => s.photos);
  const visibility = useLibrary((s) => s.visibility);
  // The period starts on the months of the oldest and the newest favourites
  const range = useMemo(() => {
    const months = photos
      .filter((p) => p.favorite && p.status === 'ok' && !p.dateEstimated)
      .map((p) => monthOf(p.takenAt))
      .sort();
    return months.length > 0 ? { from: months[0]!, to: months[months.length - 1]! } : null;
  }, [photos]);
  // Favourites without a sure date belong to no period: said, never left out in silence
  const undated = useMemo(
    () =>
      dedupePhotos(photos).filter(
        (p) => p.favorite && p.status === 'ok' && p.dateEstimated && !isHidden(p, visibility),
      ).length,
    [photos, visibility],
  );
  const [period, setPeriod] = useState<Period | null>(null);
  const chosen = period ?? range;
  const found = useMemo(
    () => (chosen ? favoritesOfPeriod(photos, visibility, chosen) : []),
    [photos, visibility, chosen],
  );
  return (
    <Dialog
      title={t('albums.favorites.title')}
      onClose={onClose}
      testId="favorites-dialog"
      actions={
        <>
          <button type="button" className="button button--secondary" onClick={onClose}>
            {t('albums.dialog.cancel')}
          </button>
          <button
            type="button"
            className="button"
            disabled={found.length === 0}
            onClick={() => onChoose(found)}
          >
            {t('albums.favorites.choose', { count: found.length })}
          </button>
        </>
      }
    >
      {chosen ? (
        <div className="period-choice">
          <div className="period-choice__months">
            {(['from', 'to'] as const).map((end) => (
              <label key={end} className="field">
                <span className="field__label">{t(`albums.favorites.${end}`)}</span>
                <input
                  type="month"
                  className="field__input"
                  value={chosen[end]}
                  required
                  onChange={(event) =>
                    event.target.value && setPeriod({ ...chosen, [end]: event.target.value })
                  }
                />
              </label>
            ))}
          </div>
          <p className="field__help" aria-live="polite" data-testid="favorites-count">
            {t('albums.favorites.count', { count: found.length })}
          </p>
        </div>
      ) : (
        undated === 0 && <p>{t('albums.favorites.none')}</p>
      )}
      {undated > 0 && (
        <p className="field__help" data-testid="favorites-undated">
          {t('albums.favorites.undated', { count: undated })}
        </p>
      )}
    </Dialog>
  );
}

interface DeleteDialogProps {
  title: string;
  onConfirm(): void;
  onClose(): void;
}

/** Simple confirmation (decision J2): the photos themselves are never touched. */
export function DeleteAlbumDialog({ title, onConfirm, onClose }: DeleteDialogProps) {
  const { t } = useTranslation();
  const online = useAccount((state) => state.status === 'signedIn');
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      title={t('albums.delete.title', { title })}
      onClose={onClose}
      initialFocus={cancelRef}
      testId="delete-album-dialog"
      actions={
        <>
          <button
            ref={cancelRef}
            type="button"
            className="button button--secondary"
            onClick={onClose}
          >
            {t('albums.dialog.cancel')}
          </button>
          <button type="button" className="button button--danger" onClick={onConfirm}>
            {t('albums.delete.confirm')}
          </button>
        </>
      }
    >
      <p>{t('albums.delete.text')}</p>
      {/* D-99: said before deleting, as the album then goes for good */}
      {online && <p>{t('albums.delete.thirtyDays')}</p>}
    </Dialog>
  );
}
