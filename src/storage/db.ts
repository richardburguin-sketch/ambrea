import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { SESSION_STORAGE_KEY } from '../cloud/client';
import type { Album, FavoriteRecord } from '../albums/types';
import type { VisibilityRecord } from '../library/types';
import type { IndexingStateRecord, PhotoRecord, SourceRecord } from '../library/types';

/**
 * Technical name from before the app was called Ambrea. Kept on purpose: renaming the database
 * would lose every library already indexed in the browser (same origin, new name = empty base).
 */
export const DB_NAME = 'albums-photo';
/**
 * Bump and add a step in `upgrade` for every schema change (migrations from v1 on).
 * v2 (J2): albums, and favourites keyed by photo fingerprint.
 * v3 (J3.5): copies of the photos chosen on a phone when OPFS is missing (D-21), and photos
 * hidden or shown again by hand, keyed by fingerprint (D-23).
 */
export const DB_VERSION = 4;

/**
 * v4 (2.0.0-beta.10, A-B9-01): the sync memory lives IN the database it describes, so a new or
 * recreated database never inherits the memory of another one. One record per account.
 */
export interface SyncMemoryRecord {
  /** The account; or `removed:<album id>`, a deletion made here (A-B10-02, see removedKey) */
  userId: string;
  ids: string[];
  /** Server time of the last sync (the newest date seen online) */
  at: number;
  /** Deletions only: when the person made it, which can be long before it is sent */
  when?: number;
  /** Deletions online at the last sync: album and date of its row (A-B12-02) */
  gone?: [string, number][];
}

/**
 * A-B10-02: an album deleted by the person on this device, written with the deletion itself. Only
 * this record makes the sync mark an album deleted online: an album merely absent from a tab
 * (made in another tab, not read yet) never does. Kept in `syncMemory` on purpose: a new store
 * would need a new database version, which a tab still open on an older Ambrea would block.
 * `ids` holds the album, `at` the date of the version deleted, `when` the moment it was deleted.
 */
const REMOVED = 'removed:';
export const removedKey = (albumId: string): string => `${REMOVED}${albumId}`;
export const isRemovedKey = (key: string): boolean => key.startsWith(REMOVED);

/**
 * A-B11-01: an album the person put back from a copy, kept in `syncMemory` like a deletion and
 * until the next sync: it then wins over its deletion online, whatever the date of the copy.
 */
export const restoredKey = (albumId: string): string => `restored:${albumId}`;

/** A photo chosen with « Choisir des photos », kept in the browser (fallback of OPFS, D-21). */
export interface CopyRecord {
  /** `${sourceId}|${path}` */
  key: string;
  sourceId: string;
  path: string;
  file: File;
}

export interface ThumbnailRecord {
  id: string;
  blob: Blob;
}

export interface AlbumsDB extends DBSchema {
  sources: { key: string; value: SourceRecord };
  photos: { key: string; value: PhotoRecord; indexes: { bySource: string } };
  thumbnails: { key: string; value: ThumbnailRecord };
  indexingState: { key: string; value: IndexingStateRecord };
  albums: { key: string; value: Album };
  favorites: { key: string; value: FavoriteRecord };
  copies: { key: string; value: CopyRecord; indexes: { bySource: string } };
  visibility: { key: string; value: VisibilityRecord };
  syncMemory: { key: string; value: SyncMemoryRecord };
}

export type Database = IDBPDatabase<AlbumsDB>;

/**
 * One database per account (A-B-04, confidentiality). The database from before accounts keeps its
 * name and goes to ONE account: the one that already saved albums from it, otherwise the first to
 * sign in after the update. Nothing is copied or deleted: every other account gets its own, empty
 * database, and a signed-out device opens an empty one too.
 */
export const OWNER_KEY = 'ambrea.cloud.dbOwner';
const KNOWN_KEY = 'ambrea.cloud.known';
const GUEST_DB = `${DB_NAME}-guest`;

/** Whose data is open now: an account id, null (nobody), undefined (not decided yet) */
let openUser: string | null | undefined;
let dbName: string | undefined;

function legacyOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

