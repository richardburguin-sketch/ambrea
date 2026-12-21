import { create } from 'zustand';
import { indexSource, interruptedIndexings, type IndexingSummary } from '../indexing/controller';
import { WorkerIndexer, type Indexer } from '../indexing/indexer';
import type { PhotoSource } from '../sources/PhotoSource';
import { liveSource, restoreSources, saveSource, unregisterSource } from '../sources/registry';
import { fallbackDate } from '../indexing/metadata';
import { getDb } from '../storage/db';
import { comparePhotos } from './grouping';
import { useToast } from '../ui/toast';
import { evictThumbnails } from './thumbnailCache';
import type { IndexingStateRecord, PhotoRecord, SourceKind, SourceRecord } from './types';
import { rememberRate } from '../indexing/estimate';
import {
  CopyFailedError,
  DEVICE_SOURCE_ID,
  DevicePhotosSource,
} from '../sources/DevicePhotosSource';
import { usageCount } from './usage';
import { isScreenshotRecord } from './screenshots';

export type LibraryFilter = 'all' | 'favorites' | 'unused' | 'hidden';

export interface IndexingView {
  status: 'idle' | 'scanning' | 'indexing' | 'done';
  done: number;
  total: number;
  sourceLabel: string;
  sourceKind?: SourceKind;
  /** Photos just chosen with « Choisir des photos », shown with an estimate before the copy (EV-24) */
  chosen?: number;
  /** Files to analyse in this run, and those analysed so far (EV-24) */
  todo?: number;
  processed?: number;
  /** When the analysis itself started (after the listing), for the time left */
  startedAt?: number;
  summary: IndexingSummary | null;
  /** "Arrêter l'analyse" clicked: the current batch finishes, then it stops */
  stopping?: boolean;
}

interface LibraryState {
  ready: boolean;
  photos: PhotoRecord[];
  sources: SourceRecord[];
  filter: LibraryFilter;
  viewerId: string | null;
  indexing: IndexingView;
  /** Indexings left unfinished by a previous visit */
  interrupted: IndexingStateRecord[];
  error: string | null;
  load(): Promise<void>;
  indexFolder(source: PhotoSource): Promise<void>;
  /** Stops the indexing in progress; it can be resumed later ("Reprendre") (EV-13) */
  stopIndexing(): void;
  /**
   * « ✕ » on the « analyse interrompue » message (A-J35-02): the message goes away for good. The
   * photos already analysed stay; choosing the folder again finishes the rest.
   */
  dismissInterrupted(sourceId: string): Promise<void>;
  /**
   * Removes a folder from Ambrea (EV-13): its photos leave the index, the files stay on the disk.
   * Favourites and album items are kept (by fingerprint) and come back if the folder is re-added.
   */
  removeSource(sourceId: string): Promise<boolean>;
  toggleFavorite(id: string): Promise<void>;
  /** « Coup de cœur » on several photos at once, from the selection bar (D-19) */
  setFavorites(ids: string[], favorite: boolean): Promise<void>;
  /**
   * Hides photos, or shows them again (D-23). Followed by content fingerprint; nothing changes
   * on the disk. A screen capture shown again stays in view.
   */
  setHidden(ids: string[], hidden: boolean): Promise<void>;
  /** Photos hidden or shown again by hand, by fingerprint (backup, D-23) */
  visibility: Record<string, boolean>;
  importVisibility(entries: Record<string, boolean>): Promise<void>;
  /** Adds favourites from a backup (fingerprints) */
  importFavorites(fingerprints: string[]): Promise<void>;
  /**
   * Photos from the account's storage, missing on this device (D-54): added with their thumbnail
   * under the source « Photos de vos albums ». Nothing is written outside the browser.
   */
  putCloudPhotos(entries: { record: PhotoRecord; thumbnail: Blob | null }[]): Promise<void>;
  /** Forgets photos from the storage on this device (all of them when no fingerprint is given) */
  removeCloudPhotos(fingerprints?: string[]): Promise<void>;
  setFilter(filter: LibraryFilter): void;
  openViewer(id: string): void;
  closeViewer(): void;
  dismissSummary(): void;
}

