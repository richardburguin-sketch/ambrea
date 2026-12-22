import { BackupError, buildBackup, parseBackup } from '../../src/albums/backup';
import { resetAlbumsForTests, useAlbums } from '../../src/albums/store';
import {
  CENTERED,
  PAGE_MM,
  TEMPLATES,
  TEXT_FIT,
  addSpread,
  appendPages,
  autoFill,
  captionLost,
  changeTemplate,
  cropStyle,
  effectiveDpi,
  emptyPage,
  fillPhotos,
  hasCaption,
  lowQuality,
  moveSpread,
  placePhoto,
  placedFingerprints,
  removeFingerprint,
  removeSpread,
  setCrop,
  setText,
  slotBox,
  slotMm,
  spreadCount,
  spreadPages,
  textSize,
  unplaced,
} from '../../src/editor/layout';
import { flushPending, resetEditorForTests, useEditor } from '../../src/editor/store';
import { INSIDE_TEMPLATES, type Layout, type TemplateId } from '../../src/editor/types';
import type { PhotoRecord } from '../../src/library/types';
import { closeDbForTests, DB_NAME } from '../../src/storage/db';

const fp = (n: number) => n.toString(16).padStart(64, '0');
const photos = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    fingerprint: fp(i + 1),
    takenAt: (count - i) * 1000,
  }));

function allPlaced(layout: Layout): string[] {
  return layout.pages.flatMap((p) => p.slots.flatMap((s) => (s ? [s.fingerprint] : [])));
}

describe('page templates', () => {
  // UT-J3-01
  it('offers 7 templates, back cover included (EV-125), whose boxes stay on the page and never overlap', () => {
    expect(Object.keys(TEMPLATES).sort()).toEqual(
      [
        'back',
        'cover',
        'grid-4',
        'large-small',
        'single-caption',
        'single-full',
        'two-side',
      ].sort(),
    );
    expect(INSIDE_TEMPLATES).toHaveLength(5);
    expect(TEMPLATES.cover.texts.map((t) => t.role)).toEqual(['title']);
    expect(TEMPLATES['single-caption'].texts.map((t) => t.role)).toEqual(['caption']);
    for (const [name, template] of Object.entries(TEMPLATES)) {
      // A caption sits where the photos are shortened for it (D-33)
      const captioned = template.texts.some((t) => t.role === 'caption');
      const slots = template.slots.map((_, i) => slotBox(name as TemplateId, i, captioned)!);
      const boxes = [...slots, ...template.texts];
      for (const b of boxes) {
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w).toBeLessThanOrEqual(100);
        expect(b.y + b.h).toBeLessThanOrEqual(100);
      }
      boxes.forEach((a, i) =>
        boxes.slice(i + 1).forEach((b) => {
          const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
          expect(overlap).toBe(false);
        }),
      );
    }
    expect(slotMm('single-full', 0)).toEqual({ w: 0.88 * PAGE_MM, h: 0.88 * PAGE_MM });
  });
});