/** The account that saved albums from the old database, when there is only one */
function previousOwner(): string | null {
  try {
    const all = JSON.parse(localStorage.getItem(KNOWN_KEY) ?? '{}') as Record<
      string,
      { ids?: unknown[] } | undefined
    >;
    const savers = Object.entries(all).filter(
      ([, known]) => Array.isArray(known?.ids) && known.ids.length > 0,
    );
    return savers.length === 1 ? savers[0]![0] : null;
  } catch {
    return null;
  }
}

/** Database name for an account (null: nobody signed in). Claims the old database if free. */
export function nameFor(userId: string | null): string {
  let owner = legacyOwner();
  if (!owner && userId) {
    owner = previousOwner() ?? userId;
    try {
      localStorage.setItem(OWNER_KEY, owner);
    } catch {
      // Storage refused: this account gets its own database, the old one stays untouched
      return `${DB_NAME}-${userId}`;
    }
  }
  if (!userId) return owner ? GUEST_DB : DB_NAME;
  return owner === userId ? DB_NAME : `${DB_NAME}-${userId}`;
}

/** True when the database open is the one from before accounts (A-B9-01) */
export function isOriginalDb(): boolean {
  resolveScope();
  return dbName === DB_NAME;
}

/** The account that owns the database from before accounts, if one was decided (A-B9-01) */
export const originalDbOwner = legacyOwner;

/** The account kept in this browser (session stored by the online service), read without it */
function storedUserId(): string | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    const id = raw ? (JSON.parse(raw) as { user?: { id?: unknown } }).user?.id : undefined;
    return typeof id === 'string' && id ? id : null;
  } catch {
    return null;
  }
}

function resolveScope(): void {
  if (dbName !== undefined) return;
  openUser = storedUserId();
  dbName = nameFor(openUser);
}

let dbPromise: Promise<Database> | null = null;

/**
 * Opens the data of this account (null: nobody), closing the previous one. Returns true when it
 * changed: the caller then empties and reloads what it shows (A-B-04).
 */
export async function openAccountData(userId: string | null): Promise<boolean> {
  resolveScope();
  const next = nameFor(userId);
  const changed = next !== dbName || userId !== openUser;
  if (next !== dbName && dbPromise) {
    const old = dbPromise;
    dbPromise = null;
    (await old.catch(() => null))?.close();
  }
  dbName = next;
  openUser = userId;
  return changed;
}

/**
 * Guard before anything leaves the device: the data open must be this account's. Refuses when
 * another account's data is open, or nobody's once the old database has an owner.
 */
export function dataBelongsTo(userId: string): boolean {
  resolveScope();
  if (openUser === userId) return true;
  return openUser === null && !legacyOwner();
}

export function getDb(): Promise<Database> {
  resolveScope();
  dbPromise ??= openDB<AlbumsDB>(dbName!, DB_VERSION, {
    async upgrade(db, oldVersion, _newVersion, tx) {
      if (oldVersion < 1) {
        db.createObjectStore('sources', { keyPath: 'id' });
        const photos = db.createObjectStore('photos', { keyPath: 'id' });
        photos.createIndex('bySource', 'sourceId');
        db.createObjectStore('thumbnails', { keyPath: 'id' });
        db.createObjectStore('indexingState', { keyPath: 'sourceId' });
      }
      if (oldVersion < 2) {
        db.createObjectStore('albums', { keyPath: 'id' });
        const favorites = db.createObjectStore('favorites', { keyPath: 'fingerprint' });
        // Favourites set on 0.3 and before were stored on the photo: carry them over (UT-J2-05)
        if (oldVersion >= 1) {
          const now = Date.now();
          for (const photo of await tx.objectStore('photos').getAll()) {
            if (photo.favorite && photo.fingerprint) {
              await favorites.put({ fingerprint: photo.fingerprint, createdAt: now });
            }
          }
        }
      }
      if (oldVersion < 3) {
        const copies = db.createObjectStore('copies', { keyPath: 'key' });
        copies.createIndex('bySource', 'sourceId');
        db.createObjectStore('visibility', { keyPath: 'fingerprint' });
      }
      if (oldVersion < 4) db.createObjectStore('syncMemory', { keyPath: 'userId' });
    },
  });
  return dbPromise;
}

/** Tests only: close and forget the connection so a fresh database can be opened. */
export async function closeDbForTests(): Promise<void> {
  if (dbPromise) (await dbPromise).close();
  dbPromise = null;
  dbName = undefined;
  openUser = undefined;
}
