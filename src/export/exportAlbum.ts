import { FORMAT_MM, withFormat, type Album } from '../albums/types';
import { TEMPLATES, backOf, backUsed, hasCaption, lowQuality, spineTitle } from '../editor/layout';
import { BACK, type Page, type PageSize } from '../editor/types';
import { decodeToBitmap } from '../indexing/heic';
import { loadThumbnailUrl } from '../library/thumbnailCache';
import { useLibrary } from '../library/store';
import type { PhotoRecord } from '../library/types';
import { readAnyCopy } from '../sources/readPhoto';
import { color } from '../ui/brand/tokens';
import { coverPanels, coverSheet, drawSpine, type CoverSheet } from './coverSheet';
import { PdfBuilder } from './pdf';
import { printSpec, sideBleed, type PrintProfileId } from './profiles';
import { canvasJpeg, drawPage, loadFonts, type Picture } from './render';
import { buildZip } from './zip';

export type ExportKind = 'print' | 'jpg' | 'share';

/** Resolution and JPEG quality of each kind of export */
const QUALITY: Record<ExportKind, { dpi: number; jpeg: number }> = {
  print: { dpi: 300, jpeg: 0.92 },
  jpg: { dpi: 300, jpeg: 0.92 },
  share: { dpi: 110, jpeg: 0.75 },
};

export type WarningKind = 'missing' | 'lowQuality' | 'emptySlots' | 'duplicates' | 'emptyPages';

/** One place to check, for the first step of the export (D-97) */
export interface WarningItem {
  kind: WarningKind;
  page: number;
  /** The slot concerned; none for a blank page */
  slot?: number;
  fingerprint?: string;
  /** Duplicates: the page where the photo was already */
  other?: number;
  /** Empty slots of the page, told together */
  count: number;
}

export interface ExportWarnings {
  /** Every place concerned, in the order of the book */
  items: WarningItem[];
  /** Photos not on this device nor online: their slot would stay white (D-104) */
  missing: number;
  /** Slots whose photo may look blurry once printed (below 150 dpi) */
  lowQuality: number;
  /** Slots left empty */
  emptySlots: number;
  /** Photos placed more than once in the book (EV-55, D-40): the extra places */
  duplicates: number;
  /** Inside pages with neither photo nor text: a blank page in the printed book (EV-55) */
  emptyPages: number;
  /** First page (index) concerned by a warning, to go and look at it */
  firstPage: number | null;
  /** First page of each kind of warning: one « Voir la page » per warning (EV-37) */
  pages: Record<WarningKind, number | null>;
}

/** What the export screen tells before exporting (TF-J4-05) */
export function exportWarnings(
  album: Album,
  byFingerprint: Map<string, PhotoRecord>,
): ExportWarnings {
  const size = FORMAT_MM[withFormat(album).format];
  const result: ExportWarnings = {
    items: [],
    missing: 0,
    lowQuality: 0,
    emptySlots: 0,
    duplicates: 0,
    emptyPages: 0,
    firstPage: null,
    pages: {
      missing: null,
      lowQuality: null,
      emptySlots: null,
      duplicates: null,
      emptyPages: null,
    },
  };
  const flag = (kind: WarningKind, index: number, more: Partial<WarningItem> = {}) => {
    const same =
      kind === 'emptySlots' && result.items.find((i) => i.kind === kind && i.page === index);
    if (same) same.count++;
    else result.items.push({ kind, page: index, count: 1, ...more });
    result[kind]++;
    result.pages[kind] ??= index;
    result.firstPage = result.firstPage === null ? index : Math.min(result.firstPage, index);
  };
  const seen = new Map<string, number>();
  album.layout?.pages.forEach((page, index) => {
    const slots = TEMPLATES[page.template].slots;
    // A page with neither photo nor text (the cover always has its title)
    const blank =
      index > 0 &&
      slots.every((_, slot) => !page.slots[slot]) &&
      page.texts.every((text) => !text?.trim());
    if (blank) {
      flag('emptyPages', index);
      return; // its empty boxes are the same warning
    }
    slots.forEach((_, slot) => {
      const content = page.slots[slot];
      if (!content) {
        flag('emptySlots', index, { slot });
        return;
      }
      const { fingerprint } = content;
      if (!byFingerprint.has(fingerprint)) flag('missing', index, { slot, fingerprint });
      const other = seen.get(fingerprint);
      if (other !== undefined) flag('duplicates', index, { slot, fingerprint, other });
      else seen.set(fingerprint, index);
      const photo = byFingerprint.get(content.fingerprint);
      const captioned = hasCaption(page);
      if (photo && lowQuality(photo, page.template, slot, content.crop, size, captioned))
        flag('lowQuality', index, { slot, fingerprint });
    });
  });
  // The back cover may repeat a photo of the book and may stay empty: only a blurry photo is told
  const back = album.layout?.back;
  const content = back?.slots[0];
  const photo = content && byFingerprint.get(content.fingerprint);
  if (content && !photo) {
    const { fingerprint } = content;
    result.items.push({ kind: 'missing', page: BACK, slot: 0, fingerprint, count: 1 });
    result.missing++;
    result.pages.missing ??= BACK;
    result.firstPage ??= BACK;
  }
  if (photo && lowQuality(photo, 'back', 0, content.crop, size)) {
    const { fingerprint } = content;
    result.items.push({ kind: 'lowQuality', page: BACK, slot: 0, fingerprint, count: 1 });
    result.lowQuality++;
    result.pages.lowQuality ??= BACK;
    result.firstPage ??= BACK;
  }
  return result;
}