describe('crop', () => {
  // UT-J3-02
  it('always covers the whole slot, whatever the photo shape, zoom and position', () => {
    const shapes = [
      { width: 4000, height: 3000 },
      { width: 3000, height: 4000 },
      { width: 1000, height: 1000 },
      { width: 6000, height: 1000 },
    ];
    const slots = [slotMm('single-full', 0), slotMm('two-side', 0), slotMm('cover', 0)];
    for (const photo of shapes)
      for (const slot of slots)
        for (const zoom of [1, 1.5, 4])
          for (const x of [0, 0.5, 1])
            for (const y of [0, 0.3, 1]) {
              const s = cropStyle(photo, slot, { zoom, x, y });
              expect(s.left).toBeLessThanOrEqual(1e-9);
              expect(s.top).toBeLessThanOrEqual(1e-9);
              expect(s.left + s.width).toBeGreaterThanOrEqual(100 - 1e-9);
              expect(s.top + s.height).toBeGreaterThanOrEqual(100 - 1e-9);
              // Proportions of the photo are kept
              const ratio = ((s.width / 100) * slot.w) / ((s.height / 100) * slot.h);
              expect(ratio).toBeCloseTo(photo.width / photo.height, 6);
            }
  });

  // UT-J3-03
  it('is a setting saved in the layout, clamped, without changing the previous layout', () => {
    const start = placePhoto(
      { pages: [emptyPage('cover'), emptyPage('single-full'), emptyPage('single-full')] },
      1,
      0,
      fp(1),
    );
    const frozen = JSON.stringify(start);
    const next = setCrop(start, 1, 0, { zoom: 9, x: -1, y: 0.25 });
    expect(next.pages[1]!.slots[0]!.crop).toEqual({ zoom: 4, x: 0, y: 0.25 });
    expect(JSON.stringify(start)).toBe(frozen);
    // No crop on an empty slot
    expect(setCrop(start, 2, 0, CENTERED)).toEqual(start);
  });

  // UT-J3-04
  it('warns about photos that would print below 150 dpi', () => {
    const big = { width: 4000, height: 3000 };
    const small = { width: 640, height: 480 };
    expect(lowQuality(big, 'single-full', 0, CENTERED)).toBe(false);
    expect(lowQuality(small, 'single-full', 0, CENTERED)).toBe(true);
    // Zooming in lowers the resolution
    const dpi = effectiveDpi(big, slotMm('single-full', 0), CENTERED);
    expect(effectiveDpi(big, slotMm('single-full', 0), { ...CENTERED, zoom: 2 })).toBeCloseTo(
      dpi / 2,
      6,
    );
    expect(lowQuality(big, 'single-full', 0, { ...CENTERED, zoom: 4 })).toBe(true);
    // A small box asks for fewer pixels
    expect(lowQuality(small, 'large-small', 1, CENTERED)).toBe(false);
  });
});

describe('automatic fill (D-14)', () => {
  // UT-J3-05
  it.each([0, 1, 2, 3, 5, 7, 24, 200])(
    'places %i photos once each, in date order, on an even number of pages',
    (count) => {
      const list = photos(count);
      const started = performance.now();
      const layout = autoFill(list);
      expect(performance.now() - started).toBeLessThan(2_000);
      expect(layout.pages[0]!.template).toBe('cover');
      const inside = layout.pages.length - 1;
      expect(inside % 2).toBe(0);
      expect(inside).toBeGreaterThanOrEqual(2);
      const placed = allPlaced(layout);
      const chronological = [...list]
        .sort((a, b) => a.takenAt - b.takenAt)
        .map((p) => p.fingerprint);
      expect(placed).toEqual(chronological);
      expect(layout.pages.slice(1).every((p) => p.template !== 'cover')).toBe(true);
      if (count >= 24) {
        expect(new Set(layout.pages.map((p) => p.template)).size).toBeGreaterThanOrEqual(4);
      }
    },
  );

  it('puts photos missing from the library last, never on the cover (review C-2)', () => {
    const dates = new Map([
      [fp(1), { takenAt: 50 }],
      [fp(2), { takenAt: 10 }],
    ]);
    const input = fillPhotos([fp(9), fp(1), fp(2)], (f) => dates.get(f));
    const layout = autoFill(input);
    expect(layout.pages[0]!.slots[0]!.fingerprint).toBe(fp(2));
    expect(allPlaced(layout)).toEqual([fp(2), fp(1), fp(9)]);
  });
});

