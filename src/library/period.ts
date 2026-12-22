import { dedupePhotos, isHidden } from './store';
import type { PhotoRecord } from './types';

/** Months « AAAA-MM », both included */
export interface Period {
  from: string;
  to: string;
}

export const monthOf = (takenAt: number) => new Date(takenAt).toISOString().slice(0, 7);

/** Months given the wrong way round still work */
export const inPeriod = (photo: PhotoRecord, { from, to }: Period): boolean => {
  const month = monthOf(photo.takenAt);
  return from <= to ? month >= from && month <= to : month >= to && month <= from;
};

/** The photos as shown in the library (no identical copy, nothing hidden) of a period */
export const photosOfPeriod = (
  photos: PhotoRecord[],
  visibility: Record<string, boolean>,
  period: Period,
): PhotoRecord[] =>
  dedupePhotos(photos).filter(
    (p) => p.status === 'ok' && !isHidden(p, visibility) && inPeriod(p, period),
  );

/** « Coups de cœur » of a period (D-19, D-101): among the photos shown, nothing left out unsaid */
export const favoritesOfPeriod = (
  photos: PhotoRecord[],
  visibility: Record<string, boolean>,
  period: Period,
): PhotoRecord[] => photosOfPeriod(photos, visibility, period).filter((p) => p.favorite);
