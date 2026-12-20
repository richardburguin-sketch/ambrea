import type { AlbumFormat } from './types';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNav } from '../app/nav';
import { photosByFingerprint, useLibrary } from '../library/store';
import { AmbreaSymbol } from '../ui/brand/Logo';
import { useToast } from '../ui/toast';
import { AlbumCover } from './AlbumCover';
import { AlbumNameDialog, favoritesOfPeriod, type Period } from './AlbumDialogs';
import { BackupControls } from './BackupControls';
import { useAlbums } from './store';
import { useAccount } from '../cloud/account';

/** "Mes albums": album cards, newest first, and the backup controls. */
export function AlbumsView() {
  const { t } = useTranslation();
  const albums = useAlbums((s) => s.albums);
  const create = useAlbums((s) => s.create);
  const photos = useLibrary((s) => s.photos);
  const go = useNav((s) => s.go);
  const show = useToast((s) => s.show);
  const [creating, setCreating] = useState(false);
  const signedIn = useAccount((s) => s.status === 'signedIn');
  const [shelf, setShelf] = useState<'mine' | 'shared'>('mine');
  const byFingerprint = useMemo(() => photosByFingerprint(photos), [photos]);

  const onCreate = async (title: string, format: AlbumFormat, period?: Period) => {
    setCreating(false);
    const album = await create(title, format);
    if (!album) return;
    if (!period) {
      show('toast.saved');
      return;
    }
    // « Ajouter mes coups de cœur de cette période » (D-19): the album opens with them inside
    const { photos: all, visibility } = useLibrary.getState();
    const favorites = favoritesOfPeriod(all, visibility, period);
    if (favorites.length > 0) await useAlbums.getState().addPhotos(album.id, favorites);
    show('albums.favorites.added', { count: favorites.length });
    go({ name: 'album', id: album.id });
  };

  return (
    <main className="albums">
      <div className="library__header">
        {/* Focus lands here after an album is deleted (its page is gone) */}
        <h1 tabIndex={-1} data-focus-fallback>
          {t('albums.title')}
        </h1>
        {albums.length > 0 && (
          <button type="button" className="button" onClick={() => setCreating(true)}>
            {t('albums.create')}
          </button>
        )}
      </div>

      {signedIn && (
        // MVP: « Mes albums » / « Partagés avec moi » (empty until sharing comes, in V1)
        <div className="segmented albums__shelves" role="group" aria-label={t('albums.tabs.label')}>
          {(['mine', 'shared'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={shelf === tab}
              className={shelf === tab ? 'segmented__option is-active' : 'segmented__option'}
              onClick={() => setShelf(tab)}
            >
              {t(`albums.tabs.${tab}`)}
            </button>
          ))}
        </div>
      )}

      {signedIn && shelf === 'shared' ? (
        <div className="library__empty" data-testid="shared-empty">
          <AmbreaSymbol size={72} />
          <h2>{t('albums.shared.title')}</h2>
          <p>{t('albums.shared.text')}</p>
        </div>
      ) : albums.length === 0 ? (
        <div className="library__empty" data-testid="albums-empty">
          <AmbreaSymbol size={96} />
          <h2>{t('albums.empty.title')}</h2>
          <p>{t('albums.empty.text')}</p>
          <button type="button" className="button" onClick={() => setCreating(true)}>
            {t('albums.create')}
          </button>
        </div>
      ) : (
        <ul className="album-grid" aria-label={t('albums.title')}>
          {albums.map((album) => {
            const first = album.items[0];
            const cover = first ? (byFingerprint.get(first.fingerprint) ?? null) : null;
            const count = t('albums.count', { count: album.items.length });
            return (
              <li key={album.id}>
                <button
                  type="button"
                  className="album-card"
                  data-testid="album-card"
                  aria-label={t('albums.openLabel', { title: album.title, count })}
                  onClick={() => go({ name: 'album', id: album.id })}
                >
                  <AlbumCover photo={cover} />
                  <span className="album-card__title">{album.title}</span>
                  <span className="album-card__meta">{count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <BackupControls />

      {creating && (
        <AlbumNameDialog
          mode="create"
          offerFavorites
          onSubmit={(title, format, period) => void onCreate(title, format, period)}
          onClose={() => setCreating(false)}
        />
      )}
    </main>
  );
}