export interface ExportRequest {
  album: Album;
  byFingerprint: Map<string, PhotoRecord>;
  kind: ExportKind;
  profile: PrintProfileId;
  /** « Made with Ambrea », or null when the album has it turned off */
  colophon: string | null;
  /** « Made with Ambrea » on the PDF to share, whatever the album setting (EV-52, D-32) */
  shareColophon?: string;
  /** Name of each JPEG inside the archive (`kind: 'jpg'`), from the page number */
  jpegName?(pageNumber: number, total: number): string;
  producer: string;
  signal?: AbortSignal;
  onProgress?(done: number, total: number): void;
}

export interface ExportResult {
  blob: Blob;
  pages: number;
  /** Photos drawn from their small preview because the original file was not reachable */
  reduced: number;
  /** Photos found neither as a file nor as a preview: their slot stayed white */
  missing: number;
  /** Bigger than what the printer accepts */
  tooLarge: boolean;
}

export class ExportUnavailable extends Error {}

interface PlannedPage {
  page: Page;
  trim: PageSize;
  bleed: { top: number; bottom: number; left: number; right: number };
  colophon: boolean;
}

const NO_BLEED = { top: 0, bottom: 0, left: 0, right: 0 };

function plan(album: Album, kind: ExportKind, profile: PrintProfileId): PlannedPage[] {
  // A back cover with something on it ends the book, « Made with Ambrea » on it and only there
  // (EV-125); in a printed book it goes with the cover
  const back = album.layout && backUsed(album.layout) ? backOf(album.layout) : null;
  const pages = [...(album.layout?.pages ?? []), ...(back && kind !== 'print' ? [back] : [])];
  if (kind !== 'print') {
    const trim = FORMAT_MM[album.format];
    return pages.map((page, i) => ({
      page,
      trim,
      bleed: NO_BLEED,
      colophon: i === pages.length - 1,
    }));
  }
  const spec = printSpec(profile, album.format);
  if (!spec) throw new ExportUnavailable(profile);
  // The printer's cover is a separate file: the PDF holds the inside pages (an even number)
  const inside = pages.slice(1);
  return inside.map((page, i) => {
    const { left, right } = sideBleed(spec.bleed, i + 1);
    return {
      page,
      trim: spec.trim,
      bleed: { top: spec.bleed.top, bottom: spec.bleed.bottom, left, right },
      // On the back cover instead, but only when it is printed for sure: in one piece with the front
      colophon: i === inside.length - 1 && !(back && printCoverSheet(album, profile)),
    };
  });
}

