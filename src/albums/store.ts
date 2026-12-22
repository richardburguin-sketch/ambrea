import { create } from 'zustand';
import type { PhotoRecord } from '../library/types';
import { setUsageProvider } from '../library/usage';
import { appendPages, fillPhotos, removeFingerprint } from '../editor/layout';
import type { Layout } from '../editor/types';
import type { RemoteAlbum, Removal } from '../cloud/sync';
import { getDb, isRemovedKey, removedKey, restoredKey } from '../storage/db';
import {
  ALBUM_SCHEMA_VERSION,
  ALBUM_TITLE_MAX,
  withFormat,
  type Album,
  type AlbumFormat,
} from './types';

export interface AddResult {
  added: number;
  duplicates: number;
}

interface AlbumsState {
  ready: boolean;
  albums: Album[];
  /** fingerprint → number of albums using it (badge "dans N albums", filter "Jamais utilisées") */
  usage: Map<string, number>;
  load(): Promise<void>;
  create(title: string, format?: AlbumFormat): Promise<Album | null>;
  /** « Format du livre » (EV-50): the pages are in % of the page, so they take the new shape */
  setFormat(id: string, format: AlbumFormat): Promise<void>;
  rename(id: string, title: string): Promise<void>;
  /** Deleted by the person: noted in the database, so the deletion travels online (A-B10-02) */
  remove(id: string): Promise<void>;
  /**
   * Deleted on another device at `deletedAt`: leaves this one, nothing to tell the server. Kept
   * when another tab has written it since (put back from a copy, changed).
   */
  drop(id: string, deletedAt?: number): Promise<void>;
  /**
   * Takes what another tab of this browser wrote (albums made, changed or deleted there), and
   * returns the deletions made on this device, by album id (A-B10-02)
   */
  refresh(): Promise<Map<string, Removal>>;
  /** These deletions, as `refresh` gave them, are known online: nothing left to send (A-B10-02) */
  forgetRemovals(removals: ReadonlyMap<string, Removal>): Promise<void>;
  addPhotos(id: string, photos: PhotoRecord[]): Promise<AddResult>;
  /** Removes a photo from the album, and from every page where it was placed */
  removePhoto(id: string, fingerprint: string): Promise<void>;
  /** Saves the page layout of an album (J3) */
  setLayout(id: string, layout: Layout): Promise<void>;
  /** Turns « Made with Ambrea » on the last printed page on or off (J4) */
  setColophon(id: string, on: boolean): Promise<void>;
  /**
   * Adds albums from a backup. An album that exists here too keeps its most recent version, so
   * an old backup never wipes recent changes. Returns how many albums were written.
   */
  importAlbums(albums: Album[]): Promise<number>;
  /**
   * « Remettre une copie » (A-B11-01): as `importAlbums`, noting that the person wants these
   * albums, so that a deletion made before does not take them away at the next sync
   */
  restoreFromCopy(albums: Album[]): Promise<number>;
  /**
   * Given the rows online, makes the albums put back from a copy win over a deletion made before.
   * The most recent of the copy and of the version deleted (given by `read`) comes back. Erased
   * for good, an album comes back under a new id: its empty trace online stays empty (D-73).
   */
  settleRestored(
    online: RemoteAlbum[],
    read: (row: RemoteAlbum) => Album | null,
    /** Deletions already online at the last sync (date of the row); without it, only dates tell */
    goneBefore?: ReadonlyMap<string, number>,
  ): Promise<void>;
}

/** Trims, collapses spaces and caps the length. Returns '' for a blank title. */
export function cleanTitle(title: string): string {
  return title.replace(/\s+/g, ' ').trim().slice(0, ALBUM_TITLE_MAX);
}

/** Newest first: the album being worked on is at the top. */
function sortAlbums(albums: Album[]): Album[] {
  return [...albums].sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
}

export function computeUsage(albums: Album[]): Map<string, number> {
  const usage = new Map<string, number>();
  for (const album of albums) {
    for (const fingerprint of new Set(album.items.map((i) => i.fingerprint))) {
      usage.set(fingerprint, (usage.get(fingerprint) ?? 0) + 1);
    }
  }
  return usage;
}

/** An album written here is wanted: a deletion made before in another tab no longer counts */
async function save(albums: Album[]): Promise<void> {
  const tx = (await getDb()).transaction(['albums', 'syncMemory'], 'readwrite');
  await Promise.all([
    ...albums.map((a) => tx.objectStore('albums').put(a)),
    ...albums.map((a) => tx.objectStore('syncMemory').delete(removedKey(a.id))),
    tx.done,
  ]);
}

/** Deletions being written: a reading of the database started before them must not undo them */
const removing = new Set<string>();

