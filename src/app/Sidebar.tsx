import { useTranslation } from 'react-i18next';
import { useAlbums } from '../albums/store';
import { useNav, type View } from './nav';

/**
 * Side navigation (design system § 5, EV-02): mist background, active item white with a 3 px
 * amber mark and Ink 600 text. Becomes a top bar on narrow screens (tablet portrait, phone).
 * No « Accueil » (EV-76): once photos are in, Ambrea opens on the library.
 */
export function Sidebar({ view }: { view: View }) {
  const { t } = useTranslation();
  const go = useNav((s) => s.go);
  const albums = useAlbums((s) => s.albums);
  const items: { view: View; label: string }[] = [
    { view: { name: 'library' }, label: t('nav.library') },
    { view: { name: 'albums' }, label: t('nav.albums') },
  ];

  return (
    <nav className="sidebar" aria-label={t('nav.label')}>
      <ul className="sidebar__list">
        {items.map((item) => (
          <li key={item.view.name}>
            <button
              type="button"
              className="sidebar__item"
              aria-current={view.name === item.view.name ? 'page' : undefined}
              onClick={() => go(item.view)}
            >
              {item.label}
            </button>
          </li>
        ))}
      </ul>
      {albums.length > 0 && (
        <ul className="sidebar__albums" aria-label={t('nav.albumList')}>
          {albums.map((album) => (
            <li key={album.id}>
              <button
                type="button"
                className="sidebar__album"
                aria-current={
                  (view.name === 'album' || view.name === 'editor') && view.id === album.id
                    ? 'page'
                    : undefined
                }
                onClick={() => go({ name: 'album', id: album.id })}
              >
                {album.title}
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
