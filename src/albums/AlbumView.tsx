import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNav } from '../app/nav';
import { useAccount } from '../cloud/account';
import { SaveBanner } from '../cloud/SaveBanner';
import { placedFingerprints } from '../editor/layout';
import { Dialog } from '../ui/Dialog';
import { PhotoViewer } from '../library/PhotoViewer';
import { usePhotoLabel } from '../library/PhotoTile';
import { photosByFingerprint, useLibrary } from '../library/store';
import type { PhotoRecord } from '../library/types';
import { useThumbnailUrl } from '../library/useObjectUrls';
import { ContextBar } from '../ui/ContextBar';
import { AmbreaSymbol } from '../ui/brand/Logo';
import { useToast } from '../ui/toast';
import { AlbumFormatDialog, AlbumNameDialog, DeleteAlbumDialog } from './AlbumDialogs';
import { resolveAlbumPhotos, useAlbums } from './store';
import type { AlbumItem } from './types';

function AlbumPhoto({
  item,
  photo,
  onOpen,
  onRemove,
}: {
  item: AlbumItem;
  photo: PhotoRecord | null;
  onOpen(): void;
  onRemove(): void;
}) {
  const { t } = useTranslation();
  // Not sent yet by the device that has it (D-104), or nowhere to be found
  const elsewhere = useAccount((s) => s.notOnline?.has(item.fingerprint) ?? false);
  const url = useThumbnailUrl(photo?.id ?? null);
  const label = usePhotoLabel(
    photo ?? ({ name: '', takenAt: 0, status: 'ok', dateEstimated: false } as PhotoRecord),
  );
  return (
    <li className="album-photo" data-testid="album-photo" data-fingerprint={item.fingerprint}>
      {photo ? (
        <button type="button" className="album-photo__open" aria-label={label} onClick={onOpen}>
          {url ? (
            <img src={url} alt="" draggable={false} />
          ) : (
            <span className="tile__placeholder" />
          )}
        </button>
      ) : (
        <div className="album-photo__missing">
          <strong>{t(elsewhere ? 'albums.album.elsewhere' : 'albums.album.missing')}</strong>
          <span>{t(elsewhere ? 'albums.album.elsewhereHint' : 'albums.album.missingHint')}</span>
        </div>
      )}
      <button
        type="button"
        className="button button--quiet album-photo__remove"
        aria-label={
          photo
            ? t('albums.album.removeLabel', { name: photo.name })
            : t('albums.album.removeMissingLabel')
        }
        onClick={onRemove}
      >
        {t('albums.album.remove')}
      </button>
    </li>
  );
}

