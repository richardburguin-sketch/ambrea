import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAccount } from '../cloud/account';
import { Dialog } from '../ui/Dialog';
import { cleanTitle } from './store';
import { ALBUM_FORMATS, ALBUM_NAME_INPUT_MAX, type AlbumFormat } from './types';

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
