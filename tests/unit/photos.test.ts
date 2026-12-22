import { pages } from '../service';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Album } from '../../src/albums/types';
import {
  albumFingerprints,
  MAX_FILE_BYTES,
  sendable,
  BUCKET,
  CLOUD_SOURCE_ID,
  cloudRecord,
  detachCloudSource,
  missingPhotos,
  planPhotos,
  StorageFullError,
  syncPhotos,
  type RemotePhoto,
} from '../../src/cloud/photos';
import { shownState } from '../../src/cloud/CloudStatus';
import { fingerprint } from '../../src/indexing/fingerprint';
import { resetLibraryForTests, useLibrary } from '../../src/library/store';
import type { PhotoRecord } from '../../src/library/types';
import { readAnyCopy, readPhoto } from '../../src/sources/readPhoto';
import type { PhotoSource } from '../../src/sources/PhotoSource';
import { clearLiveSourcesForTests, liveSource, registerSource } from '../../src/sources/registry';
import { getDb } from '../../src/storage/db';

// Lot 2.0.0-beta.5 « stockage » (campagne TF-B5, D-54, D-62 à D-65)

const FP = (n: number) => n.toString(16).padStart(64, 'a');
const album = (fps: string[], pages: string[] = []): Album =>
  ({
    id: 'album:x',
    schemaVersion: 2,
    title: 'x',
    format: 'square-30',
    createdAt: 1,
    updatedAt: 1,
    items: fps.map((fingerprint) => ({ fingerprint, addedAt: 1 })),
    layout: {
      pages: [{ template: 't', slots: pages.map((fingerprint) => ({ fingerprint })), texts: [] }],
    },
  }) as unknown as Album;
const remote = (fp: string, size = 1000): RemotePhoto => ({
  fingerprint: fp,
  size,
  name: `${fp.slice(-4)}.jpg`,
  mime: 'image/jpeg',
  width: 400,
  height: 300,
  orientation: 1,
  taken_at: 1_700_000_000_000,
  date_estimated: false,
});
const localPhoto = (fp: string, sourceId = 'folder:1'): PhotoRecord =>
  ({
    ...cloudRecord(remote(fp)),
    id: `${sourceId}|${fp}.jpg`,
    sourceId,
    path: `${fp}.jpg`,
  }) as PhotoRecord;

afterEach(() => {
  resetLibraryForTests();
  clearLiveSourcesForTests();
});

describe('Ce qu’on envoie, retire, récupère (UT-B5-01)', () => {
  it('UT-B5-01 sends what albums use, removes what no album uses, fetches what is missing here', () => {
    const a = FP(1);
    const b = FP(2);
    const c = FP(3);
    const d = FP(4);
    const e = FP(5);
    // Album photos and pages, rows from online read defensively
    expect(
      albumFingerprints([album([a], [b]), { items: [{ fingerprint: '<x>' }] } as never]),
    ).toEqual(new Set([a, b]));
    const plan = planPhotos({
      // a, b in an album shown here; c only in an album deleted but kept online (D-41, D-64)
      referenced: new Set([a, b, c, e]),
      active: new Set([a, b, e]),
      stored: [remote(b), remote(c), remote(d), remote(e)],
      here: new Set([a]),
      fromCloud: new Set([d]),
    });
    expect(plan.upload).toEqual([a]); // in an album, here, not stored yet (D-63, D-65)
    expect(plan.remove).toEqual([d]); // stored, no album at all (D-64); c stays
    expect(plan.fetch.map((r) => r.fingerprint).sort()).toEqual([b, e].sort());
    expect(plan.forget).toEqual([d]); // no longer stored
    // A photo found again on this device: the one from the storage is forgotten here
    expect(
      planPhotos({
        referenced: new Set([a]),
        active: new Set([a]),
        stored: [remote(a)],
        here: new Set([a]),
        fromCloud: new Set([a]),
      }),
    ).toMatchObject({ upload: [], fetch: [], forget: [a] });
  });
});

