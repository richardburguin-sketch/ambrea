// UT-J4: export (J4, decision D-16) and album formats (EV-05)
import { PDFDocument, PDFName } from 'pdf-lib';
import { parseBackup } from '../../src/albums/backup';
import { resetAlbumsForTests, useAlbums } from '../../src/albums/store';
import { getDb } from '../../src/storage/db';
import { FORMAT_MM, type Album } from '../../src/albums/types';
import { autoFill, cropStyle, lowQuality, slotMm } from '../../src/editor/layout';
import { exportWarnings } from '../../src/export/exportAlbum';
import { buildPdf } from '../../src/export/pdf';
import { PRINT_PROFILES, printSpec, sideBleed } from '../../src/export/profiles';
import { pagePixels, withJpegDpi } from '../../src/export/render';
import { buildZip, crc32 } from '../../src/export/zip';
import type { PhotoRecord } from '../../src/library/types';

const fp = (n: number) => n.toString(16).padStart(64, '0');
const photo = (n: number, width = 4000, height = 3000): PhotoRecord =>
  ({
    id: `s|${n}.jpg`,
    sourceId: 's',
    path: `${n}.jpg`,
    name: `${n}.jpg`,
    size: 1,
    lastModified: 0,
    fingerprint: fp(n),
    takenAt: n,
    dateEstimated: false,
    width,
    height,
    orientation: 1,
    isPortrait: false,
    status: 'ok',
    favorite: false,
    indexedAt: 0,
  }) as unknown as PhotoRecord;

// A tiny valid JPEG (1 × 1 px, white)
const JPEG = Uint8Array.from(
  atob(
    '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=',
  ),
  (c) => c.charCodeAt(0),
);

describe('Print profiles (D-16)', () => {
  it('UT-J4-01 Saal Digital: 30 × 30 cm and 19 × 19 cm, 3 mm of bleed, 200 MB at most', () => {
    const spec = printSpec('saal', 'square-30')!;
    expect(spec.trim).toEqual({ w: 300, h: 300 });
    expect(spec.bleed).toEqual({ top: 3, bottom: 3, outside: 3, inside: 3 });
    expect(spec.maxBytes).toBe(200 * 1024 * 1024);
    expect(printSpec('saal', 'square-20')!.trim).toEqual({ w: 190, h: 190 });
    expect(printSpec('saal', 'landscape-28')).toBeNull();
  });

  it('UT-J4-02 Blurb: 12 × 12 in, 0.125 in of bleed except on the binding edge', () => {
    const spec = printSpec('blurb', 'square-30')!;
    expect(spec.trim.w).toBeCloseTo(304.8);
    expect(spec.bleed.inside).toBe(0);
    expect(spec.bleed.outside).toBeCloseTo(3.175);
    // Inside page 1 is a right-hand page: the bleed goes on the right
    expect(sideBleed(spec.bleed, 1)).toEqual({ left: 0, right: spec.bleed.outside });
    expect(sideBleed(spec.bleed, 2)).toEqual({ left: spec.bleed.outside, right: 0 });
    expect(printSpec('blurb', 'landscape-28')).toBeNull();
  });

  it('UT-J4-03 generic: the album format as it is, plus 3 mm on every side', () => {
    expect(printSpec('generic', 'landscape-28')!.trim).toEqual({ w: 280, h: 210 });
    expect(printSpec('generic', 'square-20')!.bleed.inside).toBe(3);
    // 30 cm + 2 × 3 mm at 300 dpi
    expect(
      pagePixels({
        trim: { w: 300, h: 300 },
        bleed: { top: 3, bottom: 3, left: 3, right: 3 },
        dpi: 300,
      }),
    ).toEqual({ width: 3614, height: 3614 });
  });
});

