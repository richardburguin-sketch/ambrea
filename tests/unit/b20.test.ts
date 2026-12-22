import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Album } from '../../src/albums/types';
import { dropCopy, keepCopies, readCopy, waitingCopies } from '../../src/cloud/outbox';
import { waitingOf } from '../../src/cloud/SaveBanner';
import { autoFill, placePhoto } from '../../src/editor/layout';
import { BACK } from '../../src/editor/types';
import { exportWarnings } from '../../src/export/exportAlbum';
import { fingerprint } from '../../src/indexing/fingerprint';
import type { PhotoRecord } from '../../src/library/types';
import { setCopyStoreForTests, type CopyStore } from '../../src/sources/copyStore';
import {
  clearLiveSourcesForTests,
  registerSource,
  unregisterSource,
} from '../../src/sources/registry';

// Lot 2.0.0-beta.20 « photos d'un dossier du téléphone » (campagne TF-B20, A-B19-01)

const files = new Map<string, File>();
const store: CopyStore = {
  has: async (id, path) => files.has(`${id}|${path}`),
  put: async (id, path, file) => void files.set(`${id}|${path}`, file),
  get: async (id, path) => files.get(`${id}|${path}`) ?? null,
  async *list(id) {
    for (const [key, file] of files)
      if (key.startsWith(`${id}|`)) yield { path: key.slice(id.length + 1), file };
  },
  remove: async (id, path) => void files.delete(`${id}|${path}`),
  removeAll: async () => files.clear(),
};

const content = (n: number) => new File([`photo ${n}`], `IMG_${n}.jpg`, { type: 'image/jpeg' });
async function record(n: number, sourceId = 'folder:dcim'): Promise<PhotoRecord> {
  return {
    id: `${sourceId}|IMG_${n}.jpg`,
    sourceId,
    path: `IMG_${n}.jpg`,
    name: `IMG_${n}.jpg`,
    fingerprint: await fingerprint(content(n)),
    status: 'ok',
    takenAt: n,
    width: 4000,
    height: 3000,
  } as PhotoRecord;
}
let reads: string[] = [];

beforeEach(() => {
  files.clear();
  reads = [];
  setCopyStoreForTests(store);
  registerSource({
    id: 'folder:dcim',
    kind: 'local-folder',
    label: 'DCIM',
    listFiles: async function* () {},
    getFile: async (path) => {
      reads.push(path);
      return content(Number(/\d+/.exec(path)![0]));
    },
    hasReadAccess: async () => true,
    requestReadAccess: async () => true,
  });
});
afterEach(() => {
  setCopyStoreForTests(null);
  clearLiveSourcesForTests();
});

describe('Copies en attente (D-103)', () => {
  it('UT-B20-01 a photo is copied once, read again without its folder, and only by its account', async () => {
    const photos = [await record(1), await record(2)];
    await keepCopies('marie', photos, () => true);
    await keepCopies('marie', photos, () => true);
    expect(reads).toEqual(['IMG_1.jpg', 'IMG_2.jpg']);
    unregisterSource('folder:dcim');
    const waiting = await waitingCopies('marie');
    expect([...waiting.keys()]).toEqual(photos.map((p) => p.fingerprint));
    const file = await readCopy('marie', waiting.get(photos[0]!.fingerprint!)!);
    expect(await file!.text()).toBe('photo 1');
    expect((await waitingCopies('paul')).size).toBe(0);
    await dropCopy('marie', waiting.get(photos[0]!.fingerprint!)!);
    expect((await waitingCopies('marie')).size).toBe(1);
  });

  it('UT-B20-02 a copy cut halfway is deleted, never sent; signing out stops the copies; a full storage too', async () => {
    const [one, two] = [await record(1), await record(2)];
    files.set(`outbox:marie|${one.fingerprint}/IMG_1.jpg`, new File([], 'IMG_1.jpg'));
    expect(await readCopy('marie', `${one.fingerprint}/IMG_1.jpg`)).toBeNull();
    expect(files.size).toBe(0);
    await keepCopies('marie', [one, two], () => false);
    expect(files.size).toBe(0);
    setCopyStoreForTests({
      ...store,
      put: async () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
    });
    await expect(keepCopies('marie', [one, two], () => true)).resolves.toBeUndefined();
    expect(reads).toEqual(['IMG_1.jpg']);
  });
});

describe('Signaler au bon endroit (D-104)', () => {
  it('UT-B20-03 photos to save from here, photos on another device, and the export says so', async () => {
    const mine = await record(1);
    const cloudCopy = { ...(await record(2)), sourceId: 'cloud:albums' };
    const lost = 'c'.repeat(64);
    const album = {
      items: [mine.fingerprint!, cloudCopy.fingerprint!, lost].map((fp) => ({
        fingerprint: fp,
        photoId: 'x',
        addedAt: 1,
      })),
    };
    const photos = [mine, cloudCopy];
    expect(waitingOf(album, null, photos)).toEqual({ here: [], elsewhere: 0 });
    expect(waitingOf(album, new Set([mine.fingerprint!, lost]), photos)).toEqual({
      here: [mine],
      elsewhere: 1,
    });

    let layout = autoFill([{ fingerprint: lost, takenAt: 1 }]);
    layout = placePhoto(layout, BACK, 0, lost);
    const warnings = exportWarnings({ format: 'square-30', layout } as Album, new Map());
    expect(warnings.items.filter((i) => i.kind === 'missing').map((i) => i.page)).toEqual([
      0,
      BACK,
    ]);
  });
});
