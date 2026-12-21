import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { currentLanguage } from '../i18n';
import { Dialog } from '../ui/Dialog';
import { useAccount, type DeletedAlbum } from './account';

/**
 * « Albums supprimés » (EV-72, D-70): the albums deleted but kept online (D-41), with the day
 * they were deleted and « Restaurer ». No deleting for good (D-43).
 */
export function DeletedAlbumsDialog({ onClose }: { onClose(): void }) {
  const { t } = useTranslation();
  const [albums, setAlbums] = useState<DeletedAlbum[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [restored, setRestored] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    useAccount
      .getState()
      .deletedAlbums()
      .then((list) => alive && setAlbums(list))
      .catch((error: unknown) => {
        console.error('Ambrea: deleted albums', error);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const restore = async (album: DeletedAlbum) => {
    if (busy) return;
    setBusy(album.id);
    setFailed(false);
    try {
      await useAccount.getState().restoreAlbum(album.id);
      setAlbums((list) => (list ?? []).filter((a) => a.id !== album.id));
      setRestored(album.title);
    } catch (error) {
      console.error('Ambrea: restore album', error);
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };

  const day = (time: number) =>
    new Intl.DateTimeFormat(currentLanguage(), { dateStyle: 'long' }).format(time);

  return (
    <Dialog
      title={t('deleted.title')}
      onClose={onClose}
      testId="deleted-dialog"
      actions={
        <button type="button" className="button button--secondary" onClick={onClose}>
          {t('deleted.close')}
        </button>
      }
    >
      <p className="field__help">{t('deleted.intro')}</p>
      {restored && (
        <p role="status" data-testid="deleted-restored">
          {t('deleted.restored', { title: restored })}
        </p>
      )}
      {failed && (
        <p className="export__warn" role="alert">
          {t('deleted.error')}
        </p>
      )}
      {albums === null && !failed && <p role="status">{t('deleted.loading')}</p>}
      {albums?.length === 0 && <p>{t('deleted.empty')}</p>}
      {albums && albums.length > 0 && (
        <ul className="deleted__list">
          {albums.map((album) => (
            <li key={album.id} className="deleted__item">
              <span>
                <strong className="deleted__title">{album.title}</strong>
                <span className="field__help">
                  {t('deleted.when', { date: day(album.deletedAt), count: album.photos })}
                </span>
              </span>
              <button
                type="button"
                className="button button--secondary"
                aria-label={t('deleted.restoreLabel', { title: album.title })}
                aria-disabled={busy !== null || undefined}
                onClick={() => void restore(album)}
              >
                {t('deleted.restore')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
