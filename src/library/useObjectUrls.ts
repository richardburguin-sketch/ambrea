import { useEffect, useState } from 'react';
import { readPhoto } from '../sources/readPhoto';
import { liveSource } from '../sources/registry';
import { cachedThumbnailUrl, loadThumbnailUrl } from './thumbnailCache';
import type { PhotoRecord } from './types';
import { heifToJpeg, isHeif } from '../indexing/heic';

/** A HEIF file (by its content, even renamed) that this browser cannot decode by itself */
async function needsHeifCopy(file: Blob): Promise<boolean> {
  if (!isHeif(new Uint8Array(await file.slice(0, 64).arrayBuffer()))) return false;
  try {
    (await createImageBitmap(file)).close();
    return false; // Safari
  } catch {
    return true;
  }
}

/** Object URL of a photo's cached thumbnail, or null while loading / when there is none. */
export function useThumbnailUrl(id: string | null): string | null {
  const [loaded, setLoaded] = useState<{ id: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!id || cachedThumbnailUrl(id)) return;
    let alive = true;
    void loadThumbnailUrl(id).then((url) => {
      if (alive) setLoaded({ id, url });
    });
    return () => {
      alive = false;
    };
  }, [id]);
  if (!id) return null;
  return cachedThumbnailUrl(id) ?? (loaded?.id === id ? loaded.url : null);
}

/**
 * Object URL of the ORIGINAL file, read from its source (read-only), or null when the source is
 * not reachable in this page. `version` forces a new attempt after access was granted again.
 */
export function useOriginalUrl(photo: PhotoRecord | null, version = 0): string | null {
  const [state, setState] = useState<{ key: string; url: string | null } | null>(null);
  const key = photo ? `${photo.id}#${version}` : '';
  useEffect(() => {
    if (!photo || photo.status !== 'ok') return;
    const source = liveSource(photo.sourceId);
    if (!source) return;
    let alive = true;
    let url: string | null = null;
    void readPhoto(photo, source)
      // HEIC: shown through a JPEG copy in memory where the browser cannot show it (J4.5)
      .then(async (file) => (file && (await needsHeifCopy(file)) ? heifToJpeg(file) : file))
      .catch((error: unknown) => {
        console.error('Ambrea: large view', error);
        return null;
      })
      .then((file) => {
        if (!alive) return;
        url = file ? URL.createObjectURL(file) : null;
        setState({ key, url });
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo, key]);
  return state?.key === key ? state.url : null;
}
