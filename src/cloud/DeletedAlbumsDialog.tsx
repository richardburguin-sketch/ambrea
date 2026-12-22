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
  const [confirmingAll, setConfirmingAll] = useState(false);
  const [allDone, setAllDone] = useState<{ what: 'restore' | 'erase'; count: number } | null>(null);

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
      setAllDone(null);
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
      setAllDone(null);
      setErased(album.title);
    } catch (error) {
      console.error('Ambrea: erase album', error);
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };

  /** « Tout restaurer » and « Tout supprimer définitivement » (EV-122): one after the other, so
   *  that what is done is done if the network goes away on the way */
  const all = async (what: 'restore' | 'erase') => {
    if (busy || !albums) return;
    setBusy('all');
    setFailed(false);
    setConfirmingAll(false);
    setRestored(null);
    setErased(null);
    setAllDone(null);
    let count = 0;
    try {
      for (const album of albums) {
        if (what === 'restore') await useAccount.getState().restoreAlbum(album.id);
        else await useAccount.getState().eraseAlbum(album.id);
        count += 1;
        setAlbums((list) => (list ?? []).filter((a) => a.id !== album.id));
      }
    } catch (error) {
      console.error(`Ambrea: ${what} all albums`, error);
      setFailed(true);
    } finally {
      if (count > 0) setAllDone({ what, count });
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
      {allDone && (
        <p role="status" data-testid="deleted-all-done">
          {t(`deleted.all.${allDone.what}Done`, { count: allDone.count })}
        </p>
      )}
      {failed && (
        <p className="export__warn" role="alert">
          {t('deleted.error')}
        </p>
      )}
      {albums === null && !failed && <p role="status">{t('deleted.loading')}</p>}
      {albums?.length === 0 && <p>{t('deleted.empty')}</p>}
      {albums && albums.length > 1 && (
        <button
          type="button"
          className="button button--secondary"
          aria-disabled={busy !== null || undefined}
          onClick={() => void all('restore')}
        >
          {t('deleted.all.restore', { count: albums.length })}
        </button>
      )}
      {albums && albums.length > 0 && (
        <ul className="deleted__list">
          {albums.map((album) => (
            <li key={album.id} className="deleted__item">
              <span>
                <strong className="deleted__title">{album.title}</strong>
                <span className="field__help">
                  {t('deleted.when', { date: day(album.deletedAt), count: album.photos })}
                </span>
                <span className="field__help" data-testid="deleted-until">
                  {t('deleted.until', { date: day(album.erasedOn) })}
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
      {albums && albums.length > 1 && (
        <button
          type="button"
          className="button button--quiet deleted__erase"
          aria-disabled={busy !== null || undefined}
          onClick={() => !busy && setConfirmingAll(true)}
        >
          {t('deleted.all.erase')}
        </button>
      )}
      {confirmingAll && albums && (
        <Dialog
          title={t('deleted.all.confirmTitle', { count: albums.length })}
          onClose={() => setConfirmingAll(false)}
          testId="erase-all-confirm"
          actions={
            <>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setConfirmingAll(false)}
              >
                {t('deleted.confirm.cancel')}
              </button>
              <button
                type="button"
                className="button button--danger"
                onClick={() => void all('erase')}
              >
                {t('deleted.all.erase')}
              </button>
            </>
          }
        >
          <p>{t('deleted.all.confirmText')}</p>
        </Dialog>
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
