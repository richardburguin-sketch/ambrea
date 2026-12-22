import type { Layout } from '../editor/types';

/**
 * An album references photos, it never copies them (CLAUDE.md rule 5). A photo is identified by
 * its content fingerprint, so the album survives a re-indexing, a folder picked again or a
 * folder moved elsewhere on the disk (EV-08). `photoId` is only a hint for the last known copy.
 */
export interface AlbumItem {
  fingerprint: string;
  photoId: string;
  addedAt: number;
}

/**
 * Print format: square 30 × 30 cm at first, changed at any time on the album page (EV-50, D-30).
 */
export type AlbumFormat = 'square-30' | 'landscape-28' | 'square-20';

export const ALBUM_FORMATS: readonly AlbumFormat[] = ['square-30', 'landscape-28', 'square-20'];

/** Trim size of each format, in millimetres */
export const FORMAT_MM: Record<AlbumFormat, { w: number; h: number }> = {
  'square-30': { w: 300, h: 300 },
  'landscape-28': { w: 280, h: 210 },
  'square-20': { w: 200, h: 200 },
};

export const isAlbumFormat = (value: unknown): value is AlbumFormat =>
  typeof value === 'string' && (ALBUM_FORMATS as readonly string[]).includes(value);

/** Albums saved before J4 have no (or an unknown) format: they are square 30 × 30 cm. */
export const withFormat = (album: Album): Album =>
  isAlbumFormat(album.format) ? album : { ...album, format: 'square-30' };

/** 2 since J3: optional page layout. A version 1 album is a version 2 album without pages. */
export const ALBUM_SCHEMA_VERSION = 2;

export interface Album {
  id: string;
  /** Bumped on any change of this shape; migrations live in albums/migrations.ts */
  schemaVersion: number;
  title: string;
  format: AlbumFormat;
  createdAt: number;
  updatedAt: number;
  items: AlbumItem[];
  /** Pages of the album, once laid out in the editor (J3) */
  layout?: Layout;
  /** « Made with Ambrea » on the last printed page; on unless set to false (D-09, J4) */
  colophon?: boolean;
}

/** A favourite follows the photo content, not its path (EV-08). */
export interface FavoriteRecord {
  fingerprint: string;
  createdAt: number;
}

/** Longest name kept in storage and backups (names saved before 0.7.10 may reach it) */
export const ALBUM_TITLE_MAX = 80;
/**
 * Longest name typed in the dialogs: the cover title stops at 60 characters (D-35), so a name
 * shown on the cover is never cut (A-v079-02, D-45 provisional)
 */
export const ALBUM_NAME_INPUT_MAX = 60;