describe('J3.5 user sheet fixes', () => {
  // UT-J35-30 (D-34)
  it('gives new pages to the photos added after the layout, keeping pairs', () => {
    const layout = autoFill(photos(4));
    const more = [5, 6, 7].map((n) => ({ fingerprint: fp(n), takenAt: n }));
    const next = appendPages(layout, more);
    expect(next.pages.slice(0, layout.pages.length)).toEqual(layout.pages);
    expect((next.pages.length - 1) % 2).toBe(0);
    expect(
      unplaced(
        next,
        more.map((p) => p.fingerprint),
      ),
    ).toEqual([]);
    expect(appendPages(next, more)).toBe(next);
    const blank = { pages: [emptyPage('cover'), emptyPage('single-full'), emptyPage('grid-4')] };
    expect(appendPages(blank, more)).toBe(blank);
  });

  // UT-J35-31 (D-33)
  it('leaves room for a caption only when one is written, even on a page saved before', () => {
    const old = { ...emptyPage('grid-4'), texts: [] };
    const layout = { pages: [emptyPage('cover'), old, emptyPage('single-full')] };
    expect(hasCaption(old)).toBe(false);
    const written = setText(layout, 1, 0, 'Au lac').pages[1]!;
    expect(written.texts).toEqual(['Au lac']);
    expect(hasCaption(written)).toBe(true);
    expect(slotMm('grid-4', 3, undefined, true).h).toBeLessThan(slotMm('grid-4', 3).h);
  });

  // UT-J35-32 (D-35)
  it('shrinks long texts down to a minimum size', () => {
    expect(textSize('caption', 'a'.repeat(60))).toBe(TEXT_FIT.caption.size);
    expect(textSize('caption', 'a'.repeat(120))).toBeCloseTo(TEXT_FIT.caption.min);
    expect(textSize('caption', 'a'.repeat(300))).toBeCloseTo(TEXT_FIT.caption.min);
    expect(textSize('title', 'a'.repeat(45))).toBeCloseTo(5.35);
  });
});

describe('page edits', () => {
  // UT-J3-06
  it('keeps photos that no longer fit after a template change in the album, not placed', () => {
    let layout = autoFill(photos(6)); // cover + grid-4 + one more page
    const gridIndex = layout.pages.findIndex((p) => p.template === 'grid-4');
    expect(gridIndex).toBeGreaterThan(0);
    const before = layout.pages[gridIndex]!.slots.map((s) => s!.fingerprint);
    layout = changeTemplate(layout, gridIndex, 'two-side');
    expect(layout.pages[gridIndex]!.slots.map((s) => s!.fingerprint)).toEqual(before.slice(0, 2));
    const all = photos(6).map((p) => p.fingerprint);
    expect(unplaced(layout, all).sort()).toEqual(before.slice(2).sort());
    // Place one back by hand
    const empty = changeTemplate(layout, gridIndex, 'grid-4');
    const placedAgain = placePhoto(empty, gridIndex, 3, before[3]!);
    expect(unplaced(placedAgain, all)).toEqual([before[2]]);
    // Captions survive a template change when the new one has a text box
    let captioned = changeTemplate(layout, gridIndex, 'single-caption');
    captioned = setText(captioned, gridIndex, 0, 'Plage de Pornic');
    captioned = changeTemplate(captioned, gridIndex, 'two-side');
    captioned = changeTemplate(captioned, gridIndex, 'single-caption');
    // D-33: every inside template has a caption, so it is kept
    expect(captioned.pages[gridIndex]!.texts).toEqual(['Plage de Pornic']);
    // Removing a photo from the album empties its slots
    const removed = removeFingerprint(layout, before[0]!);
    expect(placedFingerprints(removed).has(before[0]!)).toBe(false);
  });

  it('keeps crops on a template change and says when a caption would be dropped (review C-6)', () => {
    let layout = autoFill(photos(6));
    const gridIndex = layout.pages.findIndex((p) => p.template === 'grid-4');
    layout = setCrop(layout, gridIndex, 0, { zoom: 2, x: 0.1, y: 0.9 });
    const changed = changeTemplate(layout, gridIndex, 'two-side');
    expect(changed.pages[gridIndex]!.slots[0]!.crop).toEqual({ zoom: 2, x: 0.1, y: 0.9 });
    let captioned = changeTemplate(layout, gridIndex, 'single-caption');
    expect(captionLost(captioned.pages[gridIndex]!, 'two-side')).toBe(false);
    captioned = setText(captioned, gridIndex, 0, 'La plage');
    expect(captionLost(captioned.pages[gridIndex]!, 'two-side')).toBe(false);
    expect(captionLost(captioned.pages[gridIndex]!, 'cover')).toBe(true);
    expect(captionLost(captioned.pages[gridIndex]!, 'single-caption')).toBe(false);
    // The cover title is not a caption
    expect(captionLost(layout.pages[0]!, 'single-full')).toBe(false);
  });

  // UT-J3-07
  it('adds, removes and moves pages by two, the cover always first', () => {
    const layout = autoFill(photos(24));
    const count = spreadCount(layout);
    expect(spreadPages(layout, 0)).toEqual([0]);
    expect(spreadPages(layout, 1)).toEqual([1, 2]);

    const added = addSpread(layout, 1);
    expect(added.pages.length).toBe(layout.pages.length + 2);
    expect(spreadCount(added)).toBe(count + 1);
    expect(added.pages[3]!.slots.every((s) => s === null)).toBe(true);

    const removed = removeSpread(layout, 1);
    expect(removed.pages.length).toBe(layout.pages.length - 2);
    expect(removeSpread(layout, 0)).toBe(layout);

    const moved = moveSpread(layout, 1, count - 1);
    expect(moved.pages[0]).toBe(layout.pages[0]);
    expect(moved.pages.slice(-2)).toEqual(layout.pages.slice(1, 3));
    expect(moveSpread(layout, 0, 2)).toBe(layout);
    expect(moveSpread(layout, 2, 0)).toBe(layout);
  });
});