describe('Album formats (EV-05)', () => {
  it('UT-J4-04 slots and print quality follow the page size of the format', () => {
    const landscape = FORMAT_MM['landscape-28'];
    expect(slotMm('single-full', 0, landscape)).toEqual({ w: 280 * 0.88, h: 210 * 0.88 });
    // The same photo is sharper on a smaller page
    const small = photo(1, 1000, 1000);
    expect(lowQuality(small, 'single-full', 0, { zoom: 1, x: 0.5, y: 0.5 })).toBe(true);
    expect(
      lowQuality(small, 'grid-4', 0, { zoom: 1, x: 0.5, y: 0.5 }, FORMAT_MM['square-20']),
    ).toBe(false);
    // Cropping still always covers the slot
    const style = cropStyle(photo(2), slotMm('two-side', 0, landscape), {
      zoom: 1,
      x: 0.5,
      y: 0.5,
    });
    expect(style.width).toBeGreaterThanOrEqual(100);
    expect(style.height).toBeGreaterThanOrEqual(100);
  });

  it('UT-J4-05 a backup keeps the format and the colophon; an older one becomes 30 × 30', () => {
    const album = (extra: object) => ({
      id: 'album:1',
      title: 'Été',
      items: [],
      createdAt: 1,
      updatedAt: 1,
      ...extra,
    });
    const file = (albums: object[], schemaVersion = 2) =>
      JSON.stringify({ app: 'ambrea', kind: 'backup', schemaVersion, albums, favorites: [] });
    const kept = parseBackup(file([album({ format: 'landscape-28', colophon: false })]));
    expect(kept.albums[0]!.format).toBe('landscape-28');
    expect(kept.albums[0]!.colophon).toBe(false);
    const old = parseBackup(file([album({})], 1));
    expect(old.albums[0]!.format).toBe('square-30');
    expect(old.albums[0]!.colophon).toBeUndefined();
    const odd = parseBackup(file([album({ format: 'poster' })]));
    expect(odd.albums[0]!.format).toBe('square-30');
  });
});

describe('Albums saved before J4', () => {
  it('UT-J4-09 an album without a format loads as 30 × 30 (review of PR #12)', async () => {
    resetAlbumsForTests();
    const db = await getDb();
    await db.put('albums', {
      id: 'album:old',
      schemaVersion: 2,
      title: 'Vieux',
      createdAt: 1,
      updatedAt: 1,
      items: [],
    } as never);
    await useAlbums.getState().load();
    const album = useAlbums.getState().albums.find((a) => a.id === 'album:old')!;
    expect(album.format).toBe('square-30');
    expect(exportWarnings(album, new Map())).toMatchObject({
      lowQuality: 0,
      emptySlots: 0,
      duplicates: 0,
      emptyPages: 0,
      firstPage: null,
    });
  });
});