/** The service, answered here: what is asked, and what comes back */
function fakeService(stored: RemotePhoto[], options: { full?: boolean } = {}) {
  const calls: string[] = [];
  const files = new Map<string, Blob>();
  const client = {
    from: () => ({
      select: () => pages(stored),
      insert: async (row: RemotePhoto) => {
        calls.push(`insert:${row.fingerprint}`);
        return { error: null };
      },
      delete: () => ({
        in: async (_: string, fps: string[]) => {
          calls.push(`delete:${fps.join(',')}`);
          return { error: null };
        },
      }),
    }),
    storage: {
      from: (bucket: string) => {
        expect(bucket).toBe(BUCKET);
        return {
          upload: async (path: string, body: Blob) => {
            if (options.full) return { error: { statusCode: '413', message: 'Payload too large' } };
            calls.push(`upload:${path}`);
            files.set(path, body);
            return { error: null };
          },
          remove: async (paths: string[]) => {
            calls.push(`remove:${paths.join(',')}`);
            return { error: null };
          },
          download: async (path: string) => ({
            data: new Blob([`thumb ${path}`], { type: 'image/jpeg' }),
          }),
        };
      },
    },
  } as unknown as SupabaseClient;
  return { client, calls, files };
}

function folderSource(fp: string): PhotoSource {
  return {
    id: 'folder:1',
    kind: 'local-folder',
    label: 'Photos',
    listFiles: async function* () {},
    getFile: async () => new File(['original bytes'], `${fp}.jpg`, { type: 'image/jpeg' }),
    hasReadAccess: async () => true,
    requestReadAccess: async () => true,
  };
}

describe('Envoi et récupération (UT-B5-02)', () => {
  it('UT-B5-02 sends the original and its thumbnail, then the row; fetches the photos missing here; a full storage says so', async () => {
    const mine = await fingerprint(new Blob(['original bytes']));
    const theirs = FP(2);
    const old = FP(3);
    const db = await getDb();
    await db.put('thumbnails', {
      id: localPhoto(mine).id,
      blob: new Blob(['t'], { type: 'image/jpeg' }),
    });
    registerSource(folderSource(mine));
    useLibrary.setState({ photos: [localPhoto(mine)] });
    const left: number[] = [];
    const service = fakeService([remote(theirs, 2000), remote(old, 5000)]);

    const result = await syncPhotos({
      client: service.client,
      userId: 'u1',
      localAlbums: [album([mine, theirs])],
      remoteAlbums: [],
      alive: () => true,
      onLeft: (n) => left.push(n),
    });
    expect(service.calls).toEqual([
      `remove:u1/${old},u1/${old}.thumb`,
      `delete:${old}`,
      `upload:u1/${mine}`,
      `upload:u1/${mine}.thumb`,
      `insert:${mine}`,
    ]);
    expect(left).toEqual([1, 0, 0]);
    // The photo from the other device is here, under « Photos de vos albums », with its thumbnail
    const fetched = useLibrary.getState().photos.find((p) => p.fingerprint === theirs)!;
    expect(fetched).toMatchObject({ sourceId: CLOUD_SOURCE_ID, path: theirs, status: 'ok' });
    expect(await db.get('thumbnails', fetched.id)).toBeDefined();
    expect(result.usedBytes).toBe(2000 + 'original bytes'.length);

    // Storage full: told as such, nothing changes here
    const full = fakeService([], { full: true });
    useLibrary.setState({ photos: [localPhoto(mine)] });
    await expect(
      syncPhotos({
        client: full.client,
        userId: 'u1',
        localAlbums: [album([mine])],
        remoteAlbums: [],
        alive: () => true,
        onLeft: () => {},
      }),
    ).rejects.toBeInstanceOf(StorageFullError);
    expect(useLibrary.getState().photos.map((p) => p.id)).toEqual([localPhoto(mine).id]);
  });

  it('UT-B5-05 (review of PR #50) a file the storage would refuse stays here, and the queue goes on; a photo just put in an album elsewhere is not removed', async () => {
    expect(sendable({ size: 1000, type: 'image/jpeg' })).toBe(true);
    expect(sendable({ size: MAX_FILE_BYTES + 1, type: 'image/jpeg' })).toBe(false);
    expect(sendable({ size: 1000, type: 'video/mp4' })).toBe(false);
    const old = FP(3);
    const service = fakeService([remote(old)]);
    await syncPhotos({
      client: service.client,
      userId: 'u1',
      localAlbums: [],
      remoteAlbums: [],
      // Read again just before removing: another device has put it in an album meanwhile
      readRemoteAlbums: async () => [{ data: album([old]) }],
      alive: () => true,
      onLeft: () => {},
    });
    expect(service.calls).toEqual([]);
  });

  it('UT-B15-09 many photos are removed a few at a time (review of PR #67)', async () => {
    const service = fakeService(Array.from({ length: 120 }, (_, i) => remote(FP(i + 1))));
    await syncPhotos({
      client: service.client,
      userId: 'u1',
      localAlbums: [],
      remoteAlbums: [],
      alive: () => true,
      onLeft: () => {},
    });
    const deleted = service.calls.filter((c) => c.startsWith('delete:'));
    expect(deleted.map((c) => c.split(',').length)).toEqual([50, 50, 20]);
  });

  it('UT-B5-03 signed out, the photos from the storage and their thumbnails leave the device; the others stay', async () => {
    const mine = FP(1);
    const theirs = FP(2);
    await useLibrary
      .getState()
      .putCloudPhotos([{ record: cloudRecord(remote(theirs)), thumbnail: new Blob(['t']) }]);
    useLibrary.setState((s) => ({ photos: [...s.photos, localPhoto(mine)] }));
    await detachCloudSource();
    expect(liveSource(CLOUD_SOURCE_ID)).toBeUndefined();
    expect(useLibrary.getState().photos.map((p) => p.fingerprint)).toEqual([mine]);
    expect(await (await getDb()).get('thumbnails', `${CLOUD_SOURCE_ID}|${theirs}`)).toBeUndefined();
  });
});

