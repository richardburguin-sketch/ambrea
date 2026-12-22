import { parseBackup } from '../albums/backup';
import type { Album } from '../albums/types';

/** One album as kept online (table `albums`, one row per album and owner) */
export interface RemoteAlbum {
  id: string;
  data: unknown;
  schema_version: number;
  updated_at: number;
  deleted: boolean;
  /** Erased for good (D-73): an empty trace, so every device removes it and none sends it back */
  erased?: boolean;
  /** When the service saw it deleted (D-99); only read for « Albums supprimés » */
  deleted_at?: string | null;
}

/** An album deleted by the person on this device (A-B10-02) */
export interface Removal {
  /** Date of the version deleted */
  version: number;
  /** When it was deleted: a change made elsewhere since then brings the album back */
  when: number;
}

export interface SyncPlan {
  /** Newer online: written here (another device changed them) */
  pull: Album[];
  /** Newer here, or not online yet: sent */
  push: Album[];
  /** Deleted on another device after their last change here: removed here too */
  removeHere: string[];
  /** Deleted here by the person (A-B10-02): marked deleted online (never erased, D-41) */
  markDeleted: string[];
}

/**
 * Reads an album that comes from the server like a backup: the same checks (sizes, ids,
 * fingerprints), so a damaged or forged row never reaches the screen. null when refused.
 */
export function readRemoteAlbum(row: RemoteAlbum): Album | null {
  try {
    const file = parseBackup(
      JSON.stringify({
        app: 'ambrea',
        kind: 'backup',
        schemaVersion: 2,
        albums: [row.data],
        favorites: [],
      }),
    );
    const album = file.albums[0];
    return album && album.id === row.id ? album : null;
  } catch {
    return null;
  }
}

/** A date from the server more than 10 minutes ahead (wrong clock, forged row) counts as now + 10 min */
const FUTURE_MS = 10 * 60 * 1000;

/**
 * What to exchange with the server (MVP, plusieurs postes). The most recent change wins, album by
 * album, as for a backup. `removed` holds the albums deleted by the person on this device, with
 * the version deleted. An album online, absent here and not in `removed` is always
 * downloaded: an absence never counts as a deletion (A-B9-01, A-B10-02).
 */
export function planSync(
  local: Album[],
  remote: RemoteAlbum[],
  removed: ReadonlyMap<string, Removal>,
  lastSync = 0,
  now = Date.now(),
): SyncPlan {
  const plan: SyncPlan = { pull: [], push: [], removeHere: [], markDeleted: [] };
  const here = new Map(local.map((a) => [a.id, a]));
  const online = new Map(remote.map((r) => [r.id, r]));
  for (const original of remote) {
    const row = { ...original, updated_at: Math.min(original.updated_at, now + FUTURE_MS) };
    const mine = here.get(row.id);
    // Erased for good (D-73): removed here whatever changed here since, never sent back
    if (row.erased) {
      if (mine) plan.removeHere.push(row.id);
      continue;
    }
    if (row.deleted) {
      if (mine && mine.updatedAt <= row.updated_at) plan.removeHere.push(row.id);
      else if (mine) plan.push.push(mine); // changed here after the deletion: it comes back
      continue;
    }
    if (!mine) {
      // Deleted here, unless another device changed it since the last sync: then it comes back
      // (review of PR #39: a change made elsewhere is never lost to a deletion made here)
      const removal = removed.get(row.id);
      if (removal && row.updated_at <= Math.max(removal.version, lastSync))
        plan.markDeleted.push(row.id);
      else {
        const album = readRemoteAlbum(row);
        if (album) plan.pull.push(album);
      }
      continue;
    }
    if (row.updated_at > mine.updatedAt) {
      const album = readRemoteAlbum(row);
      // A-B10-04: a row dated after the album it holds brings nothing new. Pulling it changed
      // nothing here, so it was pulled again, without end
      if (album && album.updatedAt > mine.updatedAt) plan.pull.push(album);
      else if (album && album.updatedAt < mine.updatedAt) plan.push.push(mine);
    } else if (mine.updatedAt > row.updated_at) plan.push.push(mine);
  }
  for (const album of local) if (!online.has(album.id)) plan.push.push(album);
  return plan;
}

/** Ids online and not deleted once the plan is carried out: the « known » ids of the next sync */
export function knownAfter(remote: RemoteAlbum[], plan: SyncPlan): Set<string> {
  const ids = new Set(remote.filter((r) => !r.deleted).map((r) => r.id));
  for (const album of plan.push) ids.add(album.id);
  for (const id of [...plan.markDeleted, ...plan.removeHere]) ids.delete(id);
  return ids;
}

/** Same limit as a backup (backup.ts): a bigger album would be sent but never read back */
export const MAX_ALBUM_BYTES = 10 * 1024 * 1024;
export const fitsOnline = (album: Album): boolean =>
  new Blob([JSON.stringify(album)]).size <= MAX_ALBUM_BYTES;

/** The row sent for an album */
export function toRow(album: Album): Omit<RemoteAlbum, 'deleted'> & { deleted: false } {
  return {
    id: album.id,
    data: album,
    schema_version: album.schemaVersion,
    updated_at: album.updatedAt,
    deleted: false,
  };
}

/**
 * The same row, marked deleted. Same columns as `toRow`, no more: rows sent together are all given
 * every column of any of them, and `erased`, empty on the others, is refused by the service. The
 * whole sending then failed, every time (A-B18-01).
 */
export function toDeletedRow(row: RemoteAlbum, when: number) {
  return {
    id: row.id,
    data: row.data,
    schema_version: row.schema_version,
    updated_at: Math.max(when, row.updated_at + 1),
    deleted: true,
  };
}
