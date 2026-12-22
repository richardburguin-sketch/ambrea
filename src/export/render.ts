import { TEMPLATES, cropStyle, hasCaption, slotBox, textSize } from '../editor/layout';
import type { Page, PageSize } from '../editor/types';
import { color, font } from '../ui/brand/tokens';

const MM_PER_INCH = 25.4;

/** Picture of a photo ready to draw, with its displayed size */
export interface Picture {
  image: CanvasImageSource;
  width: number;
  height: number;
}

export interface RenderOptions {
  page: Page;
  /** Trimmed page size in millimetres */
  trim: PageSize;
  /** Bleed around the trimmed page, in millimetres */
  bleed: { top: number; bottom: number; left: number; right: number };
  dpi: number;
  /** Text shown on the cover when its title was never written: the album name */
  albumTitle: string;
  /** « Made with Ambrea » at the bottom of this page */
  colophon: string | null;
  /**
   * Discreet in a printed book; visible, with the amber drop, in the PDF to share (EV-52, D-32)
   */
  colophonStyle?: 'discreet' | 'visible';
  picture(fingerprint: string): Picture | null;
}

/**
 * Part of the picture seen in its slot, in picture pixels, from the crop style (position and size
 * of the picture in % of the slot). Clamped to the picture (A-J3.5-RM-07).
 */
export function visibleSource(
  picture: Pick<Picture, 'width' | 'height'>,
  style: { left: number; top: number; width: number; height: number },
): { sx: number; sy: number; sw: number; sh: number } {
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));
  const sx = clamp((-style.left / style.width) * picture.width, picture.width);
  const sy = clamp((-style.top / style.height) * picture.height, picture.height);
  const ex = clamp(((100 - style.left) / style.width) * picture.width, picture.width);
  const ey = clamp(((100 - style.top) / style.height) * picture.height, picture.height);
  return { sx, sy, sw: Math.max(1, ex - sx), sh: Math.max(1, ey - sy) };
}

/** Size of the canvas in pixels for a page */
export function pagePixels(o: Pick<RenderOptions, 'trim' | 'bleed' | 'dpi'>): {
  width: number;
  height: number;
} {
  const px = (mm: number) => Math.round((mm / MM_PER_INCH) * o.dpi);
  return {
    width: px(o.trim.w + o.bleed.left + o.bleed.right),
    height: px(o.trim.h + o.bleed.top + o.bleed.bottom),
  };
}

/** Splits a text into lines that fit `maxWidth` */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Draws one page on a canvas, the same way the editor shows it: templates in % of the page,
 * photos cropped to fill their slot (same `cropStyle` as the screen), texts in Fraunces and
 * Inter. Sizes of texts follow the page width, as in the editor (6.5 % and 3.6 %).
 */
