import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { currentLanguage } from '../i18n';
import { Dialog } from '../ui/Dialog';
import { useAccount, type DeletedAlbum } from './account';

/**
 * « Albums supprimés » (EV-72, D-70): the albums deleted but kept online (D-41), with the day
 * they were deleted, « Restaurer », and « Supprimer définitivement » after a confirmation
 * (EV-97, D-73, which goes back on D-43).
 */
export function DeletedAlbumsDialog({ onClose }: { onClose(): void }) {
  const { t } = useTranslation();
  const [albums, setAlbums] = useState<DeletedAlbum[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [restored, setRestored] = useState<string | null>(null);
  // EV-97, D-73: erasing for good, always after a confirmation
  const [confirming, setConfirming] = useState<DeletedAlbum | null>(null);
  const [erased, setErased] = useState<string | null>(null);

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
      setErased(null);
      setRestored(album.title);
    } catch (error) {
      console.error('Ambrea: restore album', error);
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };

  const erase = async (album: DeletedAlbum) => {
    if (busy) return;
    setBusy(album.id);
    setFailed(false);
    setConfirming(null);
    try {
      await useAccount.getState().eraseAlbum(album.id);
      setAlbums((list) => (list ?? []).filter((a) => a.id !== album.id));
      setRestored(null);
      setErased(album.title);
    } catch (error) {
      console.error('Ambrea: erase album', error);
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
      {erased && (
        <p role="status" data-testid="deleted-erased">
          {t('deleted.erased', { title: erased })}
        </p>
      )}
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
              <button
                type="button"
                className="button button--quiet deleted__erase"
                aria-label={t('deleted.eraseLabel', { title: album.title })}
                aria-disabled={busy !== null || undefined}
                onClick={() => !busy && setConfirming(album)}
              >
                {t('deleted.erase')}
              </button>
            </li>
          ))}
        </ul>
      )}
      {confirming && (
        <Dialog
          title={t('deleted.confirm.title', { title: confirming.title })}
          onClose={() => setConfirming(null)}
          testId="erase-confirm"
          actions={
            <>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setConfirming(null)}
              >
                {t('deleted.confirm.cancel')}
              </button>
              <button
                type="button"
                className="button button--danger"
                onClick={() => void erase(confirming)}
              >
                {t('deleted.confirm.erase')}
              </button>
            </>
          }
        >
          <p>{t('deleted.confirm.text')}</p>
        </Dialog>
      )}
    </Dialog>
  );
}