const IDLE: IndexingView = { status: 'idle', done: 0, total: 0, sourceLabel: '', summary: null };

let indexerFactory: () => Indexer = () => new WorkerIndexer();
/** Abort controller of the indexing in progress, if any */
let currentIndexing: { sourceId: string; controller: AbortController } | null = null;

/** Tests only: index on the main thread instead of a Web Worker. */
/** Same as `CLOUD_SOURCE_ID` in cloud/photos.ts (kept here: the library does not import the cloud) */
export const CLOUD_SOURCE_ID = 'cloud:albums';

export function setIndexerFactory(factory: () => Indexer): void {
  indexerFactory = factory;
}

/**
 * Is a photo hidden (D-23)? A choice made by hand wins; otherwise screen captures are hidden.
 */
export function isHidden(photo: PhotoRecord, visibility: Record<string, boolean>): boolean {
  const chosen = photo.fingerprint ? visibility[photo.fingerprint] : undefined;
  return chosen ?? isScreenshotRecord(photo);
}

/**
 * Photos shown with the current filter, in gallery order. Hidden photos only appear under
 * « Photos masquées » (D-23).
 */
export function filterPhotos(
  photos: PhotoRecord[],
  filter: LibraryFilter,
  visibility: Record<string, boolean> = {},
): PhotoRecord[] {
  if (filter === 'hidden') return photos.filter((p) => isHidden(p, visibility));
  const shown = photos.filter((p) => !isHidden(p, visibility));
  if (filter === 'favorites') return shown.filter((p) => p.favorite);
  if (filter === 'unused') return shown.filter((p) => usageCount(p) === 0);
  return shown;
}

/**
 * Records indexed before 0.2.1 have no `dateSource`: their estimated dates are re-read from the
 * file name (A-01), without re-indexing the library. Updates the records in place and returns
 * the changed ones, to be saved.
 */
export function migrateDates(photos: PhotoRecord[]): PhotoRecord[] {
  const changed: PhotoRecord[] = [];
  for (const photo of photos) {
    if (photo.dateSource) continue;
    if (!photo.dateEstimated) {
      photo.dateSource = 'exif';
    } else {
      const date = fallbackDate(photo);
      if (date.dateSource === 'filename') Object.assign(photo, date);
      else photo.dateSource = 'file';
    }
    changed.push(photo);
  }
  return changed;
}

/**
 * Favourites follow the photo content (fingerprint), not its path: they survive a re-indexing,
 * the same folder picked again or an emptied photo index (EV-08, UT-J2-04).
 */
const favoriteSet = new Set<string>();

function withFavorite(photo: PhotoRecord): PhotoRecord {
  const favorite = !!photo.fingerprint && favoriteSet.has(photo.fingerprint);
  return photo.favorite === favorite ? photo : { ...photo, favorite };
}

/** Every favourite, including those whose photo is not in the library right now (backup). */
export function favoriteFingerprints(): string[] {
  return [...favoriteSet];
}

/**
 * Native de-duplication (decisions D-10 then D-13): files with the same content fingerprint are
 * always shown once — the first in gallery order. Nothing is deleted; unsupported files are kept.
 */
export function dedupePhotos(photos: PhotoRecord[]): PhotoRecord[] {
  const seen = new Set<string>();
  return photos.filter((photo) => {
    if (photo.status !== 'ok' || !photo.fingerprint) return true;
    if (seen.has(photo.fingerprint)) return false;
    seen.add(photo.fingerprint);
    return true;
  });
}

/** Indexes the library by content fingerprint (album photos, favourites). */
export function photosByFingerprint(photos: PhotoRecord[]): Map<string, PhotoRecord> {
  const map = new Map<string, PhotoRecord>();
  for (const photo of photos) {
    if (photo.status === 'ok' && photo.fingerprint && !map.has(photo.fingerprint)) {
      map.set(photo.fingerprint, photo);
    }
  }
  return map;
}