describe('editor history and saving', () => {
  beforeEach(async () => {
    resetAlbumsForTests();
    resetEditorForTests();
    await closeDbForTests();
    indexedDB.deleteDatabase(DB_NAME);
  });

  // UT-J3-08
  it('undoes and redoes changes, groups a gesture in one step and saves each change', async () => {
    const album = (await useAlbums.getState().create('Test J3'))!;
    const editor = useEditor.getState();
    editor.open(album.id, null);
    const filled = autoFill(photos(4));
    editor.apply(filled);
    const withTemplate = changeTemplate(filled, 1, 'single-caption');
    useEditor.getState().apply(withTemplate);

    // Typing a caption letter by letter is one single step
    useEditor.getState().begin();
    for (const text of ['P', 'Pl', 'Pla', 'Plage'])
      useEditor.getState().preview(setText(useEditor.getState().layout!, 1, 0, text));
    useEditor.getState().end();
    expect(useEditor.getState().past).toHaveLength(2);

    useEditor.getState().undo();
    expect(useEditor.getState().layout).toBe(withTemplate);
    useEditor.getState().undo();
    expect(useEditor.getState().layout).toBe(filled);
    useEditor.getState().undo(); // nothing before the first layout: stays
    expect(useEditor.getState().layout).toBe(filled);
    useEditor.getState().redo();
    useEditor.getState().redo();
    expect(useEditor.getState().layout!.pages[1]!.texts).toEqual(['Plage']);
    expect(useEditor.getState().future).toHaveLength(0);

    // A new change after an undo clears what could be redone
    useEditor.getState().undo();
    useEditor.getState().apply(addSpread(useEditor.getState().layout!, 0));
    expect(useEditor.getState().future).toHaveLength(0);

    await new Promise((r) => setTimeout(r, 0));
    const saved = useAlbums.getState().albums.find((a) => a.id === album.id)!;
    expect(saved.layout).toBe(useEditor.getState().layout);
    expect(saved.schemaVersion).toBe(2);
  });

  it('saves a gesture at most every 300 ms, and at once when it ends (review C-1)', async () => {
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const album = (await useAlbums.getState().create('Geste'))!;
    const saved = () => useAlbums.getState().albums.find((a) => a.id === album.id)!.layout;
    useEditor.getState().open(album.id, null);
    const filled = autoFill(photos(2));
    useEditor.getState().apply(filled);
    await wait(0);
    expect(saved()).toBe(filled);
    useEditor.getState().begin();
    useEditor.getState().preview(setText(filled, 1, 0, 'A'));
    useEditor.getState().preview(setText(filled, 1, 0, 'AB'));
    await wait(50);
    expect(saved()).toBe(filled);
    await wait(350);
    expect(saved()!.pages[1]!.texts[0]).toBe('AB');
    useEditor.getState().preview(setText(useEditor.getState().layout!, 1, 0, 'ABC'));
    useEditor.getState().end();
    await wait(0);
    expect(saved()!.pages[1]!.texts[0]).toBe('ABC');
    flushPending();
  });

  it('empties the slots of a photo removed from the album (TF-J3-15)', async () => {
    const album = (await useAlbums.getState().create('Test'))!;
    const photo = {
      id: 's|a.jpg',
      fingerprint: fp(1),
      status: 'ok',
    } as PhotoRecord;
    await useAlbums.getState().addPhotos(album.id, [photo]);
    await useAlbums.getState().setLayout(album.id, autoFill([{ fingerprint: fp(1), takenAt: 0 }]));
    await useAlbums.getState().removePhoto(album.id, fp(1));
    const saved = useAlbums.getState().albums[0]!;
    expect(saved.items).toHaveLength(0);
    expect(placedFingerprints(saved.layout!).size).toBe(0);
  });

  // UT-CLOUD-14 (A-v200b2-01/02): a newer version that arrives while the album is open (caption
  // changed on the phone) replaces the open pages, and the next change here builds on it
  it('shows a newer version of the open album and never writes the old pages over it', async () => {
    const album = (await useAlbums.getState().create('Test'))!;
    const filled = autoFill(photos(4));
    useEditor.getState().open(album.id, null);
    useEditor.getState().apply(filled);
    const fromPhone = setText(changeTemplate(filled, 1, 'single-caption'), 1, 0, 'Plage');
    await useAlbums
      .getState()
      .importAlbums([
        { ...useAlbums.getState().albums[0]!, layout: fromPhone, updatedAt: Date.now() + 1000 },
      ]);
    expect(useEditor.getState().layout).toBe(fromPhone);

    // The next change made here keeps the caption written on the phone
    useEditor
      .getState()
      .apply(setCrop(useEditor.getState().layout!, 2, 0, { x: 10, y: 0, zoom: 1 }));
    expect(useAlbums.getState().albums[0]!.layout!.pages[1]!.texts).toEqual(['Plage']);

    // A gesture under way (typing a caption here) is not interrupted
    useEditor.getState().begin();
    useEditor.getState().preview(setText(useEditor.getState().layout!, 1, 0, 'Plage 2'));
    const typing = useEditor.getState().layout;
    await useAlbums
      .getState()
      .importAlbums([
        { ...useAlbums.getState().albums[0]!, layout: filled, updatedAt: Date.now() + 5000 },
      ]);
    expect(useEditor.getState().layout).toBe(typing);
    useEditor.getState().end();
  });

  // UT-CLOUD-15 (relecture du correctif) : the albums read again from the database (sign-in,
  // network back) are not a newer version: the open pages and the history stay
  it('keeps the open pages and their history when the albums are read again from the database', async () => {
    const album = (await useAlbums.getState().create('Test'))!;
    useEditor.getState().open(album.id, null);
    const filled = autoFill(photos(4));
    useEditor.getState().apply(filled);
    const edited = setText(changeTemplate(filled, 1, 'single-caption'), 1, 0, 'Ici');
    useEditor.getState().apply(edited);
    await new Promise((r) => setTimeout(r, 20));
    await useAlbums.getState().load();
    expect(useEditor.getState().layout).toBe(edited);
    expect(useEditor.getState().past).toHaveLength(1);

    // An older copy (read while a save was still being written) never replaces the pages
    await useAlbums.getState().importAlbums([]);
    useAlbums.setState({
      albums: [{ ...useAlbums.getState().albums[0]!, layout: filled, updatedAt: 1 }],
    });
    expect(useEditor.getState().layout).toBe(edited);
  });
});

