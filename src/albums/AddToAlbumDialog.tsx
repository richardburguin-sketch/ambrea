import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '../ui/Dialog';
import { AlbumNameDialog } from './AlbumDialogs';
import { useAlbums } from './store';

interface AddToAlbumDialogProps {
  count: number;
  onChoose(albumId: string): Promise<void>;
  onClose(): void;
}

/** "Ajouter à un album": one big button per album, plus "Nouvel album…". */
export function AddToAlbumDialog({ count, onChoose, onClose }: AddToAlbumDialogProps) {
  const { t } = useTranslation();
  const albums = useAlbums((s) => s.albums);
  const create = useAlbums((s) => s.create);
  const [creating, setCreating] = useState(false);

  if (creating) {
    return (
      <AlbumNameDialog
        mode="create"
        onClose={() => setCreating(false)}
        onSubmit={async (title) => {
          const album = await create(title);
          if (album) await onChoose(album.id);
        }}
      />
    );
  }

  return (
    <Dialog
      title={t('library.addDialogTitle')}
      onClose={onClose}
      testId="add-to-album-dialog"
      actions={
        <button type="button" className="button button--secondary" onClick={onClose}>
          {t('library.cancel')}
        </button>
      }
    >
      <p>{t('library.addDialogText', { count })}</p>
      <ul className="choice-list">
        {albums.map((album) => (
          <li key={album.id}>
            <button
              type="button"
              className="choice-list__item"
              onClick={() => void onChoose(album.id)}
            >
              <span className="choice-list__title">{album.title}</span>
              <span className="choice-list__meta">
                {t('albums.count', { count: album.items.length })}
              </span>
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className="choice-list__item choice-list__item--new"
            onClick={() => setCreating(true)}
          >
            {t('library.newAlbum')}
          </button>
        </li>
      </ul>
    </Dialog>
  );
}