describe('Photos à compléter (A-B-01)', () => {
  it('UT-B9-06 counts the photos of the albums that are not online, and why', () => {
    const [a, b, c, d] = [FP(1), FP(2), FP(3), FP(4)];
    registerSource({ id: 'folder:live' } as PhotoSource);
    const missing = missingPhotos({
      wanted: new Set([a, b, c, d]),
      online: new Set([a]),
      photos: [
        localPhoto(b, 'folder:lab'), // folder known, access to give again
        localPhoto(c, 'folder:live'), // readable but refused (too big, not a photo)
      ],
      sourceLabel: (id) => (id === 'folder:lab' ? 'Lab' : id),
    });
    expect(missing).toEqual({
      total: 3,
      access: [{ sourceId: 'folder:lab', label: 'Lab', count: 1 }],
      unplugged: [],
      other: 2, // c (kept here only) and d (no longer on this device)
    });
    // Everything online: nothing to complete
    expect(
      missingPhotos({ wanted: new Set([a]), online: new Set([a]), photos: [], sourceLabel: String })
        .total,
    ).toBe(0);
  });

  it('UT-B12-01 a drive unplugged is told apart from a photo gone, and asked once per round (A-B11-02)', async () => {
    const a = await fingerprint(new Blob(['a']));
    const b = await fingerprint(new Blob(['b']));
    const gone = FP(3);
    let asked = 0;
    let plugged = false;
    registerSource({
      ...folderSource(a),
      id: 'folder:lab',
      getFile: async (path: string) =>
        plugged ? new File([path.startsWith(a) ? 'a' : 'b'], path, { type: 'image/jpeg' }) : null,
      reachable: async () => {
        asked++;
        return plugged;
      },
    });
    // Another folder, readable, where one photo was deleted
    registerSource({
      ...folderSource(gone),
      getFile: async () => null,
      reachable: async () => true,
    });
    useLibrary.setState({
      photos: [localPhoto(a, 'folder:lab'), localPhoto(b, 'folder:lab'), localPhoto(gone)],
      sources: [{ id: 'folder:lab', kind: 'local-folder', label: 'Lab', createdAt: 1 }],
    });
    const round = () =>
      syncPhotos({
        client: fakeService([]).client,
        userId: 'u1',
        localAlbums: [album([a, b, gone])],
        remoteAlbums: [],
        alive: () => true,
        onLeft: () => undefined,
      });
    expect((await round()).missing).toEqual({
      total: 3,
      access: [],
      unplugged: [{ sourceId: 'folder:lab', label: 'Lab', count: 2 }],
      other: 1,
    });
    expect(asked).toBe(1);
    // Plugged in again: the next round sends them
    plugged = true;
    expect((await round()).missing).toEqual({ total: 1, access: [], unplugged: [], other: 1 });
  });

  it('UT-B13-01, 03 another USB key with a photo at the same path: never sent; the same photo in a second folder is (A-B12-04, A-B12-01)', async () => {
    const mine = await fingerprint(new Blob(['my photo']));
    registerSource({
      ...folderSource(mine),
      getFile: async (path: string) => new File(['a stranger'], path, { type: 'image/jpeg' }),
    });
    useLibrary.setState({ photos: [localPhoto(mine)] });
    const round = async () => {
      const service = fakeService([]);
      const { missing } = await syncPhotos({
        client: service.client,
        userId: 'u1',
        localAlbums: [album([mine])],
        remoteAlbums: [],
        alive: () => true,
        onLeft: () => undefined,
      });
      return { missing, ...service };
    };
    const first = await round();
    expect(first.calls).toEqual([]);
    expect(first.missing).toMatchObject({ total: 1, other: 1 });

    // The key added again under another letter: the photo leaves from there, itself
    registerSource({
      ...folderSource(mine),
      id: 'folder:2',
      getFile: async (path: string) => new File(['my photo'], path, { type: 'image/jpeg' }),
    });
    useLibrary.setState({ photos: [localPhoto(mine), localPhoto(mine, 'folder:2')] });
    const second = await round();
    expect(second.missing.total).toBe(0);
    expect(await second.files.get(`u1/${mine}`)!.text()).toBe('my photo');

    // And from there too while the first drive is unplugged
    registerSource({ ...folderSource(mine), reachable: async () => false });
    expect((await round()).missing.total).toBe(0);
  });

  it('UT-B13-02 the file read for printing or for the large view is the right photo, or none', async () => {
    const mine = await fingerprint(new Blob(['original bytes']));
    const source = folderSource(mine);
    expect(await (await readPhoto(localPhoto(mine), source))!.text()).toBe('original bytes');
    expect(await readPhoto(localPhoto(FP(9)), source)).toBeNull();
    expect(await readPhoto(localPhoto(mine), undefined)).toBeNull();
    // Unplugged while being read: no file, never an error (review of PR #65)
    const cut = { ...source, getFile: () => Promise.reject(new Error('unplugged')) };
    expect(await readPhoto(localPhoto(mine), cut)).toBeNull();
    // Printing takes any other place where the right photo is
    registerSource({ ...cut, id: 'folder:1' });
    registerSource({ ...source, id: 'folder:2' });
    const copies = [localPhoto(mine), localPhoto(mine, 'folder:2')];
    expect(await (await readAnyCopy(copies[0]!, copies))!.text()).toBe('original bytes');
  });

  it('UT-B15-07 a drive unplugged while its photos are being sent is named at once (A-B12-03)', async () => {
    const [a, b] = [await fingerprint(new Blob(['a'])), await fingerprint(new Blob(['b']))];
    let plugged = true;
    registerSource({
      ...folderSource(a),
      id: 'folder:lab',
      getFile: async (path: string) => {
        if (!plugged) return null;
        plugged = false;
        return new File([path.startsWith(a) ? 'a' : 'b'], path, { type: 'image/jpeg' });
      },
      reachable: async () => plugged,
    });
    useLibrary.setState({
      photos: [localPhoto(a, 'folder:lab'), localPhoto(b, 'folder:lab')],
      sources: [{ id: 'folder:lab', kind: 'local-folder', label: 'Lab', createdAt: 1 }],
    });
    const { missing } = await syncPhotos({
      client: fakeService([]).client,
      userId: 'u1',
      localAlbums: [album([a, b])],
      remoteAlbums: [],
      alive: () => true,
      onLeft: () => undefined,
    });
    expect(missing).toMatchObject({ total: 1, unplugged: [{ label: 'Lab', count: 1 }], other: 0 });
  });

  it('UT-B12-11 access lapsed meanwhile: « Réautoriser », not « branchez-le »', async () => {
    registerSource({
      ...folderSource(FP(1)),
      id: 'folder:lab',
      getFile: async () => null,
      reachable: async () => false,
      hasReadAccess: async () => false,
    });
    useLibrary.setState({ photos: [localPhoto(FP(1), 'folder:lab')] });
    const { missing } = await syncPhotos({
      client: fakeService([]).client,
      userId: 'u1',
      localAlbums: [album([FP(1)])],
      remoteAlbums: [],
      alive: () => true,
      onLeft: () => undefined,
    });
    expect(missing.unplugged).toEqual([]);
    expect(missing.access.map((f) => f.sourceId)).toEqual(['folder:lab']);
  });

  it('UT-B9-07 the cloud only says « saved » when nothing is missing', () => {
    const none = { total: 0, access: [], unplugged: [], other: 0 };
    const some = { total: 2, access: [], unplugged: [], other: 2 };
    expect(shownState('saved', 1, { left: 0, storage: 'ok', missing: none })).toBe('saved');
    expect(shownState('saved', 1, { left: 0, storage: 'ok', missing: some })).toBe('incomplete');
    // Sending in progress or offline still show first
    expect(shownState('saved', 1, { left: 3, storage: 'ok', missing: some })).toBe('saving');
    expect(shownState('offline', 1, { left: 0, storage: 'ok', missing: some })).toBe('offline');
  });
});
