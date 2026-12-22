import { TEMPLATES, clampCrop, emptyPage } from '../editor/layout';
import {
  BACK,
  MAX_TEXT,
  type Layout,
  type Page,
  type SlotContent,
  type TemplateId,
} from '../editor/types';
import {
  ALBUM_SCHEMA_VERSION,
  ALBUM_TITLE_MAX,
  isAlbumFormat,
  type Album,
  type AlbumItem,
} from './types';

/**
 * Backup of what only exists in this browser: albums and favourites (EV-08). No photo inside:
 * photos are referenced by fingerprint and stay where they are.
 */
export interface BackupFile {
  app: 'ambrea';
  kind: 'backup';
  /** 2 since J3 (albums may carry pages); version 1 files are still read */
  schemaVersion: 2;
  exportedAt: string;
  albums: Album[];
  favorites: string[];
  /** Since 0.7 (D-23): photos hidden (true) or shown again (false) by hand, by fingerprint */
  visibility?: Record<string, boolean>;
}

export class BackupError extends Error {}

/** Limits that keep a forged or corrupted file from freezing the page */
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const MAX_ALBUMS = 1_000;
const MAX_ITEMS = 10_000;
const FINGERPRINT = /^[0-9a-f]{64}$/;
const ALBUM_ID = /^album:[0-9a-zA-Z-]{1,64}$/;
const PAGE_ID = /^page:[0-9a-zA-Z-]{1,64}$/;
const MAX_PAGES = 500;

export function buildBackup(
  albums: Album[],
  favorites: Iterable<string>,
  now = new Date(),
  visibility: Record<string, boolean> = {},
): BackupFile {
  return {
    app: 'ambrea',
    kind: 'backup',
    schemaVersion: 2,
    exportedAt: now.toISOString(),
    albums,
    favorites: [...favorites].sort(),
    visibility,
  };
}

