import templateData from './templates.json';
import {
  BACK,
  MAX_TEXT,
  MAX_ZOOM,
  type Box,
  type Crop,
  type Layout,
  type Page,
  type PageSize,
  type SlotContent,
  type Template,
  type TemplateId,
} from './types';

export const TEMPLATES = templateData as Record<TemplateId, Template>;

import { SQUARE_30 } from './types';

/** Side of the printed page in millimetres for the default square 30 × 30 cm format (D-09). */
export const PAGE_MM = SQUARE_30.w;
/** Below this resolution a photo may look blurry once printed (TF-J3-14). */
export const MIN_PRINT_DPI = 150;

export const CENTERED: Crop = { zoom: 1, x: 0.5, y: 0.5 };
/**
 * Where a photo is placed at first (EV-39, D-50 provisional): centred across, and a third of the
 * way down when it is taller than its box, where faces usually are (a portrait in a landscape box
 * no longer loses the top of the heads).
 */
export const PLACED: Crop = { zoom: 1, x: 0.5, y: 1 / 3 };

let counter = 0;
export function newPageId(): string {
  counter += 1;
  return `page:${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function emptyPage(template: TemplateId): Page {
  const t = TEMPLATES[template];
  return {
    id: newPageId(),
    template,
    slots: t.slots.map(() => null),
    texts: t.texts.map((box) => (box.role === 'title' ? null : '')),
  };
}

// ---------- Back cover (EV-125, D-102) ----------

const EMPTY_BACK: Page = { ...emptyPage('back'), id: 'page:back' };

/** The back cover, empty until something is put on it */
export const backOf = (layout: Layout): Page => layout.back ?? EMPTY_BACK;

/** True when the back cover shows something: a photo or a text */
export const backUsed = (layout: Layout): boolean =>
  backOf(layout).slots.some(Boolean) || hasCaption(backOf(layout));

/** A page by its index, the back cover included (`BACK`) */
export const pageAt = (layout: Layout, index: number): Page | undefined =>
  index === BACK ? backOf(layout) : layout.pages[index];

/** Title on the spine: the one of the cover */
export const spineTitle = (layout: Layout, albumTitle: string): string =>
  (layout.pages[0]?.texts[0] ?? albumTitle).trim();

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// ---------- Captions (D-33) and long texts (D-35) ----------

/** True when the page has a written caption: the photos then leave room for it */
export function hasCaption(page: Page): boolean {
  return TEMPLATES[page.template].texts.some(
    (box, i) => box.role === 'caption' && Boolean(page.texts[i]?.trim()),
  );
}

/** Height kept by the photos of a captioned page, from the top margin (6 %) */
const CAPTIONED_SCALE = 0.875;

/** Box of a slot; on a captioned page it is shortened to leave the bottom to the caption */
export function slotBox(template: TemplateId, slot: number, captioned = false): Box | undefined {
  const box = TEMPLATES[template].slots[slot];
  if (!box || !captioned || template === 'cover' || template === 'back') return box;
  return { ...box, y: 6 + (box.y - 6) * CAPTIONED_SCALE, h: box.h * CAPTIONED_SCALE };
}

/**
 * Sizes of the texts, in % of the page width: the full size up to `full` characters, then smaller
 * down to a readable minimum at `max` characters, where typing stops.
 */
export const TEXT_FIT = {
  title: { full: 30, max: 60, size: 6.5, min: 4.2 },
  caption: { full: 60, max: 120, size: 3.6, min: 2.8 },
} as const;

export function textSize(role: keyof typeof TEXT_FIT, text: string): number {
  const fit = TEXT_FIT[role];
  const over = clamp((text.length - fit.full) / (fit.max - fit.full), 0, 1);
  return fit.size - over * (fit.size - fit.min);
}

export function clampCrop(crop: Crop): Crop {
  return {
    zoom: clamp(Number.isFinite(crop.zoom) ? crop.zoom : 1, 1, MAX_ZOOM),
    x: clamp(Number.isFinite(crop.x) ? crop.x : 0.5, 0, 1),
    y: clamp(Number.isFinite(crop.y) ? crop.y : 0.5, 0, 1),
  };
}

// ---------- Spreads ----------

/** Spread 0 is the cover alone; spread k shows pages 2k-1 and 2k. */
export function spreadCount(layout: Layout): number {
  return 1 + Math.ceil((layout.pages.length - 1) / 2);
}

export function spreadPages(layout: Layout, spread: number): number[] {
  if (spread <= 0) return [0];
  return [2 * spread - 1, 2 * spread].filter((i) => i < layout.pages.length);
}

export function spreadOfPage(pageIndex: number): number {
  // The back cover is seen with the cover, as the book lies open face down
  return pageIndex <= 0 ? 0 : Math.ceil(pageIndex / 2);
}

/** Adds two empty pages right after the given spread; returns the new layout. */
export function addSpread(layout: Layout, afterSpread: number): Layout {
  const insertAt = afterSpread <= 0 ? 1 : Math.min(layout.pages.length, 2 * afterSpread + 1);
  const pages = [...layout.pages];
  pages.splice(insertAt, 0, emptyPage('single-caption'), emptyPage('single-caption'));
  return { ...layout, pages };
}

/** Removes the two pages of an inside spread. The cover cannot be removed. */
export function removeSpread(layout: Layout, spread: number): Layout {
  if (spread <= 0) return layout;
  const [first] = spreadPages(layout, spread);
  if (first === undefined) return layout;
  const pages = [...layout.pages];
  pages.splice(first, 2);
  return { ...layout, pages };
}

/** Moves an inside spread to another position (both ≥ 1); the cover always stays first. */
export function moveSpread(layout: Layout, from: number, to: number): Layout {
  const count = spreadCount(layout);
  if (from <= 0 || to <= 0 || from >= count || to >= count || from === to) return layout;
  const inside: Page[][] = [];
  for (let s = 1; s < count; s += 1)
    inside.push(spreadPages(layout, s).map((i) => layout.pages[i]!));
  const [moved] = inside.splice(from - 1, 1);
  inside.splice(to - 1, 0, moved!);
  return { ...layout, pages: [layout.pages[0]!, ...inside.flat()] };
}

// ---------- Page edits ----------

function updatePage(layout: Layout, pageIndex: number, change: (page: Page) => Page): Layout {
  if (pageIndex === BACK) return { ...layout, back: change(backOf(layout)) };
  const page = layout.pages[pageIndex];
  if (!page) return layout;
  const pages = [...layout.pages];
  pages[pageIndex] = change(page);
  return { ...layout, pages };
}

/**
 * Changes the template of a page. Photos and texts are kept in order; photos that no longer fit
 * are not lost: they stay in the album and become "not placed" again (TF-J3-06).
 */
export function changeTemplate(layout: Layout, pageIndex: number, template: TemplateId): Layout {
  return updatePage(layout, pageIndex, (page) => {
    const t = TEMPLATES[template];
    const placed = page.slots.filter((s): s is SlotContent => s !== null);
    const oldTexts = page.texts.filter((text) => text !== null && text !== '');
    return {
      ...page,
      template,
      // Photos keep their crop: it still fills the new box, whatever its shape
      slots: t.slots.map((_, i) => placed[i] ?? null),
      texts: t.texts.map((box, i) =>
        box.role === 'title' ? (page.texts[i] ?? null) : (oldTexts[i] ?? ''),
      ),
    };
  });
}

/** True when a template change would drop a written caption (shown in the chooser, C-6) */
export function captionLost(page: Page, template: TemplateId): boolean {
  const written = page.texts.filter((text) => text !== null && text.trim() !== '').length;
  const room = TEMPLATES[template].texts.filter((box) => box.role === 'caption').length;
  return written > room;
}

export function placePhoto(
  layout: Layout,
  pageIndex: number,
  slot: number,
  fingerprint: string,
): Layout {
  return updatePage(layout, pageIndex, (page) => {
    if (slot < 0 || slot >= page.slots.length) return page;
    const slots = [...page.slots];
    slots[slot] = { fingerprint, crop: PLACED };
    return { ...page, slots };
  });
}

export function clearSlot(layout: Layout, pageIndex: number, slot: number): Layout {
  return updatePage(layout, pageIndex, (page) => {
    const slots = [...page.slots];
    if (slot < 0 || slot >= slots.length) return page;
    slots[slot] = null;
    return { ...page, slots };
  });
}

export function setCrop(layout: Layout, pageIndex: number, slot: number, crop: Crop): Layout {
  return updatePage(layout, pageIndex, (page) => {
    const content = page.slots[slot];
    if (!content) return page;
    const slots = [...page.slots];
    slots[slot] = { ...content, crop: clampCrop(crop) };
    return { ...page, slots };
  });
}

export function setText(
  layout: Layout,
  pageIndex: number,
  box: number,
  text: string | null,
): Layout {
  return updatePage(layout, pageIndex, (page) => {
    const boxes = TEMPLATES[page.template].texts;
    if (box < 0 || box >= boxes.length) return page;
    // Pages saved before D-33 have no entry yet for the caption
    const texts = boxes.map((b, i) => page.texts[i] ?? (b.role === 'title' ? null : ''));
    texts[box] = text === null ? null : text.slice(0, MAX_TEXT);
    return { ...page, texts };
  });
}

/** Empties every slot showing this photo (photo removed from the album, TF-J3-15). */
export function removeFingerprint(layout: Layout, fingerprint: string): Layout {
  const without = (page: Page) =>
    page.slots.some((s) => s?.fingerprint === fingerprint)
      ? { ...page, slots: page.slots.map((s) => (s?.fingerprint === fingerprint ? null : s)) }
      : page;
  return {
    ...layout,
    pages: layout.pages.map(without),
    ...(layout.back ? { back: without(layout.back) } : {}),
  };
}

/**
 * Photos on the cover or on a page. The back cover does not count (EV-125): it repeats a photo of
 * the book, and a photo seen only there would be missing inside.
 */
export function placedFingerprints(layout: Layout): Set<string> {
  const placed = new Set<string>();
  for (const page of layout.pages) for (const s of page.slots) if (s) placed.add(s.fingerprint);
  return placed;
}

/** Album photos that are on no page yet, in album order. */
export function unplaced(layout: Layout, fingerprints: string[]): string[] {
  const placed = placedFingerprints(layout);
  return fingerprints.filter((f) => !placed.has(f));
}

// ---------- Automatic fill (decision D-14) ----------

export interface FillPhoto {
  fingerprint: string;
  takenAt: number;
  /** « Coup de cœur » (D-19): a full page, and the cover */
  favorite?: boolean;
}

/**
 * Album photos for the automatic fill, with their date. A photo missing from the library
 * (folder removed) goes last, so it never ends up on the cover (review of PR #9, C-2).
 */
export function fillPhotos(
  fingerprints: string[],
  lookup: (fingerprint: string) => { takenAt: number; favorite?: boolean } | undefined,
): FillPhoto[] {
  return fingerprints.map((fingerprint) => {
    const photo = lookup(fingerprint);
    return {
      fingerprint,
      takenAt: photo?.takenAt ?? Number.MAX_SAFE_INTEGER,
      ...(photo?.favorite ? { favorite: true } : {}),
    };
  });
}

/** Order of the inside templates used by the automatic fill, so the book has some rhythm. */
const RHYTHM: TemplateId[] = [
  'grid-4',
  'large-small',
  'two-side',
  'single-caption',
  'grid-4',
  'two-side',
  'single-full',
];

const capacity = (template: TemplateId) => TEMPLATES[template].slots.length;

/** How a page is split in two when the book needs one more page to stay even */
const SPLIT: Partial<Record<TemplateId, [TemplateId, TemplateId]>> = {
  'grid-4': ['two-side', 'two-side'],
  'two-side': ['single-full', 'single-full'],
  'large-small': ['single-full', 'single-full'],
};

/**
 * Lays every photo out once, in chronological order: a photo on the cover, then pages that
 * follow a rhythm of templates. The number of inside pages is always even, at least two.
 * Favourites (« coups de cœur », D-19) get a full page, and the first one goes on the cover.
 */
export function autoFill(photos: FillPhoto[]): Layout {
  const ordered = chronological(photos);
  const cover = emptyPage('cover');
  const favoriteAt = ordered.findIndex((p) => p.favorite);
  const [first] = ordered.splice(Math.max(0, favoriteAt), 1);
  if (first) cover.slots[0] = { fingerprint: first.fingerprint, crop: PLACED };
  return { pages: [cover, ...insidePages(ordered)] };
}

/**
 * A photo on the back cover with the automatic layout (EV-131): a favourite that is not the one of
 * the cover, else the last photo of the story. A back cover made by hand is never
 * changed, unless its photo, without a text, is the one the cover has just taken.
 */
export function withBack(layout: Layout, photos: FillPhoto[], current?: Page): Layout {
  const front = layout.pages[0]?.slots[0]?.fingerprint;
  const twice = !!front && current?.slots[0]?.fingerprint === front && !hasCaption(current);
  if (current && !twice) return { ...layout, back: current };
  const others = chronological(photos).filter((p) => p.fingerprint !== front);
  const photo = others.find((p) => p.favorite) ?? others[others.length - 1];
  return photo ? placePhoto(layout, BACK, 0, photo.fingerprint) : layout;
}

const chronological = (photos: FillPhoto[]) =>
  [...photos].sort((a, b) => a.takenAt - b.takenAt || a.fingerprint.localeCompare(b.fingerprint));

/**
 * New pages at the end of the book for photos added to the album after the layout was made
 * (D-34). A book with no photo yet is left alone: it is being filled by hand.
 */
export function appendPages(layout: Layout, photos: FillPhoto[]): Layout {
  const placed = placedFingerprints(layout);
  const outside = photos.filter((p) => !placed.has(p.fingerprint));
  if (placed.size === 0 || outside.length === 0) return layout;
  return { ...layout, pages: [...layout.pages, ...insidePages(chronological(outside))] };
}

/** Inside pages for photos in order: an even number, at least two. Empties `ordered`. */
function insidePages(ordered: FillPhoto[]): Page[] {
  const inside: Page[] = [];
  let step = 0;
  while (ordered.length > 0) {
    if (ordered[0]!.favorite) {
      const page = emptyPage('single-full');
      page.slots = [{ fingerprint: ordered.shift()!.fingerprint, crop: PLACED }];
      inside.push(page);
      continue;
    }
    // Photos before the next favourite: a favourite is never shrunk into a grid
    const next = ordered.findIndex((p) => p.favorite);
    const room = next < 0 ? ordered.length : next;
    let template = RHYTHM[step % RHYTHM.length]!;
    step += 1;
    if (capacity(template) > room) {
      template = room >= 2 ? 'two-side' : 'single-caption';
    }
    const page = emptyPage(template);
    page.slots = page.slots.map(() => {
      const photo = ordered.shift();
      return photo ? { fingerprint: photo.fingerprint, crop: PLACED } : null;
    });
    inside.push(page);
  }

  if (inside.length % 2 === 1) {
    // Split the last page that holds two photos or more, otherwise add an empty page
    let index = -1;
    inside.forEach((p, i) => {
      if (SPLIT[p.template] !== undefined) index = i;
    });
    const page = inside[index];
    if (page && index >= 0) {
      const [a, b] = SPLIT[page.template]!;
      const placed = page.slots.filter((s): s is SlotContent => s !== null);
      const half = Math.ceil(placed.length / 2);
      const left = emptyPage(a);
      const right = emptyPage(b);
      left.slots = left.slots.map((_, i) => placed[i] ?? null);
      right.slots = right.slots.map((_, i) => placed[half + i] ?? null);
      // Keep every photo: a split page never holds more than the two new ones can take
      if (
        left.slots.filter(Boolean).length + right.slots.filter(Boolean).length ===
        placed.length
      ) {
        inside.splice(index, 1, left, right);
      } else {
        inside.push(emptyPage('single-caption'));
      }
    } else {
      inside.push(emptyPage('single-caption'));
    }
  }
  while (inside.length < 2) inside.push(emptyPage('single-caption'));
  return inside;
}

// ---------- Rendering helpers ----------

/** Size of a slot in millimetres on the printed page */
export function slotMm(
  template: TemplateId,
  slot: number,
  size: PageSize = SQUARE_30,
  captioned = false,
): { w: number; h: number } {
  const box = slotBox(template, slot, captioned);
  return box ? { w: (box.w / 100) * size.w, h: (box.h / 100) * size.h } : { w: 0, h: 0 };
}

/**
 * Where to draw a photo inside its slot so that it always covers it (never leaves a gap), in %
 * of the slot. Works for the screen and, later, for the PDF export (same millimetre engine).
 */
export function cropStyle(
  photo: { width: number; height: number },
  slot: { w: number; h: number },
  crop: Crop,
): { width: number; height: number; left: number; top: number } {
  const c = clampCrop(crop);
  const imageRatio = photo.width > 0 && photo.height > 0 ? photo.width / photo.height : 1;
  const slotRatio = slot.w > 0 && slot.h > 0 ? slot.w / slot.h : 1;
  const width = (imageRatio > slotRatio ? (imageRatio / slotRatio) * 100 : 100) * c.zoom;
  const height = (imageRatio > slotRatio ? 100 : (slotRatio / imageRatio) * 100) * c.zoom;
  return { width, height, left: -(width - 100) * c.x, top: -(height - 100) * c.y };
}

/** Print resolution of a photo in its slot, in dots per inch, once cropped and zoomed. */
export function effectiveDpi(
  photo: { width: number; height: number },
  slot: { w: number; h: number },
  crop: Crop,
): number {
  if (photo.width <= 0 || photo.height <= 0 || slot.w <= 0 || slot.h <= 0) return Infinity;
  const { width } = cropStyle(photo, slot, crop);
  const printedWidthInches = ((width / 100) * slot.w) / 25.4;
  return photo.width / printedWidthInches;
}

export function lowQuality(
  photo: { width: number; height: number },
  template: TemplateId,
  slot: number,
  crop: Crop,
  size: PageSize = SQUARE_30,
  captioned = false,
): boolean {
  return effectiveDpi(photo, slotMm(template, slot, size, captioned), crop) < MIN_PRINT_DPI;
}
