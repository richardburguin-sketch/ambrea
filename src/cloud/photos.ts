import type { SupabaseClient } from '@supabase/supabase-js';
import type { Album } from '../albums/types';
import { CLOUD_SOURCE_ID, useLibrary } from '../library/store';
import type { PhotoRecord } from '../library/types';
import type { PhotoSource, SourceEntry } from '../sources/PhotoSource';
import { readPhoto } from '../sources/readPhoto';
import { dropCopy, readCopy, waitingCopies } from './outbox';
import { readAll } from './readAll';
import { liveSource, registerSource, unregisterSource } from '../sources/registry';
import { dataBelongsTo, getDb } from '../storage/db';

/**
 * The photos used in albums, kept in the account's private storage (D-54, D-57, D-62 à D-65):
 * the original file and its thumbnail, so an album is whole on every device and prints from any
 * screen. Albums keep referencing them by fingerprint (CLAUDE.md rule 5).
 */

export const BUCKET = 'album-photos';
/** The source of the photos that came from the storage: « Photos de vos albums » */
export { CLOUD_SOURCE_ID };
/** Supabase's free offer, for the whole project (D-62) */
export const STORAGE_LIMIT = 1024 ** 3;
/** From this share of the limit, « Mon compte » warns (D-62) */
export const STORAGE_WARNING = 0.8;

/** A row of `album_photos`: what another device needs to show the photo */
export interface RemotePhoto {
  fingerprint: string;
  size: number;
  name: string;
  mime: string;
  width: number;
  height: number;
  orientation: number;
  taken_at: number;
  date_estimated: boolean;
}

const FINGERPRINT = /^[0-9a-f]{16,128}$/;
/** What the bucket accepts (migration 20261221090000): checked before sending, never blocking */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
const ACCEPTED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/avif',
  'image/tiff',
  '',
  'application/octet-stream',
]);
/** A file the storage would refuse (too big, not a photo): left on the device, the queue goes on */
export function sendable(file: Pick<File, 'size' | 'type'>): boolean {
  return file.size > 0 && file.size <= MAX_FILE_BYTES && ACCEPTED_TYPES.has(file.type);
}
export const originalPath = (userId: string, fingerprint: string) => `${userId}/${fingerprint}`;
export const thumbnailPath = (userId: string, fingerprint: string) =>
  `${userId}/${fingerprint}.thumb`;
export const cloudPhotoId = (fingerprint: string) => `${CLOUD_SOURCE_ID}|${fingerprint}`;

/** The fingerprints an album uses: its photos and its pages (read defensively: rows from online) */
export function albumFingerprints(albums: Iterable<Partial<Pick<Album, 'items' | 'layout'>>>) {
  const found = new Set<string>();
  const add = (value: unknown) => {
    if (typeof value === 'string' && FINGERPRINT.test(value)) found.add(value);
  };
  for (const album of albums) {
    if (Array.isArray(album.items)) for (const item of album.items) add(item?.fingerprint);
    const pages = album.layout?.pages;
    if (Array.isArray(pages))
      for (const page of [...pages, album.layout?.back])
        if (Array.isArray(page?.slots)) for (const slot of page.slots) add(slot?.fingerprint);
  }
  return found;
}

export interface PhotoPlan {
  /** Used by an album, not stored yet, and this device has it: sent (D-63, D-65) */
  upload: string[];
  /** Stored, and no album uses it any more, deleted ones kept online included: removed (D-64) */
  remove: string[];
  /** Stored, used by an album here, missing on this device: its thumbnail is fetched */
  fetch: RemotePhoto[];
  /** Came from the storage, but no longer stored or no longer needed here: forgotten here */
  forget: string[];
}

/**
 * What to send, remove, fetch and forget (UT-B5-01).
 * - `referenced`: every album of the account, deleted ones kept online included;
 * - `active`: the albums shown on this device;
 * - `here`: the photos this device can read itself (not those from the storage);
 * - `fromCloud`: the photos from the storage already on this device.
 */
export function planPhotos(input: {
  referenced: Set<string>;
  active: Set<string>;
  stored: RemotePhoto[];
  here: Set<string>;
  fromCloud: Set<string>;
}): PhotoPlan {
  const stored = new Map(input.stored.map((row) => [row.fingerprint, row]));
  const upload = [...input.referenced].filter((fp) => !stored.has(fp) && input.here.has(fp));
  const remove = [...stored.keys()].filter((fp) => !input.referenced.has(fp));
  const fetch = [...stored.values()].filter(
    (row) =>
      input.referenced.has(row.fingerprint) &&
      input.active.has(row.fingerprint) &&
      !input.here.has(row.fingerprint) &&
      !input.fromCloud.has(row.fingerprint),
  );
  const forget = [...input.fromCloud].filter(
    (fp) =>
      !stored.has(fp) || !input.referenced.has(fp) || !input.active.has(fp) || input.here.has(fp),
  );
  return { upload: upload.sort(), remove: remove.sort(), fetch, forget: forget.sort() };
}

