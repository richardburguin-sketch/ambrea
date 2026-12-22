import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AlbumView } from '../albums/AlbumView';
import { AlbumsView } from '../albums/AlbumsView';
import { useAlbums } from '../albums/store';
import { EditorView } from '../editor/EditorView';
import { useAutoHideChrome } from './useAutoHideChrome';
import { NestedFolderDialog } from '../library/FolderDialogs';
import { FolderInput, PhotosInput } from '../library/FolderInput';
import { LibraryView } from '../library/LibraryView';
import { pickFolder, pickPhotos } from '../library/folderPicker';
import { useLibrary } from '../library/store';
import { AmbreaSymbol, AmbreaWordmark } from '../ui/brand/Logo';
import { Toast } from '../ui/Toast';
import { LanguageSwitch } from './LanguageSwitch';
import { startHistory, useNav, type View } from './nav';
import { Sidebar } from './Sidebar';
import { useToast } from '../ui/toast';
import { APP_VERSION } from './version';
import { AccountMenu } from '../cloud/AccountMenu';
import { AccountView } from '../cloud/AccountView';
import { CloudStatus } from '../cloud/CloudStatus';
import { useAccount } from '../cloud/account';
import { useAccess } from './access';
import { Welcome } from './Welcome';

/** « Démarrer en 3 étapes »: the path of the app as it is today (J3.5) */
const STEPS = ['choose', 'keep', 'book'] as const;

export function App() {
  const { t } = useTranslation();
  const ready = useLibrary((s) => s.ready);
  const hasLibrary = useLibrary((s) => s.photos.length > 0 || s.sources.length > 0);
  const load = useLibrary((s) => s.load);
  const loadAlbums = useAlbums((s) => s.load);
  const allowed = useAccess();
  const chosenView = useNav((s) => s.view);
  const go = useNav((s) => s.go);
  // Opens on the library as soon as there is one; the start screen only while it is empty
  // (EV-76: no « Accueil » once photos are in, an old « #/home » leads to the library too)
  const asked: View = chosenView ?? (ready && hasLibrary ? { name: 'library' } : { name: 'home' });
  const view: View = asked.name === 'home' && ready && hasLibrary ? { name: 'library' } : asked;
  // An album that no longer exists (deleted in another tab) falls back to the list
  const albumExists = useAlbums(
    (s) =>
      (view.name !== 'album' && view.name !== 'editor') ||
      !s.ready ||
      s.albums.some((a) => a.id === view.id),
  );

  // The phone's back button goes back one screen (A-RM-01)
  useEffect(() => startHistory(), []);

  useEffect(() => {
    void load();
    void loadAlbums();
    // Signed in before, or back from Google: the online save starts (MVP, EV-54)
    void useAccount.getState().start();
  }, [load, loadAlbums]);

  useEffect(() => {
    if (!albumExists) {
      // EV-36: says why the album list shows instead of the album asked for
      useToast.getState().show('albums.missing.title');
      go({ name: 'albums' });
    }
  }, [albumExists, go]);

  // The tab title follows the interface language (A-04)
  const appName = t('app.name');
  useEffect(() => {
    document.title = appName;
  }, [appName]);

  const folded = useAutoHideChrome(
    view.name === 'album' || view.name === 'editor' ? `${view.name}:${view.id}` : view.name,
  );
  // A-B-02: in the editor the top bar (account, feedback) stays reachable
  const chromeHidden = folded && view.name !== 'editor';

  // D-53: without a Google account, the welcome page only
  if (!allowed) {
    return (
      <div className="shell shell--welcome">
        <header className="appbar">
          <div className="appbar__brand">
            <AmbreaWordmark size={24} title={t('app.name')} />
          </div>
          <div className="appbar__end">
            <LanguageSwitch />
          </div>
        </header>
        <Welcome />
        <footer className="footer">{t('footer.version', { version: APP_VERSION })}</footer>
        <Toast />
      </div>
    );
  }

  const choose = async () => {
    if (await pickFolder()) go({ name: 'library' });
  };
  const choosePhotos = () => {
    pickPhotos();
    go({ name: 'library' });
  };

  return (
    <div
      className={[
        'shell',
        view.name === 'library' ? 'shell--app' : '',
        view.name === 'editor' ? 'shell--editor' : '',
        chromeHidden ? 'shell--chrome-hidden' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <header className="appbar">
        <div className="appbar__brand">
          <AmbreaWordmark size={24} title={t('app.name')} />
        </div>
        <div className="appbar__end">
          <LanguageSwitch />
          <CloudStatus />
          <AccountMenu />
        </div>
      </header>

      <div className="layout">
        <Sidebar view={view} />
        <div className="layout__main">
          {view.name === 'library' && <LibraryView />}
          {view.name === 'albums' && <AlbumsView />}
          {view.name === 'account' && <AccountView />}
          {view.name === 'album' && <AlbumView id={view.id} />}
          {view.name === 'editor' && <EditorView id={view.id} />}
          {view.name === 'home' && (
            <main className="home">
              <div className="home__hero">
                <AmbreaSymbol size={96} />
                <p className="home__tagline">{t('brand.tagline')}</p>
                <h1>{t('home.empty.title')}</h1>
                {/* Why Ambrea exists (brand platform § 13.1) */}
                <p className="home__lead">{t('home.purpose')}</p>
              </div>
              <div className="home__start">
                {hasLibrary ? (
                  // Coming back: straight to the photos and the albums
                  <div className="home__buttons">
                    <button
                      type="button"
                      className="button button--large"
                      onClick={() => go({ name: 'library' })}
                    >
                      {t('home.openLibrary')}
                    </button>
                    <button
                      type="button"
                      className="button button--secondary"
                      onClick={() => go({ name: 'albums' })}
                    >
                      {t('home.openAlbums')}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="home__buttons">
                      {/* Phone first (EV-23): a few photos from the gallery, or a whole folder */}
                      <button type="button" className="button button--large" onClick={choosePhotos}>
                        {t('home.pickPhotos')}
                      </button>
                      <button
                        type="button"
                        className="button button--secondary"
                        onClick={() => void choose()}
                      >
                        {t('home.pickFolder')}
                      </button>
                    </div>
                  </>
                )}
                {/* One reassurance line, true for the local POC; to rewrite at the MVP (EV-31) */}
                <p className="home__hint">{t('home.trust')}</p>
              </div>
              <section className="home__quickstart" aria-labelledby="home-quickstart">
                <h2 id="home-quickstart">{t('home.quickstart.title')}</h2>
                <ol className="home__steps">
                  {STEPS.map((step) => (
                    <li key={step}>
                      <strong>{t(`home.quickstart.${step}.title`)}</strong>
                      <span>{t(`home.quickstart.${step}.text`)}</span>
                    </li>
                  ))}
                </ol>
              </section>
            </main>
          )}
          <footer className="footer">{t('footer.version', { version: APP_VERSION })}</footer>
        </div>
      </div>

      <FolderInput />
      <PhotosInput />
      <NestedFolderDialog />
      <Toast />
    </div>
  );
}