export function backupFileName(now = new Date(), language = 'fr'): string {
  const day = now.toISOString().slice(0, 10);
  return `ambrea-${language.startsWith('fr') ? 'sauvegarde' : 'backup'}-${day}.json`;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

function parseItem(value: unknown): AlbumItem {
  if (
    !isRecord(value) ||
    typeof value.fingerprint !== 'string' ||
    !FINGERPRINT.test(value.fingerprint)
  )
    throw new BackupError('item');
  return {
    fingerprint: value.fingerprint,
    photoId: typeof value.photoId === 'string' ? value.photoId.slice(0, 2_000) : '',
    addedAt: isTime(value.addedAt) ? value.addedAt : 0,
  };
}

function parseSlot(value: unknown, items: Set<string>): SlotContent | null {
  if (value === null) return null;
  if (!isRecord(value) || typeof value.fingerprint !== 'string') throw new BackupError('slot');
  // A page only shows photos of its own album
  if (!FINGERPRINT.test(value.fingerprint) || !items.has(value.fingerprint)) return null;
  const crop = isRecord(value.crop) ? value.crop : {};
  return {
    fingerprint: value.fingerprint,
    crop: clampCrop({ zoom: Number(crop.zoom), x: Number(crop.x), y: Number(crop.y) }),
  };
}

function parsePage(value: unknown, index: number, items: Set<string>, seen: Set<string>): Page {
  if (
    !isRecord(value) ||
    typeof value.template !== 'string' ||
    !Object.hasOwn(TEMPLATES, value.template)
  )
    throw new BackupError('page');
  const template = value.template as TemplateId;
  if ((index === 0) !== (template === 'cover') || (index === BACK) !== (template === 'back'))
    throw new BackupError('page template');
  const model = TEMPLATES[template];
  const slots = Array.isArray(value.slots) ? value.slots : [];
  const texts = Array.isArray(value.texts) ? value.texts : [];
  return {
    // Page ids are React keys: a missing, invalid or repeated one gets a new id (C-5)
    id:
      typeof value.id === 'string' && PAGE_ID.test(value.id) && !seen.has(value.id)
        ? value.id
        : emptyPage(template).id,
    template,
    slots: model.slots.map((_, i) => parseSlot(slots[i] ?? null, items)),
    texts: model.texts.map((box, i) => {
      const text: unknown = texts[i];
      if (typeof text === 'string') return text.slice(0, MAX_TEXT);
      return box.role === 'title' ? null : '';
    }),
  };
}

function parseLayout(value: unknown, items: Set<string>): Layout | undefined {
  if (value === undefined || value === null) return undefined;
  if (!isRecord(value) || !Array.isArray(value.pages)) throw new BackupError('layout');
  if (value.pages.length === 0 || value.pages.length > MAX_PAGES) throw new BackupError('layout');
  const seen = new Set<string>();
  const pages = value.pages.map((page, i) => {
    const parsed = parsePage(page, i, items, seen);
    seen.add(parsed.id);
    return parsed;
  });
  // Inside pages come by two
  if ((pages.length - 1) % 2 === 1) pages.push(emptyPage('single-caption'));
  // Back cover (EV-125): absent on older albums
  const back =
    value.back === undefined || value.back === null
      ? undefined
      : parsePage(value.back, BACK, items, seen);
  return { pages, ...(back ? { back } : {}) };
}

function parseAlbum(value: unknown): Album {
  if (!isRecord(value)) throw new BackupError('album');
  const { id, title, items } = value;
  if (typeof id !== 'string' || !ALBUM_ID.test(id)) throw new BackupError('album id');
  if (typeof title !== 'string') throw new BackupError('album title');
  const clean = title.replace(/\s+/g, ' ').trim().slice(0, ALBUM_TITLE_MAX);
  if (!clean) throw new BackupError('album title');
  if (!Array.isArray(items) || items.length > MAX_ITEMS) throw new BackupError('album items');
  // A fingerprint appears once per album (same rule as when adding photos)
  const albumItems = items
    .map(parseItem)
    .filter((item, i, all) => all.findIndex((o) => o.fingerprint === item.fingerprint) === i);
  const layout = parseLayout(value.layout, new Set(albumItems.map((i) => i.fingerprint)));
  // Only the known fields are kept: nothing unexpected reaches the database or the screen
  return {
    id,
    schemaVersion: ALBUM_SCHEMA_VERSION,
    title: clean,
    // An album saved before J4 has no format: it is square 30 × 30 cm
    format: isAlbumFormat(value.format) ? value.format : 'square-30',
    createdAt: isTime(value.createdAt) ? value.createdAt : Date.now(),
    updatedAt: isTime(value.updatedAt) ? value.updatedAt : Date.now(),
    items: albumItems,
    ...(layout ? { layout } : {}),
    ...(value.colophon === false ? { colophon: false } : {}),
  };
}

/** Reads a backup file; throws BackupError on anything that is not a valid Ambrea backup. */
export function parseBackup(text: string): BackupFile {
  if (text.length > MAX_BACKUP_BYTES) throw new BackupError('too large');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('not json');
  }
  if (!isRecord(data) || data.app !== 'ambrea' || data.kind !== 'backup')
    throw new BackupError('not an Ambrea backup');
  if (data.schemaVersion !== 1 && data.schemaVersion !== 2)
    throw new BackupError('unknown version');
  if (!Array.isArray(data.albums) || data.albums.length > MAX_ALBUMS)
    throw new BackupError('albums');
  if (!Array.isArray(data.favorites) || data.favorites.length > MAX_ITEMS * 10)
    throw new BackupError('favorites');
  const favorites = data.favorites.filter(
    (f): f is string => typeof f === 'string' && FINGERPRINT.test(f),
  );
  const visibility: Record<string, boolean> = {};
  if (isRecord(data.visibility)) {
    for (const [fingerprint, hidden] of Object.entries(data.visibility).slice(0, MAX_ITEMS * 10)) {
      if (FINGERPRINT.test(fingerprint) && typeof hidden === 'boolean')
        visibility[fingerprint] = hidden;
    }
  }
  return {
    app: 'ambrea',
    kind: 'backup',
    schemaVersion: 2,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt.slice(0, 40) : '',
    albums: data.albums.map(parseAlbum),
    favorites,
    visibility,
  };
}

/** Saves the backup as a file on the computer (no network). */
export function downloadBackup(file: BackupFile, language = 'fr'): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = backupFileName(new Date(file.exportedAt), language);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