/** The library record of a photo that came from the storage */
export function cloudRecord(row: RemotePhoto, now = Date.now()): PhotoRecord {
  return {
    id: cloudPhotoId(row.fingerprint),
    sourceId: CLOUD_SOURCE_ID,
    path: row.fingerprint,
    name: row.name,
    size: row.size,
    lastModified: row.taken_at,
    fingerprint: row.fingerprint,
    takenAt: row.taken_at,
    dateEstimated: row.date_estimated,
    dateSource: row.date_estimated ? 'file' : 'exif',
    width: row.width,
    height: row.height,
    orientation: row.orientation,
    isPortrait: row.height > row.width,
    status: 'ok',
    screenshot: false,
    favorite: false,
    indexedAt: now,
  };
}

/** Storage refused for lack of room (free offer, D-62): told as « full », nothing lost here */
export class StorageFullError extends Error {
  constructor() {
    super('storage-full');
    this.name = 'StorageFullError';
  }
}

function isFull(error: unknown): boolean {
  const { statusCode, status, message } = (error ?? {}) as {
    statusCode?: string | number;
    status?: number;
    message?: string;
  };
  return (
    String(statusCode) === '413' ||
    status === 413 ||
    /quota|exceeded|too large|payload too large/i.test(message ?? '')
  );
}

function alreadyThere(error: unknown): boolean {
  const { statusCode, status, message } = (error ?? {}) as {
    statusCode?: string | number;
    status?: number;
    message?: string;
  };
  return (
    String(statusCode) === '409' ||
    status === 409 ||
    /already exists|duplicate/i.test(message ?? '')
  );
}

/**
 * The storage, seen as a source of photos: originals are read from it, never written to the
 * device's disk (rule 1: nothing to write there anyway).
 */
export class CloudPhotoSource implements PhotoSource {
  readonly kind = 'cloud' as const;
  readonly id = CLOUD_SOURCE_ID;
  readonly label = '';

  constructor(
    private readonly client: SupabaseClient,
    private readonly userId: string,
  ) {}

  async *listFiles(): AsyncIterable<SourceEntry> {
    // Nothing to analyse: the photos come with their details from the storage
  }

  async getFile(path: string): Promise<File | null> {
    if (!FINGERPRINT.test(path)) return null;
    const { data, error } = await this.client.storage
      .from(BUCKET)
      .download(originalPath(this.userId, path));
    if (error || !data) return null;
    const record = useLibrary.getState().photos.find((p) => p.id === cloudPhotoId(path));
    return new File([data], record?.name ?? path, {
      type: data.type,
      lastModified: record?.lastModified ?? Date.now(),
    });
  }

  async hasReadAccess(): Promise<boolean> {
    return true;
  }

  async requestReadAccess(): Promise<boolean> {
    return true;
  }
}

export function attachCloudSource(client: SupabaseClient, userId: string): void {
  registerSource(new CloudPhotoSource(client, userId));
}

export async function detachCloudSource(): Promise<void> {
  unregisterSource(CLOUD_SOURCE_ID);
  // Signed out (shared device): the photos from the storage leave this device (TF-B5-08)
  await useLibrary.getState().removeCloudPhotos();
}

export interface MissingFolder {
  sourceId: string;
  label: string;
  count: number;
}

/** Photos of the albums that are not online (A-B-01), and what could change that */
export interface MissingPhotos {
  total: number;
  /** Their folder is known here but its access must be given again (one button per folder) */
  access: MissingFolder[];
  /** Access given, but the folder cannot be read: drive unplugged or not opened (A-B11-02) */
  unplugged: MissingFolder[];
  /** Not readable here (no longer on this device, refused by the storage): nothing to press */
  other: number;
}

export function missingPhotos(input: {
  wanted: Set<string>;
  online: Set<string>;
  photos: PhotoRecord[];
  /** Folders with their access given that cannot be read right now */
  unreadable?: ReadonlySet<string>;
  sourceLabel(sourceId: string): string;
}): MissingPhotos {
  const access = new Map<string, number>();
  const unplugged = new Map<string, number>();
  const unreadable = input.unreadable ?? new Set<string>();
  let other = 0;
  let total = 0;
  for (const fp of input.wanted) {
    if (input.online.has(fp)) continue;
    total++;
    const known = input.photos.filter(
      (p) => p.fingerprint === fp && p.status === 'ok' && p.sourceId !== CLOUD_SOURCE_ID,
    );
    const live = known.filter((p) => liveSource(p.sourceId));
    if (known.length > 0 && live.length === 0) {
      const id = known[0]!.sourceId;
      access.set(id, (access.get(id) ?? 0) + 1);
    } else if (live.length > 0 && live.every((p) => unreadable.has(p.sourceId))) {
      const id = live[0]!.sourceId;
      unplugged.set(id, (unplugged.get(id) ?? 0) + 1);
    } else other++;
  }
  const folders = (counts: Map<string, number>): MissingFolder[] =>
    [...counts].map(([sourceId, count]) => ({
      sourceId,
      label: input.sourceLabel(sourceId),
      count,
    }));
  return {
    total,
    access: folders(access),
    unplugged: folders(unplugged),
    other,
  };
}