describe('Export files', () => {
  it('UT-J4-06 warnings: blurry photos and empty slots, with the first page concerned', () => {
    const photos = [photo(1), photo(2, 300, 200), photo(3)];
    const layout = autoFill(
      photos.map((p) => ({ fingerprint: p.fingerprint!, takenAt: p.takenAt })),
    );
    // Empty one slot that does not hold the small photo
    for (const page of layout.pages.slice(1)) {
      const i = page.slots.findIndex((c) => c && c.fingerprint !== fp(2));
      if (i >= 0) {
        page.slots[i] = null;
        break;
      }
    }
    const album = {
      id: 'album:1',
      schemaVersion: 2,
      title: 'Test',
      format: 'square-30',
      createdAt: 0,
      updatedAt: 0,
      items: [],
      layout,
    } as Album;
    const byFingerprint = new Map(photos.map((p) => [p.fingerprint!, p]));
    const w = exportWarnings(album, byFingerprint);
    // A page left with no photo at all counts as a blank page (EV-55)
    expect(w.emptySlots + w.emptyPages).toBeGreaterThanOrEqual(1);
    expect(w.lowQuality).toBeGreaterThanOrEqual(1);
    expect(w.firstPage).not.toBeNull();
    expect(w.pages.lowQuality).not.toBeNull();
  });

  it('UT-EXP-22 warnings before export: same photo twice, blank page, each with its page (EV-55, EV-37)', () => {
    const photos = [photo(1), photo(2), photo(3), photo(4)];
    const layout = autoFill(
      photos.map((p) => ({ fingerprint: p.fingerprint!, takenAt: p.takenAt })),
    );
    // Photo 1 placed a second time, on the last page; a blank pair of pages added at the end
    const last = layout.pages.length - 1;
    const free = layout.pages[last]!.slots.findIndex((c) => c !== null);
    layout.pages[last]!.slots[free] = { fingerprint: fp(1), crop: { zoom: 1, x: 0.5, y: 0.5 } };
    const blank = (id: string) => ({
      id,
      template: 'single-caption' as const,
      slots: [null],
      texts: [],
    });
    layout.pages.push(blank('page:b1'), blank('page:b2'));
    const album = {
      id: 'album:2',
      schemaVersion: 2,
      title: 'Doublons',
      format: 'square-30',
      createdAt: 0,
      updatedAt: 0,
      items: [],
      layout,
    } as Album;
    const w = exportWarnings(album, new Map(photos.map((p) => [p.fingerprint!, p])));
    expect(w.duplicates).toBe(1);
    expect(w.pages.duplicates).toBe(last);
    expect(w.emptyPages).toBe(2);
    expect(w.pages.emptyPages).toBe(layout.pages.length - 2);
    // A blank page is not also counted box by box
    expect(w.emptySlots).toBe(0);
    // UT-B16-01 (D-97): each place concerned, with its photo, its slot and the other page
    expect(w.items.filter((i) => i.kind === 'duplicates')).toEqual([
      expect.objectContaining({
        page: last,
        slot: free,
        fingerprint: fp(1),
        other: expect.any(Number),
      }),
    ]);
    expect(w.items.filter((i) => i.kind === 'emptyPages').map((i) => i.page)).toEqual([
      layout.pages.length - 2,
      layout.pages.length - 1,
    ]);
    expect(w.items.map((i) => i.page)).toEqual(w.items.map((i) => i.page).sort((a, b) => a - b));
  });

  it('UT-J4-07 PDF: one page per image, print boxes, no personal metadata', async () => {
    const bytes = await buildPdf(
      [
        { jpeg: JPEG, widthMm: 306, heightMm: 306, trim: { x: 3, y: 3, w: 300, h: 300 } },
        { jpeg: JPEG, widthMm: 306, heightMm: 306, trim: { x: 3, y: 3, w: 300, h: 300 } },
      ],
      { title: 'Été 2026', producer: 'Ambrea' },
    );
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(doc.getPageCount()).toBe(2);
    const page = doc.getPage(0);
    expect(page.getWidth()).toBeCloseTo((306 * 72) / 25.4, 1);
    const trim = page.getTrimBox();
    expect(trim.width).toBeCloseTo((300 * 72) / 25.4, 1);
    expect(trim.x).toBeCloseTo((3 * 72) / 25.4, 1);
    expect(doc.getProducer()).toBe('Ambrea');
    expect(doc.getAuthor() ?? '').toBe('');
    // No XMP or other metadata stream that could carry a path or a GPS position
    expect(doc.catalog.get(PDFName.of('Metadata'))).toBeUndefined();
  });

  it('UT-J4-08 ZIP: stored entries with UTF-8 names and correct CRC', async () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const zip = new Uint8Array(
      await buildZip([
        { name: 'Été - page 01.jpg', data: JPEG },
        { name: 'Été - page 02.jpg', data: JPEG },
      ]).arrayBuffer(),
    );
    const view = new DataView(zip.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint16(6, true) & 0x0800).toBe(0x0800);
    const end = zip.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    const nameLength = view.getUint16(26, true);
    expect(new TextDecoder().decode(zip.slice(30, 30 + nameLength))).toBe('Été - page 01.jpg');
    expect(view.getUint32(14, true)).toBe(crc32(JPEG));
  });
});

describe('JPEG resolution (A-J4-02)', () => {
  const density = (b: Uint8Array) => [b[13], (b[14]! << 8) | b[15]!, (b[16]! << 8) | b[17]!];
  it('UT-J4-09 writes 300 dpi in an existing JFIF header', () => {
    // SOI, APP0 JFIF with no unit and a 1:1 density, then the rest of the image
    const jpeg = Uint8Array.from([
      0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff,
      0xd9,
    ]);
    const out = withJpegDpi(jpeg, 300);
    expect(density(out)).toEqual([1, 300, 300]);
    expect(out.length).toBe(jpeg.length);
    expect(Array.from(out.subarray(18))).toEqual(Array.from(jpeg.subarray(18)));
  });
  it('UT-J4-10 adds a JFIF header at 300 dpi when the image has none', () => {
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xdb, 0, 2, 0xff, 0xd9]);
    const out = withJpegDpi(jpeg, 300);
    expect(String.fromCharCode(...out.subarray(6, 10))).toBe('JFIF');
    expect(density(out)).toEqual([1, 300, 300]);
    expect(Array.from(out.subarray(20))).toEqual(Array.from(jpeg.subarray(2)));
  });
});

describe('Printers offered (D-25)', () => {
  it('UT-J4-11 offers Saal Digital and the generic profile, not Blurb (kept for the MVP)', () => {
    expect(PRINT_PROFILES).toEqual(['saal', 'generic']);
    expect(printSpec('blurb', 'square-30')).not.toBeNull();
  });
});