/** One album: its photos, and the actions add / rename / delete. */
export function AlbumView({ id }: { id: string }) {
  const { t } = useTranslation();
  const album = useAlbums((s) => s.albums.find((a) => a.id === id));
  const { rename, remove, removePhoto, setFormat } = useAlbums.getState();
  const photos = useLibrary((s) => s.photos);
  const sources = useLibrary((s) => s.sources);
  const toggleFavorite = useLibrary((s) => s.toggleFavorite);
  const go = useNav((s) => s.go);
  const startPicking = useNav((s) => s.startPicking);
  const show = useToast((s) => s.show);
  const [dialog, setDialog] = useState<'rename' | 'format' | 'delete' | null>(null);
  /** Photo placed on a page, waiting for the user to confirm its removal (TF-J3-15) */
  const [removing, setRemoving] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const byFingerprint = useMemo(() => photosByFingerprint(photos), [photos]);
  const resolved = useMemo(
    () => (album ? resolveAlbumPhotos(album, byFingerprint) : []),
    [album, byFingerprint],
  );
  const viewable = useMemo(() => resolved.filter((p): p is PhotoRecord => p !== null), [resolved]);

  if (!album) return null;

  const placed = album.layout ? placedFingerprints(album.layout) : new Set<string>();
  const askRemove = (fingerprint: string) => {
    if (placed.has(fingerprint)) setRemoving(fingerprint);
    else void removePhoto(album.id, fingerprint);
  };

  return (
    <main className="album">
      <ContextBar
        label={t('albums.album.context', { title: album.title, count: album.items.length })}
      />
      <button
        type="button"
        className="button button--quiet album__back"
        onClick={() => go({ name: 'albums' })}
      >
        <span aria-hidden="true">← </span>
        {t('albums.album.back')}
      </button>
      <div className="library__header">
        <div>
          <h1 className="album__title">{album.title}</h1>
          <p className="library__summary" data-testid="album-summary">
            {t('albums.count', { count: album.items.length })}
          </p>
          <p className="library__summary">
            <span data-testid="album-format">
              {t('albums.format.shown', { format: t(`albums.format.${album.format}`) })}
            </span>
            {' · '}
            <button
              type="button"
              className="link-button"
              aria-label={t('albums.format.changeLabel')}
              onClick={() => setDialog('format')}
            >
              {t('albums.format.change')}
            </button>
          </p>
        </div>
        <div className="album__actions">
          <button
            type="button"
            className="button button--secondary"
            onClick={() => setDialog('rename')}
          >
            {t('albums.album.rename')}
          </button>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => startPicking(album.id)}
          >
            {t('albums.album.addPhotos')}
          </button>
          <button
            type="button"
            className="button"
            onClick={() => go({ name: 'editor', id: album.id })}
          >
            {t('editor.open')}
          </button>
        </div>
      </div>

      <SaveBanner album={album} />

      {album.items.length === 0 ? (
        <div className="library__empty">
          <AmbreaSymbol size={96} />
          <p>{t('albums.album.empty')}</p>
        </div>
      ) : (
        <ul className="album-photos" aria-label={t('albums.album.photosLabel')}>
          {album.items.map((item, index) => {
            const photo = resolved[index] ?? null;
            return (
              <AlbumPhoto
                key={item.fingerprint}
                item={item}
                photo={photo}
                onOpen={() => photo && setViewerIndex(viewable.indexOf(photo))}
                onRemove={() => askRemove(item.fingerprint)}
              />
            );
          })}
        </ul>
      )}

      <div className="album__danger">
        <button type="button" className="button button--quiet" onClick={() => setDialog('delete')}>
          {t('albums.delete.button')}
        </button>
      </div>

      {dialog === 'rename' && (
        <AlbumNameDialog
          mode="rename"
          initial={album.title}
          onClose={() => setDialog(null)}
          onSubmit={(title) => {
            setDialog(null);
            void rename(album.id, title).then(() => show('toast.saved'));
          }}
        />
      )}
      {dialog === 'format' && (
        <AlbumFormatDialog
          current={album.format}
          onClose={() => setDialog(null)}
          onSubmit={(format) => {
            setDialog(null);
            if (format !== album.format)
              void setFormat(album.id, format).then(() => show('toast.saved'));
          }}
        />
      )}
      {dialog === 'delete' && (
        <DeleteAlbumDialog
          title={album.title}
          onClose={() => setDialog(null)}
          onConfirm={() => {
            setDialog(null);
            go({ name: 'albums' });
            void remove(album.id).then(() => show('albums.toast.deleted'));
          }}
        />
      )}
      {removing && (
        <Dialog
          title={t('albums.album.usedInLayout.title')}
          onClose={() => setRemoving(null)}
          testId="remove-placed-dialog"
          actions={
            <>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setRemoving(null)}
              >
                {t('albums.album.usedInLayout.cancel')}
              </button>
              <button
                type="button"
                className="button button--danger"
                onClick={() => {
                  const fingerprint = removing;
                  setRemoving(null);
                  void removePhoto(album.id, fingerprint);
                }}
              >
                {t('albums.album.usedInLayout.confirm')}
              </button>
            </>
          }
        >
          <p>{t('albums.album.usedInLayout.text')}</p>
        </Dialog>
      )}
      {viewerIndex !== null && viewerIndex >= 0 && (
        <PhotoViewer
          photos={viewable}
          index={viewerIndex}
          sources={sources}
          onNavigate={setViewerIndex}
          onClose={() => setViewerIndex(null)}
          onToggleFavorite={(photoId) => void toggleFavorite(photoId)}
        />
      )}
    </main>
  );
}