describe('backup with pages', () => {
  const base = {
    id: 'album:1234-abcd',
    schemaVersion: 2,
    title: 'Été',
    format: 'square-30' as const,
    createdAt: 1,
    updatedAt: 2,
    items: [1, 2, 3].map((n) => ({ fingerprint: fp(n), photoId: `s|${n}.jpg`, addedAt: 3 })),
  };

  // UT-J3-09
  it('round-trips the pages and still reads version 1 backups', () => {
    let layout = autoFill([1, 2, 3].map((n) => ({ fingerprint: fp(n), takenAt: n })));
    layout = setCrop(layout, 1, 0, { zoom: 1.5, x: 0.2, y: 0.7 });
    layout = setText(layout, 0, 0, 'Notre été');
    const album = { ...base, layout };
    const file = buildBackup([album], []);
    expect(file.schemaVersion).toBe(2);
    expect(parseBackup(JSON.stringify(file)).albums).toEqual([album]);

    const v1 = { ...file, schemaVersion: 1, albums: [{ ...base, schemaVersion: 1 }] };
    const parsed = parseBackup(JSON.stringify(v1));
    expect(parsed.albums[0]!.layout).toBeUndefined();
    expect(parsed.albums[0]!.items).toHaveLength(3);
  });

  it('gives a new id to repeated page ids and refuses inherited template names (review C-5)', () => {
    const page = (template: string) => ({ id: 'page:same', template, slots: [], texts: [] });
    const file = (pages: unknown[]) =>
      JSON.stringify({ ...buildBackup([], []), albums: [{ ...base, layout: { pages } }] });
    const parsed = parseBackup(file([page('cover'), page('two-side'), page('two-side')]));
    const ids = parsed.albums[0]!.layout!.pages.map((p) => p.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids[0]).toBe('page:same');
    for (const name of ['__proto__', 'constructor', 'toString']) {
      expect(() => parseBackup(file([page('cover'), page(name)]))).toThrow(BackupError);
    }
  });

  it('never lets a forged layout through', () => {
    const page = (template: TemplateId | string, slots: unknown[] = []) => ({
      id: 'page:x',
      template,
      slots,
      texts: [],
    });
    const file = (layout: unknown) =>
      JSON.stringify({ ...buildBackup([], []), albums: [{ ...base, layout }] });
    // Unknown template, cover not first
    expect(() => parseBackup(file({ pages: [page('evil')] }))).toThrow(BackupError);
    expect(() => parseBackup(file({ pages: [page('single-full')] }))).toThrow(BackupError);
    // A photo that is not in the album is dropped, crop values are clamped, pages padded to even
    const parsed = parseBackup(
      file({
        pages: [
          page('cover', [{ fingerprint: fp(9), crop: { zoom: 2, x: 0, y: 0 } }]),
          page('two-side', [{ fingerprint: fp(1), crop: { zoom: 99, x: 'a', y: 2 } }, null]),
        ],
      }),
    );
    const layout = parsed.albums[0]!.layout!;
    expect(layout.pages[0]!.slots).toEqual([null]);
    expect(layout.pages[1]!.slots[0]!.crop).toEqual({ zoom: 4, x: 0.5, y: 1 });
    expect(layout.pages).toHaveLength(3);
    expect(layout.pages[0]!.texts).toEqual([null]);
  });
});

describe('Placement automatique (EV-39, D-50)', () => {
  it('UT-J48-01 a photo is placed a third of the way down, not in the middle', async () => {
    const { autoFill, PLACED } = await import('../../src/editor/layout');
    const layout = autoFill([
      { fingerprint: 'a'.repeat(64), takenAt: 1 },
      { fingerprint: 'b'.repeat(64), takenAt: 2 },
    ]);
    for (const page of layout.pages)
      for (const slot of page.slots) if (slot) expect(slot.crop).toEqual(PLACED);
    expect(PLACED.y).toBeCloseTo(1 / 3);
  });
});