/** Reads a photo for printing: the original file (read only), or its preview as a fallback. */
async function loadPicture(
  photo: PhotoRecord,
): Promise<(Picture & { reduced: boolean; close(): void }) | null> {
  const file = await readAnyCopy(photo, useLibrary.getState().photos);
  if (file) {
    try {
      // HEIC included (J4.5): full definition, decoded by libheif where the browser cannot
      const bitmap = await decodeToBitmap(file, { imageOrientation: 'from-image' });
      return {
        image: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        reduced: false,
        close: () => bitmap.close(),
      };
    } catch {
      // Not decodable by the browser: try the preview below
    }
  }
  const url = await loadThumbnailUrl(photo.id);
  if (!url) return null;
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    return null;
  }
  return {
    image: img,
    width: img.naturalWidth,
    height: img.naturalHeight,
    reduced: true,
    close: () => undefined,
  };
}

interface Counter {
  reduced: Set<string>;
  missing: Set<string>;
}

async function renderPlanned(
  planned: PlannedPage,
  request: ExportRequest,
  canvas: HTMLCanvasElement,
  counter: Counter,
): Promise<Uint8Array> {
  await drawPlanned(planned, request, canvas, counter);
  return canvasJpeg(canvas, QUALITY[request.kind].jpeg, QUALITY[request.kind].dpi);
}

async function drawPlanned(
  planned: PlannedPage,
  request: ExportRequest,
  canvas: HTMLCanvasElement,
  counter: Counter,
): Promise<void> {
  const pictures = new Map<string, Picture & { close(): void }>();
  for (const content of planned.page.slots) {
    if (!content || pictures.has(content.fingerprint)) continue;
    const photo = request.byFingerprint.get(content.fingerprint);
    const picture = photo ? await loadPicture(photo) : null;
    if (!picture) {
      counter.missing.add(content.fingerprint);
      continue;
    }
    if (picture.reduced) counter.reduced.add(content.fingerprint);
    pictures.set(content.fingerprint, picture);
  }
  try {
    drawPage(canvas, {
      page: planned.page,
      trim: planned.trim,
      bleed: planned.bleed,
      dpi: QUALITY[request.kind].dpi,
      albumTitle: request.album.title,
      // EV-52 (D-32): always on the PDF to share, visible; optional and discreet in the book
      colophon: planned.colophon
        ? request.kind === 'share'
          ? (request.shareColophon ?? request.colophon)
          : request.colophon
        : null,
      colophonStyle: request.kind === 'share' ? 'visible' : 'discreet',
      picture: (fingerprint) => pictures.get(fingerprint) ?? null,
    });
  } finally {
    for (const picture of pictures.values()) picture.close();
  }
}

const throwIfAborted = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
};

/**
 * Exports an album, entirely in the browser (CLAUDE.md rule 3). Original files are only read
 * (rule 1). The canvas is reused page after page so memory stays low on a big album.
 */