describe('Correctif 0.7.10 (A-J3.5-RM-05, A-J3.5-RM-07)', () => {
  it('UT-EXP-20 the time left comes from the pace of the pages done, once two are done', async () => {
    const { remainingMs } = await import('../../src/export/ExportDialog');
    expect(remainingMs(0, 1000, 1, 10)).toBeUndefined();
    expect(remainingMs(0, 4000, 2, 10)).toBe(16_000);
    expect(remainingMs(0, 4000, 10, 10)).toBeUndefined();
  });

  it('UT-EXP-21 a photo is drawn from its visible part only, into a slot of whole pixels', async () => {
    const { drawPage, visibleSource } = await import('../../src/export/render');
    let draw: number[] = [];
    const ctx = new Proxy(
      {
        drawImage: (_image: unknown, ...args: number[]) => (draw = args),
        measureText: () => ({ width: 10 }),
      } as Record<string, unknown>,
      { get: (target, key) => target[key as string] ?? (() => undefined), set: () => true },
    );
    const canvas = { getContext: () => ctx } as unknown as HTMLCanvasElement;
    drawPage(canvas, {
      page: {
        id: 'p',
        template: 'single-full',
        slots: [{ fingerprint: 'f', crop: { zoom: 2, x: 0, y: 1 } }],
        texts: [],
      } as never,
      trim: { w: 300, h: 300 },
      bleed: { top: 3, bottom: 3, left: 3, right: 3 },
      dpi: 150,
      albumTitle: 'A',
      colophon: null,
      picture: () => ({ image: {} as CanvasImageSource, width: 1200, height: 800 }),
    });
    expect(draw).toHaveLength(8);
    const [sx, sy, sw, sh, dx, dy, dw, dh] = draw as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    // Source inside the picture: smoothing never reads beyond its edges
    expect(sx).toBeGreaterThanOrEqual(0);
    expect(sy).toBeGreaterThanOrEqual(0);
    expect(sx + sw).toBeLessThanOrEqual(1200 + 1e-6);
    expect(sy + sh).toBeLessThanOrEqual(800 + 1e-6);
    for (const value of [dx, dy, dw, dh]) expect(Number.isInteger(value)).toBe(true);
    // Zoom 2 on the left, at the bottom: a quarter of the height, the left of the picture
    expect(sx).toBe(0);
    expect(sy + sh).toBeCloseTo(800, 6);
    // Same proportions as the slot: no distortion
    expect(sw / sh).toBeCloseTo(dw / dh, 2);
    // Zoom 1, centred, square slot: the middle square of a landscape picture
    expect(
      visibleSource({ width: 300, height: 200 }, { width: 150, height: 100, left: -25, top: 0 }),
    ).toEqual({
      sx: 50,
      sy: 0,
      sw: 200,
      sh: 200,
    });
  });
});

describe('Mention du PDF à partager (EV-52, D-32)', () => {
  it('UT-EXP-23 visible: Ink text on a white pill, the drop alone in amber', async () => {
    const { drawPage } = await import('../../src/export/render');
    const { color } = await import('../../src/ui/brand/tokens');
    const fills: { style: string; text?: string }[] = [];
    let style = '';
    const ctx = new Proxy(
      {
        measureText: () => ({ width: 100 }),
        fillText: (text: string) => fills.push({ style, text }),
        fill: () => fills.push({ style }),
      } as Record<string, unknown>,
      {
        get: (target, key) =>
          key === 'fillStyle' ? style : (target[key as string] ?? (() => undefined)),
        set: (_target, key, value) => {
          if (key === 'fillStyle') style = value as string;
          return true;
        },
      },
    );
    const canvas = { getContext: () => ctx } as unknown as HTMLCanvasElement;
    drawPage(canvas, {
      page: { id: 'p', template: 'single-full', slots: [null], texts: [] } as never,
      trim: { w: 300, h: 300 },
      bleed: { top: 0, bottom: 0, left: 0, right: 0 },
      dpi: 100,
      albumTitle: 'A',
      colophon: 'Made with Ambrea',
      colophonStyle: 'visible',
      picture: () => null,
    });
    const text = fills.find((f) => f.text === 'Made with Ambrea')!;
    expect(text.style).toBe(color.ink);
    expect(fills.filter((f) => f.text).every((f) => f.style !== color.amber)).toBe(true);
    expect(fills.some((f) => !f.text && f.style === color.amber)).toBe(true);
    expect(fills.some((f) => !f.text && f.style === color.white)).toBe(true);
  });
});
