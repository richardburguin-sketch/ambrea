import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { keepUntilSent } from '../cloud/account';
import { ensureReadAccess } from '../export/access';
import { AddToAlbumDialog } from '../albums/AddToAlbumDialog';
import { useAlbums, type AddResult } from '../albums/store';
import { useNav } from '../app/nav';
import { useToast } from '../ui/toast';
import { Gallery } from './Gallery';
import { IndexingPanel } from './IndexingPanel';
import { AmbreaSymbol } from '../ui/brand/Logo';
import { ContextBar } from '../ui/ContextBar';
import { PickPhotosBar } from './PickPhotos';
import { inPeriod, monthOf, type Period } from './period';
import { PhotoViewer } from './PhotoViewer';
import { pickFolder, pickPhotos } from './folderPicker';
import { FoldersDialog } from './FolderDialogs';
import { dedupePhotos, filterPhotos, isHidden, useLibrary, type LibraryFilter } from './store';
import { isScreenshotRecord } from './screenshots';

const FILTERS: LibraryFilter[] = ['all', 'favorites', 'unused', 'hidden'];

/** "Ma bibliothèque": all indexed photos, by year and month. */
export function LibraryView() {
  const { t } = useTranslation();
  const allPhotos = useLibrary((s) => s.photos);
  // Identical copies are always shown once: native de-duplication (decision D-13)
  const photos = useMemo(() => dedupePhotos(allPhotos), [allPhotos]);
  const hiddenCopies = allPhotos.length - photos.length;
  const [managingFolders, setManagingFolders] = useState(false);
  const manageRef = useRef<HTMLButtonElement>(null);
  const sources = useLibrary((s) => s.sources);
  const filter = useLibrary((s) => s.filter);
  const setFilter = useLibrary((s) => s.setFilter);
  const viewerId = useLibrary((s) => s.viewerId);
  const openViewer = useLibrary((s) => s.openViewer);
  const closeViewer = useLibrary((s) => s.closeViewer);
  const toggleFavorite = useLibrary((s) => s.toggleFavorite);
  const [focusRequest, setFocusRequest] = useState<{ index: number; seq: number } | null>(null);
  const usage = useAlbums((s) => s.usage);
  const pickFor = useNav((s) => s.pickFor);
  const pickAlbum = useAlbums((s) => s.albums.find((a) => a.id === pickFor));
  const go = useNav((s) => s.go);
  const show = useToast((s) => s.show);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [choosingAlbum, setChoosingAlbum] = useState(false);
  // « Ajouter des photos » (EV-123): the months shown; none chosen yet, all of them
  const [chosenPeriod, setChosenPeriod] = useState<Period | null>(null);
  // D-18: touching a photo selects it, so many can be chosen in a row; a long press (double-click
  // with a mouse, Entrée with the keyboard) opens it large
  const selecting = true;

  // Starting or ending "Ajouter des photos" starts a fresh selection
  useEffect(() => {
    setSelected(new Set());
    setChosenPeriod(null);
  }, [pickFor]);

  const visibility = useLibrary((s) => s.visibility);
  const setHidden = useLibrary((s) => s.setHidden);

  // While adding to an album: every photo that can be, whatever the filter of the library
  const picking = Boolean(pickAlbum);
  const pickable = useMemo(
    () =>
      picking ? filterPhotos(photos, 'all', visibility).filter((p) => p.status === 'ok') : null,
    [picking, photos, visibility],
  );
  const period = useMemo<Period>(() => {
    if (chosenPeriod) return chosenPeriod;
    const months = (pickable ?? []).map((p) => monthOf(p.takenAt)).sort();
    return { from: months[0] ?? '', to: months[months.length - 1] ?? '' };
  }, [chosenPeriod, pickable]);
  // `usage` is a dependency: "Jamais utilisées" changes when albums change
  const visible = useMemo(
    () =>
      pickable
        ? pickable.filter((p) => inPeriod(p, period))
        : filterPhotos(photos, filter, visibility),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [photos, filter, usage, visibility, pickable, period],
  );
  // Hidden photos (D-23): screen captures found automatically, and photos hidden by hand
  const hidden = useMemo(() => {
    let captures = 0;
    let others = 0;
    for (const p of photos) {
      if (!isHidden(p, visibility)) continue;
      if (isScreenshotRecord(p)) captures++;
      else others++;
    }
    return { captures, others };
  }, [photos, visibility]);

  // Photos no longer on screen (folder removed, identical copy shown in their place, hidden, other
  // filter) leave the selection, so the count on the buttons is always what will be changed
  useEffect(() => {
    setSelected((current) => {
      if (current.size === 0) return current;
      // While adding to an album, a photo chosen in another period stays chosen (D-101)
      const shown = new Set((pickable ?? visible).map((p) => p.id));
      const kept = [...current].filter((id) => shown.has(id));
      return kept.length === current.size ? current : new Set(kept);
    });
  }, [visible, pickable]);
  const viewerIndex = viewerId ? visible.findIndex((p) => p.id === viewerId) : -1;
  const supported =
    photos.filter((p) => p.status === 'ok').length - hidden.captures - hidden.others;
  const unsupported = photos.filter((p) => p.status !== 'ok').length;

  const onOpen = useCallback(
    (index: number) => {
      const photo = visible[index];
      if (!photo || photo.status !== 'ok') return;
      setSelected((current) => {
        const next = new Set(current);
        if (next.has(photo.id)) next.delete(photo.id);
        else next.add(photo.id);
        return next;
      });
    },
    [visible],
  );

  const onEnlarge = useCallback(
    (index: number) => {
      const photo = visible[index];
      if (photo) openViewer(photo.id);
    },
    [visible, openViewer],
  );

  const endSelection = () => {
    setSelected(new Set());
    setChoosingAlbum(false);
  };

  const report = (result: AddResult) => {
    if (result.added > 0) show('toast.saved');
    else if (result.duplicates > 0) show('albums.toast.already');
  };

  const addTo = async (albumId: string) => {
    const chosen = photos.filter((p) => selected.has(p.id));
    // Within the touch, as the browser asks only then: a folder out of reach since a reload is
    // asked for now, or its photos would never leave this device (D-104, A-B19-01)
    await ensureReadAccess(chosen.map((p) => p.sourceId));
    const result = await useAlbums.getState().addPhotos(albumId, chosen);
    void keepUntilSent(chosen);
    report(result);
    return result;
  };

  // « Coup de cœur » (D-19): on when every chosen photo already is one, so a second touch undoes
  const allFavorite = selected.size > 0 && photos.every((p) => !selected.has(p.id) || p.favorite);
  const setFavorites = useLibrary((s) => s.setFavorites);
  const favoriteSelected = async () => {
    const ids = [...selected];
    await setFavorites(ids, !allFavorite);
    endSelection();
    show(allFavorite ? 'library.unfavoriteToast' : 'library.favoriteToast', { count: ids.length });
  };

  /** « Masquer » / « Réafficher » (D-23): reversible, nothing is touched on the disk */
  const hideSelected = async (hide: boolean) => {
    const ids = [...selected];
    await setHidden(ids, hide);
    endSelection();
    show(hide ? 'library.hiddenToast' : 'library.unhiddenToast', { count: ids.length });
  };

  const finishPicking = async () => {
    if (!pickAlbum) return;
    await addTo(pickAlbum.id);
    endSelection();
    go({ name: 'album', id: pickAlbum.id });
  };

  /** The favourites of the period join what is chosen; each can still be unticked (EV-51) */
  const favorites = visible.filter((p) => p.favorite);
  const chooseFavorites = () =>
    setSelected((current) => new Set([...current, ...favorites.map((p) => p.id)]));

  const removeFavorites = () =>
    setSelected((current) => {
      const hearts = new Set(favorites.map((p) => p.id));
      return new Set([...current].filter((id) => !hearts.has(id)));
    });
  /** « Prendre d'autres photos », at the end of the list */
  const importMore = () => {
    // The photos to come may be of any month: they must be seen
    setChosenPeriod(null);
    pickPhotos();
  };

  const cancelPicking = () => {
    const id = pickAlbum?.id;
    endSelection();
    if (id) go({ name: 'album', id });
  };
  const onToggleFavorite = useCallback((id: string) => void toggleFavorite(id), [toggleFavorite]);

  const close = () => {
    closeViewer();
    if (viewerIndex >= 0) setFocusRequest((r) => ({ index: viewerIndex, seq: (r?.seq ?? 0) + 1 }));
  };

  const more = (
    <p className="pick__more">
      <button type="button" className="link-button" onClick={importMore}>
        {t('library.pick.import')}
      </button>
    </p>
  );

  return (
    <main className={selected.size > 0 || pickAlbum ? 'library library--selecting' : 'library'}>
      {(!pickAlbum || photos.length === 0) && (
        <div className="library__header">
          <div>
            {pickAlbum ? (
              <h2>{t('library.title')}</h2>
            ) : (
              <h1 tabIndex={-1} data-focus-fallback>
                {t('library.title')}
              </h1>
            )}
            <p className="library__summary">
              <span data-testid="library-summary">
                {t('library.count', { count: supported })}
                {unsupported > 0 && ` · ${t('library.unsupportedCount', { count: unsupported })}`}
                {hiddenCopies > 0 && ` · ${t('library.hiddenCopies', { count: hiddenCopies })}`}
              </span>
              {(hidden.captures > 0 || hidden.others > 0) && (
                <span data-testid="hidden-summary">
                  {' · '}
                  {[
                    hidden.captures > 0 && t('library.hiddenCaptures', { count: hidden.captures }),
                    hidden.others > 0 && t('library.hiddenPhotos', { count: hidden.others }),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  {filter !== 'hidden' && (
                    <>
                      {' · '}
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => setFilter('hidden')}
                      >
                        {t('library.showHidden')}
                      </button>
                    </>
                  )}
                </span>
              )}
              {sources.length > 0 && (
                <>
                  {' · '}
                  <button
                    ref={manageRef}
                    type="button"
                    className="link-button"
                    onClick={() => setManagingFolders(true)}
                  >
                    {t('folders.manage')}
                  </button>
                </>
              )}
            </p>
          </div>
          <div className="library__sources">
            <div className="library__source-buttons">
              {/* « Choisir des photos » first: the way to start on a phone (EV-23) */}
              <button
                type="button"
                // A single primary (amber) button per screen: it becomes secondary once photos are in
                className={photos.length === 0 ? 'button' : 'button button--secondary'}
                onClick={pickPhotos}
              >
                {t('library.pickPhotos')}
              </button>
              <button
                type="button"
                className="button button--quiet"
                onClick={() => void pickFolder()}
              >
                {t('library.pickFolder')}
              </button>
            </div>
          </div>
        </div>
      )}

      <IndexingPanel />
      {/* Always in view while scrolling: where I am, and what I am choosing (A-RM-02) */}
      <div className="library__sticky">
        {!pickAlbum && <ContextBar label={t('library.context', { count: supported })} />}
        {pickAlbum && (
          <PickPhotosBar
            albumTitle={pickAlbum.title}
            photos={pickable ?? []}
            period={period}
            onPeriod={setChosenPeriod}
            favorites={{
              total: favorites.length,
              left: favorites.filter((p) => !selected.has(p.id)).length,
            }}
            onFavorites={chooseFavorites}
            onCancel={cancelPicking}
            onRemoveFavorites={removeFavorites}
          />
        )}
        {/* What is chosen, always within reach of the thumb */}
        {pickAlbum && photos.length > 0 && (
          <div className="selection-bar selection-bar--floating selection-bar--add">
            <button
              type="button"
              className="button"
              disabled={selected.size === 0}
              onClick={() => void finishPicking()}
            >
              {selected.size === 0
                ? t('library.pick.touch')
                : t('library.pickAdd', { count: selected.size })}
            </button>
          </div>
        )}

        {selected.size > 0 && !pickAlbum && (
          <div
            className="selection-bar selection-bar--floating"
            role="region"
            aria-label={t('library.select')}
          >
            <div className="selection-bar__head">
              <p className="selection-bar__text" aria-live="polite">
                <strong data-testid="selected-count">
                  {t('library.selectedCount', { count: selected.size })}
                </strong>
              </p>
              <button type="button" className="button button--quiet" onClick={endSelection}>
                {t('library.clearSelection')}
              </button>
            </div>
            <div className="selection-bar__actions">
              {filter === 'hidden' ? (
                <button type="button" className="button" onClick={() => void hideSelected(false)}>
                  {t('library.unhide')}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={() => void hideSelected(true)}
                  >
                    {t('library.hide')}
                  </button>
                  <button
                    type="button"
                    className="button button--secondary"
                    aria-pressed={allFavorite}
                    onClick={() => void favoriteSelected()}
                  >
                    <span aria-hidden="true">{allFavorite ? '♥' : '♡'}</span>{' '}
                    {t('library.favorite')}
                  </button>
                  <button
                    type="button"
                    className="button"
                    disabled={selected.size === 0}
                    onClick={() => setChoosingAlbum(true)}
                  >
                    {t('library.addToAlbum')}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
      {photos.length === 0 ? (
        <div className="library__empty">
          <AmbreaSymbol size={96} />
          <h2>{t('library.empty.title')}</h2>
          <p>{t('library.empty.text')}</p>
        </div>
      ) : (
        <>
          <div className="library__toolbar">
            {!pickAlbum && (
              <div className="segmented" role="radiogroup" aria-label={t('library.filters.label')}>
                {FILTERS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={filter === value}
                    className={
                      filter === value ? 'segmented__option is-active' : 'segmented__option'
                    }
                    onClick={() => setFilter(value)}
                  >
                    {t(`library.filters.${value}`)}
                  </button>
                ))}
              </div>
            )}
            <p id="gallery-keyboard-hint" className="library__hint">
              {t('library.selectHint')}
            </p>
          </div>
          {visible.length === 0 ? (
            <>
              <p className="library__empty">
                {t(
                  pickAlbum
                    ? 'library.pick.nothing'
                    : filter === 'favorites'
                      ? 'library.filters.noFavorites'
                      : filter === 'hidden'
                        ? 'library.filters.noHidden'
                        : filter === 'unused'
                          ? 'library.filters.noUnused'
                          : 'library.filters.noVisible',
                )}
              </p>
              {pickAlbum && more}
            </>
          ) : (
            <Gallery
              footer={pickAlbum && more}
              photos={visible}
              onOpen={onOpen}
              onToggleFavorite={onToggleFavorite}
              focusRequest={focusRequest}
              selecting={selecting}
              selectedIds={selected}
              onEnlarge={onEnlarge}
              allowFavorite={!pickAlbum}
            />
          )}
        </>
      )}

      {managingFolders && (
        <FoldersDialog onClose={() => setManagingFolders(false)} returnFocusTo={manageRef} />
      )}

      {choosingAlbum && (
        <AddToAlbumDialog
          count={selected.size}
          onClose={() => setChoosingAlbum(false)}
          onChoose={async (albumId) => {
            await addTo(albumId);
            endSelection();
          }}
        />
      )}

      {viewerIndex >= 0 && (
        <PhotoViewer
          photos={visible}
          index={viewerIndex}
          sources={sources}
          onNavigate={(index) => {
            const photo = visible[index];
            if (photo) openViewer(photo.id);
          }}
          onClose={close}
          onToggleFavorite={onToggleFavorite}
        />
      )}
    </main>
  );
}