export async function exportAlbum(request: ExportRequest): Promise<ExportResult> {
  const album = withFormat(request.album);
  const { kind, profile, signal } = request;
  const planned = plan(album, kind, profile);
  await loadFonts();
  const canvas = document.createElement('canvas');
  const counter: Counter = { reduced: new Set(), missing: new Set() };
  const req = { ...request, album };
  // Pages go into the PDF (or a Blob for the archive) as soon as they are drawn: no list of
  // every page in memory on a big album (review of PR #12, finding 2)
  const pdf =
    kind === 'jpg'
      ? null
      : await PdfBuilder.create({ title: album.title, producer: request.producer });
  const images: { name: string; data: Blob }[] = [];
  for (let i = 0; i < planned.length; i++) {
    throwIfAborted(signal);
    const p = planned[i]!;
    const jpeg = await renderPlanned(p, req, canvas, counter);
    if (pdf) {
      await pdf.addPage({
        jpeg,
        widthMm: p.trim.w + p.bleed.left + p.bleed.right,
        heightMm: p.trim.h + p.bleed.top + p.bleed.bottom,
        ...(kind === 'print'
          ? { trim: { x: p.bleed.left, y: p.bleed.top, w: p.trim.w, h: p.trim.h } }
          : {}),
      });
    } else {
      images.push({
        name: request.jpegName?.(i + 1, planned.length) ?? `${i + 1}.jpg`,
        data: new Blob([jpeg as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' }),
      });
    }
    request.onProgress?.(i + 1, planned.length);
  }
  throwIfAborted(signal);
  canvas.width = 0;
  canvas.height = 0;

  let blob: Blob;
  if (pdf) {
    blob = new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
  } else {
    const entries = [];
    for (const image of images) {
      entries.push({ name: image.name, data: new Uint8Array(await image.data.arrayBuffer()) });
    }
    blob = buildZip(entries);
  }
  const maxBytes = kind === 'print' ? printSpec(profile, album.format)?.maxBytes : undefined;
  return {
    blob,
    pages: planned.length,
    reduced: counter.reduced.size,
    missing: counter.missing.size,
    tooLarge: maxBytes !== undefined && blob.size > maxBytes,
  };
}

/** How the cover of this album goes to the printer: one sheet, or the front (and back) apart */
export function printCoverSheet(album: Album, profile: PrintProfileId): CoverSheet | null {
  const { format, layout } = withFormat(album);
  return layout ? coverSheet(profile, format, layout.pages.length - 1) : null;
}

/**
 * The front or the back cover alone, as a JPEG with the printer's bleed, for printers that want
 * them apart.
 */
export async function exportCover(
  request: ExportRequest,
  side: 'front' | 'back' = 'front',
): Promise<Blob> {
  const album = withFormat(request.album);
  const { profile } = request;
  const spec = printSpec(profile, album.format);
  if (!spec || !album.layout) throw new ExportUnavailable(profile);
  await loadFonts();
  const canvas = document.createElement('canvas');
  const bleed = spec.bleed.outside;
  const jpeg = await renderPlanned(
    {
      page: side === 'back' ? backOf(album.layout) : album.layout.pages[0]!,
      trim: spec.trim,
      bleed: { top: spec.bleed.top, bottom: spec.bleed.bottom, left: bleed, right: bleed },
      colophon: side === 'back',
    },
    { ...request, album, kind: 'print' },
    canvas,
    { reduced: new Set(), missing: new Set() },
  );
  canvas.width = 0;
  return new Blob([jpeg as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' });
}

/** Back, spine and front on one sheet, as the PDF the printer asks for (EV-125) */
export async function exportCoverSheet(request: ExportRequest): Promise<Blob> {
  const album = withFormat(request.album);
  const sheet = printCoverSheet(album, request.profile);
  if (!sheet || !album.layout) throw new ExportUnavailable(request.profile);
  await loadFonts();
  const { dpi, jpeg: quality } = QUALITY.print;
  const scale = dpi / 25.4;
  const panels = coverPanels(sheet);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(sheet.width * scale);
  canvas.height = Math.round(sheet.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.fillStyle = color.white;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const part = document.createElement('canvas');
  const trim = { w: panels.side, h: panels.side };
  for (const [page, x, colophon] of [
    [backOf(album.layout), panels.backX, true],
    [album.layout.pages[0]!, panels.frontX, false],
  ] as const) {
    await drawPlanned(
      { page, trim, bleed: NO_BLEED, colophon },
      { ...request, album, kind: 'print' },
      part,
      { reduced: new Set(), missing: new Set() },
    );
    ctx.drawImage(part, Math.round(x * scale), Math.round(panels.y * scale));
  }
  part.width = 0;
  drawSpine(ctx, spineTitle(album.layout, album.title), sheet, scale);
  const pdf = await PdfBuilder.create({ title: album.title, producer: request.producer });
  await pdf.addPage({
    jpeg: await canvasJpeg(canvas, quality, dpi),
    widthMm: sheet.width,
    heightMm: sheet.height,
    trim: {
      x: sheet.bleedX,
      y: sheet.bleedY,
      w: sheet.width - 2 * sheet.bleedX,
      h: sheet.height - 2 * sheet.bleedY,
    },
  });
  canvas.width = 0;
  return new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
}
