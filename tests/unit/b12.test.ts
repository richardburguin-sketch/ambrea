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
  const file = { kind: 'file', name: 'a.jpg' } as never;
  expect(
    await handle(async function* () {
      yield file;
    }).reachable(),
  ).toBe(true);
  // An empty folder where the drive was
  expect(await handle(async function* () {}).reachable()).toBe(false);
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

  // Relecture de la PR #63
  it('UT-B12-07 the version deleted comes back when it is more recent than the copy', async () => {
    const recent = album('x', T + 1000, 'Récent');
    rows = [{ ...row(recent), deleted: true, updated_at: T + 5000 }];
    await store().restoreFromCopy([album('x', T, 'Ancien')]);
    await sync();
    expect(store().albums.map((a) => a.title)).toEqual(['Récent']);
    expect(rows[0]).toMatchObject({ deleted: false, data: { title: 'Récent' } });
  });

  it('UT-B12-08 a deletion made elsewhere after the copy was put back counts', async () => {
    // Never online before: sent by the first sync, whose note is then done with
    await store().restoreFromCopy([album('x', T)]);
    await sync();
    rows = [{ ...rows[0]!, deleted: true, updated_at: Date.now() + 1000 }];
    await sync();
    expect(store().albums).toEqual([]);
    // Put back offline, deleted elsewhere before this device is online again
    await store().restoreFromCopy([album('y', T)]);
    rows = [{ ...row(album('y', T)), deleted: true, updated_at: Date.now() + 1000 }];
    await sync();
    expect(store().albums).toEqual([]);
    expect(rows[0]!.deleted).toBe(true);
  });

  it('UT-B12-09 put back while still here, but already deleted elsewhere: it stays', async () => {
    rows = [row(album('x', T))];
    await sync();
    rows = [{ ...rows[0]!, deleted: true, updated_at: T + 5000 }];
    expect(await store().restoreFromCopy([album('x', T)])).toBe(0);
    await sync();
    await sync();
    expect(store().albums.map((a) => a.id)).toEqual(['album:x']);
    expect(rows[0]!.deleted).toBe(false);
  });

  it('UT-B12-10 an album written since by another tab is not dropped', async () => {
    await store().importAlbums([album('x', T)]);
    await (await getDb()).put('albums', album('x', T + 9000, 'Remis'));
    await store().drop('album:x', T + 5000);
    expect(store().albums.map((a) => a.title)).toEqual(['Remis']);
    await store().drop('album:x', T + 10_000);
    expect(store().albums).toEqual([]);
    expect(await (await getDb()).getAll('albums')).toEqual([]);
  });
});