export function drawPage(canvas: HTMLCanvasElement, o: RenderOptions): void {
  const { width, height } = pagePixels(o);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const scale = o.dpi / MM_PER_INCH; // px per mm
  const originX = o.bleed.left * scale;
  const originY = o.bleed.top * scale;
  const pageW = o.trim.w * scale;
  const pageH = o.trim.h * scale;

  ctx.fillStyle = color.white;
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const template = TEMPLATES[o.page.template];
  const captioned = hasCaption(o.page);
  template.slots.forEach((_, i) => {
    const box = slotBox(o.page.template, i, captioned)!;
    const content = o.page.slots[i];
    if (!content) return;
    const picture = o.picture(content.fingerprint);
    if (!picture) return;
    // A-J3.5-RM-07: the slot is snapped to whole pixels, and only the visible part of the photo is
    // read (9-argument drawImage): no half-covered pixel blends the photo with the white page, and
    // smoothing never reads the transparent outside of the picture (light grey line around some
    // photos in the PDF to share)
    const x = Math.round(originX + (box.x / 100) * pageW);
    const y = Math.round(originY + (box.y / 100) * pageH);
    const w = Math.round(originX + ((box.x + box.w) / 100) * pageW) - x;
    const h = Math.round(originY + ((box.y + box.h) / 100) * pageH) - y;
    const style = cropStyle(picture, { w, h }, content.crop);
    const source = visibleSource(picture, style);
    ctx.drawImage(picture.image, source.sx, source.sy, source.sw, source.sh, x, y, w, h);
  });

  template.texts.forEach((box, i) => {
    const raw = o.page.texts[i] ?? null;
    const text = (box.role === 'title' ? (raw ?? o.albumTitle) : (raw ?? '')).trim();
    if (!text) return;
    const size = (textSize(box.role, text) / 100) * pageW;
    ctx.font =
      box.role === 'title'
        ? `700 ${size}px ${font.display}`
        : `400 ${size}px ${o.page.template === 'back' ? font.display : font.ui}`;
    ctx.fillStyle = color.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const x = originX + ((box.x + box.w / 2) / 100) * pageW;
    const lines = wrap(ctx, text, (box.w / 100) * pageW);
    const lineHeight = size * 1.3;
    const top =
      originY + ((box.y + box.h / 2) / 100) * pageH - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, n) => ctx.fillText(line, x, top + n * lineHeight));
  });

  if (o.colophon && o.colophonStyle === 'visible') {
    // Visible (D-32): about 11 pt in Ink, after the amber drop of the logo; amber is never text
    const size = 4 * scale;
    ctx.font = `500 ${size}px ${font.ui}`;
    ctx.textBaseline = 'alphabetic';
    const width = Math.min(ctx.measureText(o.colophon).width, pageW * 0.8);
    const drop = size * 0.75;
    const baseline = originY + pageH - 0.03 * pageH;
    const left = originX + (pageW - width - drop * 1.6) / 2;
    // A white pill under it: readable even over a dark photo (review of PR #38)
    const pad = size * 0.5;
    ctx.fillStyle = color.white;
    ctx.beginPath();
    ctx.roundRect(
      left - pad,
      baseline - size * 1.05,
      width + drop * 1.6 + 2 * pad,
      size * 1.5,
      size * 0.75,
    );
    ctx.fill();
    ctx.fillStyle = color.amber;
    ctx.beginPath();
    ctx.ellipse(
      left + drop / 2,
      baseline - drop * 0.45,
      drop * 0.38,
      drop * 0.5,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.fillStyle = color.ink;
    ctx.textAlign = 'left';
    ctx.fillText(o.colophon, left + drop * 1.6, baseline, pageW * 0.8);
  } else if (o.colophon) {
    // Discreet: about 7 pt, in the secondary text colour, near the bottom edge
    const size = 2.6 * scale;
    ctx.font = `400 ${size}px ${font.ui}`;
    ctx.fillStyle = color.stone;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(o.colophon, originX + pageW / 2, originY + pageH - 0.025 * pageH);
  }
}

/**
 * Writes the resolution in the JPEG header (JFIF density, in dots per inch). The browser writes
 * none, which tools read as 72 dpi: a 30 cm page at 300 dpi then looked 1.25 m wide (A-J4-02).
 */
export function withJpegDpi(jpeg: Uint8Array, dpi: number): Uint8Array {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return jpeg;
  const hi = (dpi >> 8) & 0xff;
  const lo = dpi & 0xff;
  const isJfif =
    jpeg[2] === 0xff &&
    jpeg[3] === 0xe0 &&
    String.fromCharCode(...jpeg.subarray(6, 11)) === 'JFIF\0';
  if (isJfif) {
    const out = jpeg.slice();
    out.set([1, hi, lo, hi, lo], 13);
    return out;
  }
  // No JFIF segment: add one right after the start of image
  const app0 = [0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, hi, lo, hi, lo, 0, 0];
  const out = new Uint8Array(jpeg.length + app0.length);
  out.set(jpeg.subarray(0, 2), 0);
  out.set(app0, 2);
  out.set(jpeg.subarray(2), 2 + app0.length);
  return out;
}

/** JPEG bytes of a canvas, with the resolution written in the header when given */
export function canvasJpeg(
  canvas: HTMLCanvasElement,
  quality: number,
  dpi?: number,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('jpeg'));
        else
          void blob.arrayBuffer().then((buffer) => {
            const bytes = new Uint8Array(buffer);
            resolve(dpi ? withJpegDpi(bytes, dpi) : bytes);
          });
      },
      'image/jpeg',
      quality,
    );
  });
}

/** Waits until the brand fonts can be used on a canvas */
export async function loadFonts(): Promise<void> {
  if (!document.fonts) return;
  await Promise.all([
    document.fonts.load(`700 40px ${font.display}`),
    document.fonts.load(`400 40px ${font.ui}`),
  ]).catch(() => undefined);
}
