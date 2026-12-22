import { describe, expect, it } from 'vitest';
import { autoFill, backOf, placePhoto, withBack, type FillPhoto } from '../../src/editor/layout';
import { BACK } from '../../src/editor/types';

const photo = (n: number, favorite = false): FillPhoto => ({
  fingerprint: `sha256:${n}`,
  takenAt: n,
  favorite,
});
const back = (photos: FillPhoto[], current?: Parameters<typeof withBack>[2]) => {
  const layout = withBack(autoFill(photos), photos, current);
  return {
    front: layout.pages[0]!.slots[0]?.fingerprint,
    back: backOf(layout).slots[0]?.fingerprint,
    layout,
  };
};

describe('A photo on the back cover with the automatic layout (EV-131)', () => {
  // UT-B21-01
  it('takes a favourite that is not on the cover, else the last photo, else nothing', () => {
    const two = back([photo(1), photo(2, true), photo(3, true), photo(4)]);
    expect(['sha256:2', 'sha256:3']).toContain(two.back);
    expect(two.back).not.toBe(two.front);

    const one = back([photo(1), photo(2, true), photo(3), photo(4)]);
    expect(one.front).toBe('sha256:2');
    expect(one.back).toBe('sha256:4');

    const none = back([photo(3), photo(1), photo(2)]);
    expect(none.back).not.toBe(none.front);
    expect(none.back).toBeDefined();

    expect(back([photo(1)]).back).toBeUndefined();
  });

  // UT-B21-01
  it('never changes a back cover made by hand, even emptied', () => {
    const photos = [photo(1), photo(2, true), photo(3, true)];
    const byHand = placePhoto(autoFill(photos), BACK, 0, 'sha256:1').back!;
    expect(back(photos, byHand).layout.back).toBe(byHand);
    // Its photo is now on the cover: not twice
    const { front } = back(photos);
    const same = placePhoto(autoFill(photos), BACK, 0, front!).back!;
    expect(back(photos, same).back).not.toBe(front);
  });
});