/** Photos removed from the storage in one request */
export const REMOVE_AT_ONCE = 50;

export interface PhotoSyncResult {
  /** Bytes kept for the account after this round (D-62) */
  usedBytes: number;
  /** What the albums use that is still not online after this round (A-B-01) */
  missing: MissingPhotos;
  /** The same, photo by photo: told in the albums concerned (D-104) */
  notOnline: string[];
}

/**
 * One round: removes what no album uses, forgets and fetches here, then sends what is missing,
 * one photo at a time; `onLeft` tells how many are still to send. `alive` stops it after a
 * sign-out. A photo cut halfway is sent again next round: its row is written last.
 */
export async function syncPhotos(options: {
  client: SupabaseClient;
  userId: string;
  localAlbums: Album[];
  remoteAlbums: { data: unknown }[];
  /**
   * Reads the albums online again, right before removing anything: another device may have just
   * put the photo in an album (review of PR #50). Without it, `remoteAlbums` is used.
   */
  readRemoteAlbums?(): Promise<{ data: unknown }[]>;
  /** The albums of this device right now, other tabs included: a photo added meanwhile keeps its copy */
  currentAlbums?(): Promise<Album[]>;
  alive(): boolean;
  onLeft(count: number): void;
}): Promise<PhotoSyncResult> {
  const { client, userId, alive, onLeft } = options;
  // A-B-04: nothing leaves the device unless the data open is this account's
  if (!dataBelongsTo(userId)) throw new Error('data of another account');
  const storage = client.storage.from(BUCKET);
  const rows = await readAll<RemotePhoto>(
    () =>
      client
        .from('album_photos')
        .select(
          'fingerprint, size, name, mime, width, height, orientation, taken_at, date_estimated',
        ),
    'fingerprint',
  );
  // Rows read again defensively: their fingerprints make paths (review of PR #50)
  let stored = rows.filter((row) => FINGERPRINT.test(row.fingerprint));
  const active = albumFingerprints(options.localAlbums);
  const referenced = new Set([
    ...active,
    ...albumFingerprints(
      options.remoteAlbums.map(
        (row) => (row.data ?? {}) as Partial<Pick<Album, 'items' | 'layout'>>,
      ),
    ),
  ]);
  const library = useLibrary.getState();
  /** Every place of this device where the photo is (A-B12-01) */
  const local = new Map<string, PhotoRecord[]>();
  const fromCloud = new Set<string>();
  for (const photo of library.photos) {
    if (photo.status !== 'ok' || !photo.fingerprint) continue;
    if (photo.sourceId === CLOUD_SOURCE_ID) fromCloud.add(photo.fingerprint);
    else if (liveSource(photo.sourceId))
      local.set(photo.fingerprint, [...(local.get(photo.fingerprint) ?? []), photo]);
  }
  // Copies made when the photos joined their album: sent even if their folder is out of reach
  const waiting = await waitingCopies(userId);
  /** Any record of the photo on this device, its folder readable or not */
  const recordOf = (fp: string) =>
    local.get(fp)?.[0] ??
    library.photos.find(
      (p) => p.fingerprint === fp && p.status === 'ok' && p.sourceId !== CLOUD_SOURCE_ID,
    );
  const here = new Set([...local.keys(), ...[...waiting.keys()].filter((fp) => recordOf(fp))]);
  const plan = planPhotos({ referenced, active, stored, here, fromCloud });

  if (plan.remove.length > 0 && alive() && options.readRemoteAlbums) {
    // Still used by no album, as the albums stand online right now (D-64)
    const fresh = albumFingerprints(
      (await options.readRemoteAlbums()).map(
        (row) => (row.data ?? {}) as Partial<Pick<Album, 'items' | 'layout'>>,
      ),
    );
    plan.remove = plan.remove.filter((fp) => !fresh.has(fp) && !active.has(fp));
  }
  if (plan.remove.length > 0 && alive()) {
    // A few at a time: a big album erased would make one request too long for the service
    for (let i = 0; i < plan.remove.length && alive(); i += REMOVE_AT_ONCE) {
      const some = plan.remove.slice(i, i + REMOVE_AT_ONCE);
      const { error: removeError } = await storage.remove(
        some.flatMap((fp) => [originalPath(userId, fp), thumbnailPath(userId, fp)]),
      );
      if (removeError) throw removeError;
      const { error: deleteError } = await client
        .from('album_photos')
        .delete()
        .in('fingerprint', some);
      if (deleteError) throw deleteError;
    }
    stored = stored.filter((row) => !plan.remove.includes(row.fingerprint));
  }
  if (plan.forget.length > 0 && alive()) await library.removeCloudPhotos(plan.forget);

  for (const row of plan.fetch) {
    if (!alive()) break;
    const { data: thumb } = await storage.download(thumbnailPath(userId, row.fingerprint));
    // Without its thumbnail, the photo still comes: the original is read when shown in large
    await useLibrary
      .getState()
      .putCloudPhotos([{ record: cloudRecord(row), thumbnail: thumb ?? null }]);
  }

  const db = await getDb();
  // Folders are checked first: photos that cannot be read are not announced as being sent
  const unreadable = new Set<string>();
  for (const id of new Set(
    plan.upload.flatMap((fp) => (local.get(fp) ?? []).map((p) => p.sourceId)),
  )) {
    const source = liveSource(id);
    if (!source?.reachable || (await source.reachable())) continue;
    unreadable.add(id);
    // Not unplugged but access lapsed: its « Réautoriser » button is the way back (A-B-01)
    if (!(await source.hasReadAccess().catch(() => false))) unregisterSource(id);
  }
  const readable = (fp: string) => (local.get(fp) ?? []).filter((p) => !unreadable.has(p.sourceId));
  const upload = plan.upload.filter((fp) => readable(fp).length > 0 || waiting.has(fp));
  let left = upload.length;
  onLeft(left);
  for (const fp of upload) {
    if (!alive() || !dataBelongsTo(userId)) break;
    let photo = recordOf(fp)!;
    const copy = waiting.get(fp);
    let file: File | null = copy ? await readCopy(userId, copy) : null;
    for (const place of file ? [] : readable(fp)) {
      photo = place;
      file = await readPhoto(photo);
      if (file) break;
      // Unplugged since the check above (A-B12-03): told as such, not as a photo gone
      const source = liveSource(photo.sourceId);
      if (source?.reachable && !(await source.reachable())) unreadable.add(photo.sourceId);
    }
    if (file && !sendable(file))
      console.warn('Ambrea: album photo kept on this device only (size or type)', photo.name);
    else if (file) {
      const send = async (path: string, body: Blob, type: string) => {
        const { error: uploadError } = await storage.upload(path, body, {
          contentType: type || 'application/octet-stream',
          upsert: false,
        });
        if (uploadError && !alreadyThere(uploadError))
          throw isFull(uploadError) ? new StorageFullError() : uploadError;
      };
      await send(originalPath(userId, fp), file, file.type);
      const thumb = await db.get('thumbnails', photo.id);
      if (thumb) await send(thumbnailPath(userId, fp), thumb.blob, thumb.blob.type || 'image/jpeg');
      const row: RemotePhoto = {
        fingerprint: fp,
        size: file.size,
        name: (photo.name || fp).slice(0, 255),
        mime: (file.type || 'application/octet-stream').slice(0, 100),
        width: photo.width,
        height: photo.height,
        orientation: photo.orientation >= 1 && photo.orientation <= 8 ? photo.orientation : 1,
        taken_at: photo.takenAt,
        date_estimated: photo.dateEstimated,
      };
      const { error: insertError } = await client
        .from('album_photos')
        .insert({ ...row, user_id: userId });
      if (insertError && insertError.code !== '23505') throw insertError;
      stored = [...stored.filter((r) => r.fingerprint !== fp), row];
      if (copy) await dropCopy(userId, copy);
    }
    onLeft(--left);
  }
  onLeft(0);
  // Online now, or in no album any more: the copy has done its work (D-103)
  const onlineNow = new Set(stored.map((row) => row.fingerprint));
  const used = albumFingerprints((await options.currentAlbums?.()) ?? options.localAlbums);
  for (const [fp, path] of waiting)
    if (alive() && (onlineNow.has(fp) || (!referenced.has(fp) && !used.has(fp))))
      await dropCopy(userId, path);
  const labels = new Map(useLibrary.getState().sources.map((s) => [s.id, s.label]));
  return {
    usedBytes: stored.reduce((sum, row) => sum + row.size, 0),
    notOnline: [...active].filter((fp) => !onlineNow.has(fp)),
    missing: missingPhotos({
      wanted: active,
      online: onlineNow,
      photos: useLibrary.getState().photos,
      unreadable,
      sourceLabel: (id) => labels.get(id) ?? id,
    }),
  };
}
