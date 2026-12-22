import type { SupabaseClient } from '@supabase/supabase-js';
import type { Album } from '../../src/albums/types';
import { resetAlbumsForTests, useAlbums } from '../../src/albums/store';
import { resetAccountForTests, setSessionForTests, useAccount } from '../../src/cloud/account';
import { setCloudForTests } from '../../src/cloud/client';
import type { RemoteAlbum } from '../../src/cloud/sync';
import {
  LocalFolderSource,
  type ReadOnlyDirectoryHandle,
} from '../../src/sources/LocalFolderSource';
import { getDb } from '../../src/storage/db';

// 2.0.0-beta.12 – suites de la fiche B11

const album = (id: string, updatedAt: number, title = id): Album =>
  ({
    id: `album:${id}`,
    schemaVersion: 2,
    title,
    format: 'square-30',
    createdAt: 1,
    updatedAt,
    items: [],
  }) as Album;
const row = (a: Album, deleted = false): RemoteAlbum => ({
  id: a.id,
  data: a,
  schema_version: 2,
  updated_at: a.updatedAt,
  deleted,
});
const store = () => useAlbums.getState();

beforeEach(() => resetAlbumsForTests());

it('UT-B12-02 a folder says whether it can be read at all (A-B11-02)', async () => {
  const handle = (values: () => AsyncIterable<never>) =>
    new LocalFolderSource('f', {
      kind: 'directory',
      name: 'Lab',
      values,
    } as unknown as ReadOnlyDirectoryHandle);
  expect(await handle(async function* () {}).reachable()).toBe(true);
  expect(
    await handle(() => {
      throw new DOMException('gone', 'NotFoundError');
    }).reachable(),
  ).toBe(false);
});

describe('Remettre une copie (A-B11-01)', () => {
  let rows: (RemoteAlbum & { user_id?: string })[];
  const T = Date.now() - 3600_000;
  const sync = () => useAccount.getState().syncNow();

  beforeEach(() => {
    rows = [];
    const empty = Promise.resolve({ data: [], error: null });
    setCloudForTests({
      from: (table: string) => ({
        select: () =>
          table === 'albums'
            ? Promise.resolve({ data: structuredClone(rows), error: null })
            : empty,
        upsert: async (sent: RemoteAlbum[]) => {
          for (const r of sent) rows = [...rows.filter((x) => x.id !== r.id), structuredClone(r)];
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient);
    setSessionForTests('u1');
  });
  afterEach(() => {
    resetAccountForTests();
    setCloudForTests(null);
  });

  it('UT-B12-03 an album deleted, then put back from an older copy, stays here and online', async () => {
    const copy = album('x', T);
    rows = [row(copy)];
    await sync();
    await store().remove('album:x');
    await sync();
    expect(rows[0]!.deleted).toBe(true);
    await store().restoreFromCopy([copy]);
    await sync();
    await sync();
    expect(rows.map((r) => [r.id, r.deleted])).toEqual([['album:x', false]]);
    expect(store().albums.map((a) => a.id)).toEqual(['album:x']);
    // Another deletion afterwards still counts
    await store().remove('album:x');
    await sync();
    await sync();
    expect(rows[0]!.deleted).toBe(true);
    expect(store().albums).toEqual([]);
  });

  it('UT-B12-04 a copy never replaces a more recent album online', async () => {
    rows = [row(album('x', T + 1000, 'Récent'))];
    await store().restoreFromCopy([album('x', T, 'Ancien')]);
    await sync();
    expect(store().albums.map((a) => a.title)).toEqual(['Récent']);
    expect((rows[0]!.data as Album).title).toBe('Récent');
  });

  it('UT-B12-05 erased for good, an album put back gets a new id; its trace online stays empty', async () => {
    rows = [{ ...row(album('x', T + 1000), true), data: {}, erased: true }];
    await store().restoreFromCopy([album('x', T, 'Noël')]);
    await sync();
    await sync();
    expect(store().albums.map((a) => a.title)).toEqual(['Noël']);
    const id = store().albums[0]!.id;
    expect(id).not.toBe('album:x');
    expect(rows.find((r) => r.id === 'album:x')).toMatchObject({ data: {}, erased: true });
    expect(rows.find((r) => r.id === id)).toMatchObject({ deleted: false });
    expect((await (await getDb()).getAll('albums')).map((a) => a.id)).toEqual([id]);
  });

  it('UT-B12-06 only a copy put back by the person wins over a deletion made elsewhere', async () => {
    rows = [row(album('x', T))];
    await sync();
    rows = [{ ...rows[0]!, deleted: true, updated_at: T + 5000 }];
    await sync();
    expect(store().albums).toEqual([]);
    expect(rows[0]!.deleted).toBe(true);
  });
});