function mergePhotos(current: PhotoRecord[], incoming: PhotoRecord[]): PhotoRecord[] {
  const byId = new Map(current.map((p) => [p.id, p]));
  for (const record of incoming) byId.set(record.id, withFavorite(record));
  return [...byId.values()].sort(comparePhotos);
}

export const useLibrary = create<LibraryState>()((set, get) => ({
  ready: false,
  photos: [],
  sources: [],
  filter: 'all',
  viewerId: null,
  indexing: IDLE,
  interrupted: [],
  error: null,
  visibility: {},

  async load() {
    const db = await getDb();
    const [stored, sources, interrupted, favorites, visibility] = await Promise.all([
      db.getAll('photos'),
      restoreSources(),
      interruptedIndexings(),
      db.getAll('favorites'),
      db.getAll('visibility'),
    ]);
    favoriteSet.clear();
    for (const favorite of favorites) favoriteSet.add(favorite.fingerprint);
    const migrated = migrateDates(stored);
    const photos = stored.map(withFavorite);
    if (migrated.length > 0) {
      const tx = db.transaction('photos', 'readwrite');
      await Promise.all([...migrated.map((p) => tx.store.put(p)), tx.done]);
    }
    // The state is saved every batch: photos saved after the last save are counted too (A-07)
    const counts = new Map<string, number>();
    for (const photo of photos) counts.set(photo.sourceId, (counts.get(photo.sourceId) ?? 0) + 1);
    const resumable = interrupted.map((state) => ({
      ...state,
      done: Math.min(state.total, Math.max(state.done, counts.get(state.sourceId) ?? 0)),
    }));
    set({
      ready: true,
      photos: photos.sort(comparePhotos),
      sources,
      interrupted: resumable,
      visibility: Object.fromEntries(visibility.map((v) => [v.fingerprint, v.hidden])),
    });
  },

  async indexFolder(source) {
    if (currentIndexing) return;
    // Taken at once, before any await, so a removal cannot slip in while it starts
    const controller = new AbortController();
    currentIndexing = { sourceId: source.id, controller };
    // Ask the browser to keep the cache even when the disk gets full (best effort)
    void navigator.storage?.persist?.().catch(() => false);
    const record = await saveSource(source);
    set((s) => ({
      sources: [...s.sources.filter((r) => r.id !== record.id), record],
      interrupted: s.interrupted.filter((i) => i.sourceId !== source.id),
      indexing: {
        ...IDLE,
        status: 'scanning',
        sourceLabel: source.label,
        sourceKind: source.kind,
        chosen: source instanceof DevicePhotosSource ? source.pendingCount : undefined,
      },
      error: null,
    }));

    const indexer = indexerFactory();
    let buffer: PhotoRecord[] = [];
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      timer = null;
      if (buffer.length === 0) return;
      const incoming = buffer;
      buffer = [];
      evictThumbnails(incoming.map((r) => r.id));
      set((s) => ({ photos: mergePhotos(s.photos, incoming) }));
    };
    try {
      const summary = await indexSource(source, {
        indexer,
        signal: controller.signal,
        onProgress: ({ phase, done, total, todo, processed }) =>
          set((s) => ({
            indexing: {
              ...s.indexing,
              status: phase,
              done,
              total,
              todo,
              processed,
              startedAt:
                phase === 'indexing' ? (s.indexing.startedAt ?? Date.now()) : s.indexing.startedAt,
            },
          })),
        onRecords: (records) => {
          buffer.push(...records);
          // The gallery fills up as photos arrive, without re-sorting on every single photo
          timer ??= setTimeout(flush, 250);
        },
      });
      if (timer) clearTimeout(timer);
      flush();
      if (summary.aborted) {
        const interrupted = await interruptedIndexings();
        set({ indexing: IDLE, interrupted });
        if (!interrupted.some((i) => i.sourceId === source.id)) {
          // Stopped while still listing the files: nothing was added, nothing to resume. A folder
          // that was never analysed is not kept; the user is told so.
          if (!get().photos.some((p) => p.sourceId === source.id)) {
            await (await getDb()).delete('sources', source.id);
            set((s) => ({ sources: s.sources.filter((r) => r.id !== source.id) }));
          }
          useToast.getState().show('indexing.stoppedEarly');
        }
        // Otherwise the "Reprendre" banner offers to finish later
      } else {
        const startedAt = get().indexing.startedAt;
        if (startedAt) rememberRate(summary.indexed, Date.now() - startedAt);
        set((s) => ({ indexing: { ...s.indexing, status: 'done', summary } }));
      }
    } catch (error) {
      if (timer) clearTimeout(timer);
      flush();
      // Technical details stay in the console; the user gets a translated message (A-02)
      console.error(error);
      set({
        indexing: IDLE,
        error:
          error instanceof CopyFailedError
            ? 'copy-failed'
            : error instanceof Error
              ? error.message
              : String(error),
      });
    } finally {
      indexer.dispose();
      if (currentIndexing?.controller === controller) currentIndexing = null;
    }
    // Photos chosen while another analysis was running: their turn now
    const device = liveSource(DEVICE_SOURCE_ID);
    if (
      device instanceof DevicePhotosSource &&
      device.pendingCount > 0 &&
      !controller.signal.aborted
    ) {
      await get().indexFolder(device);
    }
  },

  async dismissInterrupted(sourceId) {
    set((s) => ({ interrupted: s.interrupted.filter((i) => i.sourceId !== sourceId) }));
    await (await getDb()).delete('indexingState', sourceId);
  },

  stopIndexing() {
    if (!currentIndexing) return;
    currentIndexing.controller.abort();
    set((s) => ({ indexing: { ...s.indexing, stopping: true } }));
  },

  async removeSource(sourceId) {
    if (currentIndexing?.sourceId === sourceId) return false;
    // Photos chosen on the phone: Ambrea's own copies are deleted first to free the space (D-21);
    // if that fails, nothing else changes and the user is told (no orphan copies left behind)
    const live = liveSource(sourceId);
    if (live instanceof DevicePhotosSource) await live.removeCopies();
    const db = await getDb();
    const ids = await db.getAllKeysFromIndex('photos', 'bySource', sourceId);
    const tx = db.transaction(['photos', 'thumbnails', 'sources', 'indexingState'], 'readwrite');
    for (const id of ids) {
      void tx.objectStore('photos').delete(id);
      void tx.objectStore('thumbnails').delete(id);
    }
    void tx.objectStore('sources').delete(sourceId);
    void tx.objectStore('indexingState').delete(sourceId);
    await tx.done;
    unregisterSource(sourceId);
    evictThumbnails(ids);
    set((s) => ({
      photos: s.photos.filter((p) => p.sourceId !== sourceId),
      sources: s.sources.filter((r) => r.id !== sourceId),
      interrupted: s.interrupted.filter((i) => i.sourceId !== sourceId),
      viewerId: null,
    }));
    return true;
  },

  async putCloudPhotos(entries) {
    if (entries.length === 0) return;
    const db = await getDb();
    const tx = db.transaction(['photos', 'thumbnails'], 'readwrite');
    for (const { record, thumbnail } of entries) {
      void tx.objectStore('photos').put(record);
      if (thumbnail) void tx.objectStore('thumbnails').put({ id: record.id, blob: thumbnail });
    }
    await tx.done;
    evictThumbnails(entries.map((e) => e.record.id));
    set((s) => ({
      photos: mergePhotos(
        s.photos,
        entries.map((e) => e.record),
      ),
    }));
  },

  async removeCloudPhotos(fingerprints) {
    const wanted = fingerprints ? new Set(fingerprints) : null;
    const gone = get().photos.filter(
      (p) =>
        p.sourceId === CLOUD_SOURCE_ID && (!wanted || (p.fingerprint && wanted.has(p.fingerprint))),
    );
    const db = await getDb();
    const ids = wanted
      ? gone.map((p) => p.id)
      : await db.getAllKeysFromIndex('photos', 'bySource', CLOUD_SOURCE_ID);
    if (ids.length === 0) return;
    const tx = db.transaction(['photos', 'thumbnails'], 'readwrite');
    for (const id of ids) {
      void tx.objectStore('photos').delete(id);
      void tx.objectStore('thumbnails').delete(id);
    }
    await tx.done;
    evictThumbnails(ids);
    const removed = new Set<string>(ids);
    set((s) => ({
      photos: s.photos.filter((p) => !removed.has(p.id)),
      viewerId: s.viewerId && removed.has(s.viewerId) ? null : s.viewerId,
    }));
  },

  async toggleFavorite(id) {
    const photo = get().photos.find((p) => p.id === id);
    if (!photo?.fingerprint) return;
    const fingerprint = photo.fingerprint;
    const favorite = !photo.favorite;
    if (favorite) favoriteSet.add(fingerprint);
    else favoriteSet.delete(fingerprint);
    // Every copy of the same photo (two folders) follows
    set((s) => ({
      photos: s.photos.map((p) => (p.fingerprint === fingerprint ? { ...p, favorite } : p)),
    }));
    const db = await getDb();
    if (favorite) await db.put('favorites', { fingerprint, createdAt: Date.now() });
    else await db.delete('favorites', fingerprint);
  },

  async setFavorites(ids, favorite) {
    const wanted = new Set(ids);
    const fingerprints = new Set(
      get()
        .photos.filter((p) => wanted.has(p.id) && p.fingerprint)
        .map((p) => p.fingerprint!),
    );
    if (fingerprints.size === 0) return;
    for (const fingerprint of fingerprints) {
      if (favorite) favoriteSet.add(fingerprint);
      else favoriteSet.delete(fingerprint);
    }
    // Every copy of the same photo follows
    set((s) => ({
      photos: s.photos.map((p) =>
        p.fingerprint && fingerprints.has(p.fingerprint) && p.favorite !== favorite
          ? { ...p, favorite }
          : p,
      ),
    }));
    const db = await getDb();
    const tx = db.transaction('favorites', 'readwrite');
    const now = Date.now();
    for (const fingerprint of fingerprints) {
      if (favorite) void tx.store.put({ fingerprint, createdAt: now });
      else void tx.store.delete(fingerprint);
    }
    await tx.done;
  },

  async setHidden(ids, hidden) {
    const wanted = new Set(ids);
    const fingerprints = new Set(
      get()
        .photos.filter((p) => wanted.has(p.id) && p.fingerprint)
        .map((p) => p.fingerprint!),
    );
    if (fingerprints.size === 0) return;
    set((s) => {
      const visibility = { ...s.visibility };
      for (const fingerprint of fingerprints) visibility[fingerprint] = hidden;
      return { visibility };
    });
    const db = await getDb();
    const tx = db.transaction('visibility', 'readwrite');
    const now = Date.now();
    for (const fingerprint of fingerprints)
      void tx.store.put({ fingerprint, hidden, updatedAt: now });
    await tx.done;
  },

  async importVisibility(entries) {
    const list = Object.entries(entries);
    if (list.length === 0) return;
    set((s) => ({ visibility: { ...s.visibility, ...entries } }));
    const db = await getDb();
    const tx = db.transaction('visibility', 'readwrite');
    const now = Date.now();
    for (const [fingerprint, hidden] of list)
      void tx.store.put({ fingerprint, hidden, updatedAt: now });
    await tx.done;
  },

  async importFavorites(fingerprints) {
    const db = await getDb();
    const tx = db.transaction('favorites', 'readwrite');
    const now = Date.now();
    for (const fingerprint of fingerprints) {
      favoriteSet.add(fingerprint);
      void tx.store.put({ fingerprint, createdAt: now });
    }
    await tx.done;
    set((s) => ({ photos: s.photos.map(withFavorite) }));
  },

  setFilter(filter) {
    set({ filter });
  },

  openViewer(id) {
    set({ viewerId: id });
  },

  closeViewer() {
    set({ viewerId: null });
  },

  dismissSummary() {
    set({ indexing: IDLE });
  },
}));

/** Tests only */
export function resetLibraryForTests(): void {
  favoriteSet.clear();
  useLibrary.setState({
    ready: false,
    photos: [],
    sources: [],
    filter: 'all',
    viewerId: null,
    indexing: IDLE,
    interrupted: [],
    error: null,
    visibility: {},
  });
}
