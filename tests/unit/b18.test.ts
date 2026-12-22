import { describe, expect, it } from 'vitest';
import type { Album } from '../../src/albums/types';
import { BackupError, buildBackup, parseBackup } from '../../src/albums/backup';
import { albumFingerprints } from '../../src/cloud/photos';
import { toDeletedRow, toRow } from '../../src/cloud/sync';
import {
  addSpread,
  appendPages,
  autoFill,
  backOf,
  backUsed,
  emptyPage,
  moveSpread,
  placePhoto,
  removeFingerprint,
  removeSpread,
  setText,
  spineTitle,
  unplaced,
} from '../../src/editor/layout';
import { BACK, type Layout } from '../../src/editor/types';
import { coverPanels, coverSheet } from '../../src/export/coverSheet';

const fp = (n: number) => String(n).padStart(64, 'a');
const photos = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ fingerprint: fp(i), takenAt: i }));
const withBack = (): Layout =>
  setText(placePhoto(autoFill(photos(9)), BACK, 0, fp(3)), BACK, 0, 'Juillet et août');

describe('Dos du livre (EV-125, D-102)', () => {
  it('UT-B18-01 the back cover is apart, optional, and follows every change of the pages', () => {
    const plain = autoFill(photos(9));
    expect(plain.back).toBeUndefined();
    expect(backUsed(plain)).toBe(false);
    const layout = withBack();
    expect(layout.pages).toEqual(expect.arrayContaining([expect.anything()]));
    expect((layout.pages.length - 1) % 2).toBe(0);
    expect(backUsed(layout)).toBe(true);
    for (const next of [
      addSpread(layout, 1),
      removeSpread(layout, 1),
      moveSpread(layout, 1, 2),
      appendPages(layout, [{ fingerprint: fp(20), takenAt: 20 }]),
      setText(layout, 0, 0, 'Titre'),
    ])
      expect(next.back).toEqual(layout.back);
    expect(removeFingerprint(layout, fp(3)).back!.slots).toEqual([null]);
    expect(removeFingerprint(layout, fp(3)).back!.texts).toEqual(['Juillet et août']);
    // A photo only on the back cover is still to be placed inside
    const blank = { pages: [emptyPage('cover'), emptyPage('grid-4'), emptyPage('grid-4')] };
    expect(unplaced(placePhoto(blank, BACK, 0, fp(1)), [fp(1)])).toEqual([fp(1)]);
    expect([
      ...albumFingerprints([{ items: [], layout: { ...blank, back: layout.back! } }]),
    ]).toEqual([fp(3)]);
  });

  it('UT-B18-02 the spine takes the title of the cover, or the name of the album', () => {
    const layout = withBack();
    expect(spineTitle(layout, 'Été')).toBe('Été');
    expect(spineTitle(setText(layout, 0, 0, ' Bretagne '), 'Été')).toBe('Bretagne');
  });

  it('UT-B18-03 a saved copy keeps the back cover; an older one opens without; a wrong one is refused', () => {
    const file = (layout: unknown) => {
      const album = {
        id: 'album:1234-abcd',
        schemaVersion: 2,
        title: 'Été',
        format: 'square-30',
        createdAt: 1,
        updatedAt: 2,
        items: photos(9).map((p, i) => ({
          fingerprint: p.fingerprint,
          photoId: `s|${i}.jpg`,
          addedAt: 3,
        })),
        layout,
      } as Album;
      return JSON.stringify(buildBackup([album], []));
    };
    const layout = withBack();
    expect(parseBackup(file(layout)).albums[0]!.layout!.back).toEqual(backOf(layout));
    expect(parseBackup(file(autoFill(photos(9)))).albums[0]!.layout!.back).toBeUndefined();
    expect(() => parseBackup(file({ ...layout, back: layout.pages[1] }))).toThrow(BackupError);
    expect(() =>
      parseBackup(file({ pages: [layout.pages[0], layout.back, layout.pages[1]] })),
    ).toThrow(BackupError);
  });

  it('UT-B18-04 one-piece cover: the measures published by Saal for the 19 × 19, by number of pages', () => {
    // Read on their professional zone on 22/12/2026 (docs/export-profils.md)
    expect(coverSheet('saal', 'square-20', 26)).toMatchObject({
      width: 414.4,
      height: 206,
      spine: 12,
    });
    expect(coverSheet('saal', 'square-20', 44)).toMatchObject({ width: 416.4, spine: 15, fold: 9 });
    expect(coverSheet('saal', 'square-20', 74)).toMatchObject({
      width: 421.4,
      spine: 20,
      fold: 11,
    });
    for (const [profile, format, pages] of [
      ['saal', 'square-20', 24],
      ['saal', 'square-20', 76],
      ['saal', 'square-30', 30],
      ['generic', 'square-20', 30],
    ] as const)
      expect(coverSheet(profile, format, pages)).toBeNull();
    for (let pages = 26; pages <= 74; pages += 2) {
      const sheet = coverSheet('saal', 'square-20', pages)!;
      const p = coverPanels(sheet);
      // Symmetric around the spine, clear of the hinges and inside the trimmed area
      expect(p.spineX + sheet.spine / 2).toBeCloseTo(sheet.width / 2);
      expect(p.backX).toBeCloseTo(sheet.width - p.frontX - p.side);
      expect(p.backX + p.side).toBeLessThanOrEqual(p.spineX - sheet.fold + 1e-9);
      expect(p.backX).toBeGreaterThanOrEqual(sheet.bleedX - 1e-9);
      expect(p.y).toBeGreaterThanOrEqual(sheet.bleedY);
    }
  });
});

describe('Synchronisation (A-B18-01)', () => {
  it('UT-B18-05 an album changed and an album deleted leave together: the same columns, never « erased »', () => {
    const changed = toRow({ id: 'album:1', schemaVersion: 2, updatedAt: 5 } as Album);
    const deleted = toDeletedRow({ ...changed, deleted: false, erased: false }, 3);
    expect(Object.keys(deleted).sort()).toEqual(Object.keys(changed).sort());
    // Always after the row online, even with a late clock
    expect(deleted).toMatchObject({ deleted: true, updated_at: 6 });
  });
});
