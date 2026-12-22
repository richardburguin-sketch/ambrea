import { fingerprint } from '../indexing/fingerprint';
import type { PhotoRecord } from '../library/types';
import { copyStore } from '../sources/copyStore';
import { readPhoto } from '../sources/readPhoto';

/**
 * Copies waiting to be sent (D-103, A-B19-01). A phone takes back the access to a folder when the
 * page is reloaded: the photos of an album could then never leave. So a photo of a folder put in
 * an album is copied in the browser's private storage, until it is online; the copy is then
 * deleted. Originals are only read (CLAUDE.md rule 1).
 *
 * One set of copies per account: what waits for one is never seen or sent by another (A-B-04).
 */
const outboxId = (userId: string) => `outbox:${userId}`;
/** Beyond this, photos wait in their folder only: Ambrea never fills the device (D-103) */
export const MAX_WAITING_BYTES = 500 * 1024 * 1024;
const FINGERPRINT = /^[0-9a-f]{16,128}$/;

/** « <fingerprint>/<name> »: found again by its content, sent under its own name */
function pathOf(photo: PhotoRecord): string {
  // One plain entry name: no separator, control character, « . » or « .. »
  // eslint-disable-next-line no-control-regex
  const name = photo.name.replace(/[/\\\u0000-\u001f]/g, '_').replace(/^\.+$/, '');
  return `${photo.fingerprint}/${name || 'photo'}`;
}

/** The copies of an account that wait: fingerprint → path */
export async function waitingCopies(userId: string): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  try {
    for await (const { path } of copyStore().list(outboxId(userId))) {
      const fp = path.split('/', 1)[0]!;
      if (FINGERPRINT.test(fp)) found.set(fp, path);
    }
  } catch (error) {
    // The private storage cannot be read: nothing waits there, the folders are still used
    console.warn('Ambrea: copies waiting to be sent', error);
  }
  return found;
}

/** A waiting copy, checked by its content: one cut halfway is deleted, never sent */
export async function readCopy(userId: string, path: string): Promise<File | null> {
  const file = await copyStore()
    .get(outboxId(userId), path)
    .catch(() => null);
  if (!file) return null;
  if ((await fingerprint(file)) === path.split('/', 1)[0]) return file;
  await dropCopy(userId, path);
  return null;
}

export async function dropCopy(userId: string, path: string): Promise<void> {
  await copyStore()
    .remove(outboxId(userId), path)
    .catch((error: unknown) => console.warn('Ambrea: copy not deleted', error));
}

/**
 * Copies the photos that can be read now and may no longer be later. `alive` stops it after a
 * sign-out; a full storage stops it too: the photos are then sent from their folder, as before.
 */
export async function keepCopies(
  userId: string,
  photos: PhotoRecord[],
  alive: () => boolean,
): Promise<void> {
  const known = new Set<string>();
  let bytes = 0;
  for await (const { path, file } of copyStore().list(outboxId(userId))) {
    known.add(path.split('/', 1)[0]!);
    bytes += file.size;
  }
  for (const photo of photos) {
    if (!alive()) return;
    if (!photo.fingerprint || !FINGERPRINT.test(photo.fingerprint) || known.has(photo.fingerprint))
      continue;
    const file = await readPhoto(photo);
    if (!file) continue;
    if (bytes + file.size > MAX_WAITING_BYTES) return;
    const path = pathOf(photo);
    try {
      await copyStore().put(outboxId(userId), path, file);
      known.add(photo.fingerprint);
      bytes += file.size;
    } catch (error) {
      console.warn('Ambrea: no room to keep a copy until it is sent', error);
      await dropCopy(userId, path);
      return;
    }
  }
}