export const useAlbums = create<AlbumsState>()((set, get) => {
  const commit = (albums: Album[]) => {
    const usage = computeUsage(albums);
    setUsageProvider((fingerprint) => usage.get(fingerprint) ?? 0);
    set({ albums: sortAlbums(albums), usage });
  };
  const update = async (id: string, change: (album: Album) => Album | null) => {
    const album = get().albums.find((a) => a.id === id);
    if (!album) return null;
    const next = change(album);
    if (!next) return album;
    // Always after the version it changes, even when this device's clock is late: otherwise the
    // next sync would put the previous version back
    const updated = { ...next, updatedAt: Math.max(Date.now(), album.updatedAt + 1) };
    commit(get().albums.map((a) => (a.id === id ? updated : a)));
    await save([updated]);
    return updated;
  };

  return {
    ready: false,
    albums: [],
    usage: new Map(),

    async load() {
      // Albums made before J4 get their format here (review of PR #12, finding 1)
      const albums = (await (await getDb()).getAll('albums')).map(withFormat);
      commit(albums);
      set({ ready: true });
    },

    async create(title, format = 'square-30') {
      const clean = cleanTitle(title);
      if (!clean) return null;
      const now = Date.now();
      const album: Album = {
        id: `album:${crypto.randomUUID()}`,
        schemaVersion: ALBUM_SCHEMA_VERSION,
        title: clean,
        format,
        createdAt: now,
        updatedAt: now,
        items: [],
      };
      commit([...get().albums, album]);
      await save([album]);
      return album;
    },

    async setColophon(id, on) {
      await update(id, (album) =>
        (album.colophon !== false) === on ? null : { ...album, colophon: on },
      );
    },

    async setFormat(id, format) {
      await update(id, (album) => (album.format === format ? null : { ...album, format }));
    },

    async rename(id, title) {
      const clean = cleanTitle(title);
      if (!clean) return;
      await update(id, (album) => (album.title === clean ? null : { ...album, title: clean }));
    },

    async remove(id) {
      const album = get().albums.find((a) => a.id === id);
      removing.add(id);
      commit(get().albums.filter((a) => a.id !== id));
      try {
        const tx = (await getDb()).transaction(['albums', 'syncMemory'], 'readwrite');
        // In one go: never a deletion without its note, nor a note without its deletion
        await Promise.all([
          tx.objectStore('albums').delete(id),
          tx.objectStore('syncMemory').delete(restoredKey(id)),
          album &&
            tx.objectStore('syncMemory').put({
              userId: removedKey(id),
              ids: [id],
              at: album.updatedAt,
              when: Date.now(),
            }),
          tx.done,
        ]);
      } finally {
        removing.delete(id);
      }
    },

    async drop(id, deletedAt = Infinity) {
      const tx = (await getDb()).transaction('albums', 'readwrite');
      const stored = await tx.store.get(id);
      const kept = stored && stored.updatedAt > deletedAt ? withFormat(stored) : null;
      if (!kept) await tx.store.delete(id);
      await tx.done;
      const others = get().albums.filter((a) => a.id !== id);
      commit(kept ? [...others, kept] : others);
    },

    async refresh() {
      const db = await getDb();
      const tx = db.transaction(['albums', 'syncMemory']);
      const [stored, memory] = await Promise.all([
        tx.objectStore('albums').getAll(),
        tx.objectStore('syncMemory').getAll(),
        tx.done,
      ]);
      const removed = new Map<string, Removal>();
      for (const { userId, ids, at, when } of memory)
        if (isRemovedKey(userId) && ids[0]) removed.set(ids[0], { version: at, when: when ?? at });
      // Another account's data was opened meanwhile (A-B-04): nothing read here is for it
      if ((await getDb()) !== db) return removed;
      const mine = new Map(get().albums.map((a) => [a.id, a]));
      let changed = false;
      for (const album of stored) {
        const here = mine.get(album.id);
        if (removing.has(album.id) || (here && here.updatedAt >= album.updatedAt)) continue;
        mine.set(album.id, withFormat(album));
        changed = true;
      }
      const inDb = new Set(stored.map((a) => a.id));
      for (const [id, { version }] of removed) {
        // Written again after the deletion: the album is wanted
        if (inDb.has(id)) {
          removed.delete(id);
          continue;
        }
        const here = mine.get(id);
        if (!here || here.updatedAt > version) continue;
        mine.delete(id);
        changed = true;
      }
      if (changed) commit([...mine.values()]);
      return removed;
    },

    async forgetRemovals(removals) {
      if (removals.size === 0) return;
      const tx = (await getDb()).transaction('syncMemory', 'readwrite');
      for (const [id, { version, when }] of removals) {
        const note = await tx.store.get(removedKey(id));
        // Deleted again since: that deletion is not sent yet
        if (note && note.at === version && (note.when ?? note.at) === when)
          await tx.store.delete(removedKey(id));
      }
      await tx.done;
    },

    async addPhotos(id, photos) {
      let result: AddResult = { added: 0, duplicates: 0 };
      await update(id, (album) => {
        const present = new Set(album.items.map((i) => i.fingerprint));
        const now = Date.now();
        const items = [...album.items];
        for (const photo of photos) {
          // Only displayable photos with a fingerprint can be referenced
          if (photo.status !== 'ok' || !photo.fingerprint) continue;
          if (present.has(photo.fingerprint)) {
            result = { ...result, duplicates: result.duplicates + 1 };
            continue;
          }
          present.add(photo.fingerprint);
          items.push({ fingerprint: photo.fingerprint, photoId: photo.id, addedAt: now });
          result = { ...result, added: result.added + 1 };
        }
        if (result.added === 0) return null;
        if (!album.layout) return { ...album, items };
        // D-34: the photos added after the layout get their own pages at the end of the book
        const added = items.slice(album.items.length).map((i) => i.fingerprint);
        const byFingerprint = new Map(photos.map((p) => [p.fingerprint, p]));
        const layout = appendPages(
          album.layout,
          fillPhotos(added, (f) => byFingerprint.get(f)),
        );
        return { ...album, items, layout };
      });
      return result;
    },

    async removePhoto(id, fingerprint) {
      await update(id, (album) => ({
        ...album,
        items: album.items.filter((i) => i.fingerprint !== fingerprint),
        ...(album.layout ? { layout: removeFingerprint(album.layout, fingerprint) } : {}),
      }));
    },

    async setLayout(id, layout) {
      await update(id, (album) =>
        album.layout === layout ? null : { ...album, schemaVersion: ALBUM_SCHEMA_VERSION, layout },
      );
    },

    async importAlbums(albums) {
      const byId = new Map(get().albums.map((a) => [a.id, a]));
      const written = albums.filter((album) => {
        const local = byId.get(album.id);
        return !local || album.updatedAt > local.updatedAt;
      });
      if (written.length === 0) return 0;
      for (const album of written) byId.set(album.id, album);
      commit([...byId.values()]);
      await save(written);
      return written.length;
    },

    async restoreFromCopy(albums) {
      const written = await get().importAlbums(albums);
      // Every album of the copy, even one still here unchanged: it may be deleted elsewhere already
      const tx = (await getDb()).transaction('syncMemory', 'readwrite');
      const when = Date.now();
      await Promise.all([
        ...albums.map((a) =>
          tx.store.put({ userId: restoredKey(a.id), ids: [a.id], at: a.updatedAt, when }),
        ),
        tx.done,
      ]);
      return written;
    },

    async settleRestored(online, read, goneBefore) {
      const tx = (await getDb()).transaction(['albums', 'syncMemory'], 'readwrite');
      const stored = tx.objectStore('albums');
      const notes = tx.objectStore('syncMemory');
      const settled = new Map<string, Album>();
      for (const row of online) {
        // Read and cleared in one go: two tabs never settle the same album twice
        const note = await notes.get(restoredKey(row.id));
        if (!note) continue;
        await notes.delete(restoredKey(row.id));
        const mine = await stored.get(row.id);
        // Deleted after the copy was put back: that deletion counts
        const deletedBefore = goneBefore?.get(row.id) === row.updated_at;
        if (!mine || !row.deleted) continue;
        if (!deletedBefore && row.updated_at > (note.when ?? 0)) continue;
        // The version deleted may be more recent than the copy: it is the one that comes back
        const theirs = row.erased ? null : read(row);
        const best = theirs && theirs.updatedAt > mine.updatedAt ? theirs : mine;
        const back = {
          ...best,
          id: row.erased ? `album:${crypto.randomUUID()}` : row.id,
          updatedAt: Math.max(Date.now(), row.updated_at + 1, best.updatedAt),
        };
        if (row.erased) await stored.delete(row.id);
        await stored.put(back);
        settled.set(row.id, back);
      }
      await tx.done;
      if (settled.size === 0) return;
      const others = get().albums.filter((a) => !settled.has(a.id));
      commit([...others, ...[...settled.values()].map(withFormat)]);
    },
  };
});

/**
 * Resolves the photos of an album against the library, by fingerprint. A photo whose file is
 * not in the library any more comes back as `null` (shown as "Photo introuvable").
 */
export function resolveAlbumPhotos(
  album: Album,
  byFingerprint: Map<string, PhotoRecord>,
): (PhotoRecord | null)[] {
  return album.items.map((item) => byFingerprint.get(item.fingerprint) ?? null);
}

/** Tests only */
export function resetAlbumsForTests(): void {
  setUsageProvider(() => 0);
  useAlbums.setState({ ready: false, albums: [], usage: new Map() });
}
