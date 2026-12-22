import type { AlbumFormat } from '../albums/types';
import { color, font } from '../ui/brand/tokens';
import type { PrintProfileId } from './profiles';

/**
 * One-piece cover of a printed book: back, spine and front on one sheet (EV-125, D-102).
 *
 * Saal Digital, « Hardcover Photo Book 19 × 19 » (7.5 × 7.5 in), measures published on
 * https://www.saal-digital.com/photo-book/professional-zone/, read on 22/12/2026 for: matte cover,
 * unpadded, glossy photo paper, no barcode. The spine depends on the number of pages (26 at least)
 * and on these options. Noted in docs/export-profils.md.
 *
 * The 30 × 30 (Professional Line) has no such sheet with its default cover: only the front is
 * printed, apart. Other printers each have their own measures: front and back go apart.
 */
export interface CoverSheet {
  /** Whole sheet, bleed included, in millimetres */
  width: number;
  height: number;
  spine: number;
  /** Hinge on each side of the spine: nothing important there */
  fold: number;
  bleedX: number;
  bleedY: number;
}

/** [last number of pages, width of the sheet, spine], in tenths of a millimetre */
const SAAL_19: readonly (readonly [number, number, number])[] = [
  [30, 4144, 120],
  [32, 4144, 130],
  [36, 4158, 130],
  [40, 4158, 140],
  [42, 4164, 140],
  [44, 4164, 150],
  [48, 4171, 150],
  [54, 4181, 160],
  [60, 4194, 170],
  [62, 4194, 180],
  [66, 4204, 180],
  [68, 4204, 190],
  [72, 4214, 190],
  [74, 4214, 200],
];
const SAAL_19_MIN = 26;

/** Measures of the one-piece cover, or null when the printer gives none for this book */
export function coverSheet(
  profile: PrintProfileId,
  format: AlbumFormat,
  insidePages: number,
): CoverSheet | null {
  if (profile !== 'saal' || format !== 'square-20' || insidePages < SAAL_19_MIN) return null;
  const row = SAAL_19.find(([last]) => insidePages <= last);
  if (!row) return null;
  return {
    width: row[1] / 10,
    height: 206,
    spine: row[2] / 10,
    fold: insidePages <= 54 ? 9 : 11,
    bleedX: 10.2,
    bleedY: 7,
  };
}

export interface CoverPanels {
  /** Side of the square where a cover is drawn, in millimetres */
  side: number;
  y: number;
  backX: number;
  frontX: number;
  spineX: number;
}

/** Where the back and the front go: squares, centred between the hinge and the outside edge */
export function coverPanels(sheet: CoverSheet): CoverPanels {
  const panel = (sheet.width - 2 * sheet.bleedX - sheet.spine) / 2 - sheet.fold;
  const side = Math.min(panel, sheet.height - 2 * sheet.bleedY);
  const inset = (panel - side) / 2;
  const spineX = sheet.bleedX + panel + sheet.fold;
  return {
    side,
    y: (sheet.height - side) / 2,
    backX: sheet.bleedX + inset,
    spineX,
    frontX: spineX + sheet.spine + sheet.fold + inset,
  };
}

/** Title on the spine, read from top to bottom, smaller when it is long */
export function drawSpine(
  ctx: CanvasRenderingContext2D,
  title: string,
  sheet: CoverSheet,
  scale: number,
): void {
  if (!title) return;
  const room = (sheet.height - 2 * sheet.bleedY) * 0.86 * scale;
  let size = sheet.spine * 0.42 * scale;
  ctx.save();
  ctx.font = `500 ${size}px ${font.ui}`;
  const width = ctx.measureText(title).width;
  if (width > room) {
    size *= room / width;
    ctx.font = `500 ${size}px ${font.ui}`;
  }
  ctx.fillStyle = color.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate((coverPanels(sheet).spineX + sheet.spine / 2) * scale, (sheet.height / 2) * scale);
  ctx.rotate(Math.PI / 2);
  ctx.fillText(title, 0, 0);
  ctx.restore();
}
