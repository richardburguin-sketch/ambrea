import { fingerprint } from '../indexing/fingerprint';
import type { PhotoRecord } from '../library/types';
import type { PhotoSource } from './PhotoSource';
import { liveSource } from './registry';

/**
 * The original file of a photo, or null when it is not there. Checked by its content (A-B12-04):
 * another USB key plugged in the same place can hold another photo at the same path
 * (« DCIM/IMG_0001.jpg »), which must never be sent, printed or shown instead of this one.
 */
export async function readPhoto(
  photo: PhotoRecord,
  source: PhotoSource | undefined = liveSource(photo.sourceId),
): Promise<File | null> {
  try {
    const file = await source?.getFile(photo.path);
    if (!file) return null;
    if (photo.fingerprint && (await fingerprint(file)) !== photo.fingerprint) return null;
    return file;
  } catch {
    // Unplugged while being read
    return null;
  }
}

/** The same, from any place where the photo is: another folder, or the copy kept online */
export async function readAnyCopy(photo: PhotoRecord, all: PhotoRecord[]): Promise<File | null> {
  const others = all.filter(
    (p) => p.id !== photo.id && p.fingerprint !== null && p.fingerprint === photo.fingerprint,
  );
  for (const copy of [photo, ...others]) {
    const file = await readPhoto(copy);
    if (file) return file;
  }
  return null;
}
