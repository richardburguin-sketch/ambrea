export type PhotoStatus = 'ok' | 'unsupported' | 'error';
export type DateSource = 'exif' | 'filename' | 'file';

/**
 * A photo as known by the library. The original file is only *referenced* (sourceId + path),
 * never copied (CLAUDE.md rule 5).
 */
export interface PhotoRecord {
  /** Stable id: `${sourceId}|${path}` */
  id: string;
  sourceId: string;
  /** Path relative to the source root, with "/" separators */
  path: string;
  name: string;
  size: number;
  lastModified: number;
  /** Content fingerprint, independent of the path (used later to relink imported albums) */
  fingerprint: string | null;
  /**
   * Capture date as a wall-clock time encoded in UTC (EXIF dates carry no time zone).
   * Always format it with `timeZone: 'UTC'`.
   */
  takenAt: number;
  /**
   * True when the capture date is unknown: no EXIF date and no date in the file name, so the
   * file date was used instead. Such photos are grouped under "Date inconnue" (A-01).
   */
  dateEstimated: boolean;
  /** Where takenAt comes from. Missing on records indexed before 0.2.1 (migrated on load). */
  dateSource?: DateSource;
  /** Displayed size, after applying the EXIF orientation */
  width: number;
  height: number;
  orientation: number;
  isPortrait: boolean;
  status: PhotoStatus;
  /**
   * Screen capture, found from the file name, the screen-like size and the missing camera in the
   * metadata (D-23). Hidden by default. Missing on records indexed before 0.7 (name rule only).
   */
  screenshot?: boolean;
  favorite: boolean;
  indexedAt: number;
}

/**
 * 'device-copy': photos chosen one by one (« Choisir des photos »), copied once in the browser's
 * private storage because a phone cannot read them again after a reload (D-21).
 * 'cloud': photos of the albums kept in the account's storage, fetched on a device without them
 * (D-54); never listed among the folders.
 */
export type SourceKind = 'local-folder' | 'file-input' | 'device-copy' | 'cloud';

export interface SourceRecord {
  id: string;
  kind: SourceKind;
  label: string;
  /** Only for 'local-folder': the read-only directory handle, kept to ask for access again */
  handle?: FileSystemDirectoryHandle;
  createdAt: number;
}

export type IndexingStatus = 'running' | 'done';

export interface IndexingStateRecord {
  sourceId: string;
  status: IndexingStatus;
  total: number;
  done: number;
  updatedAt: number;
}

export const photoId = (sourceId: string, path: string): string => `${sourceId}|${path}`;

/**
 * A photo hidden, or shown again, by hand (D-23). Keyed by content fingerprint like the
 * favourites, so it survives a re-indexing. Without a record, screenshots are hidden.
 */
export interface VisibilityRecord {
  fingerprint: string;
  hidden: boolean;
  updatedAt: number;
}
