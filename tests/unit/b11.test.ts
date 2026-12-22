import type { SupabaseClient } from '@supabase/supabase-js';
import type { Album } from '../../src/albums/types';
import { resetAlbumsForTests, useAlbums } from '../../src/albums/store';
import { resetAccountForTests, setSessionForTests, useAccount } from '../../src/cloud/account';
import { setCloudForTests } from '../../src/cloud/client';
import { planSync, type RemoteAlbum } from '../../src/cloud/sync';
import { getDb } from '../../src/storage/db';

// 2.0.0-beta.11 – anomalies de la recette des beta.9 et beta.10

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
const row = (a: Album, updatedAt = a.updatedAt): RemoteAlbum => ({
  id: a.id,
  data: a,
  schema_version: 2,
  updated_at: updatedAt,
  deleted: false,
});
const store = () => useAlbums.getState();

beforeEach(() => resetAlbumsForTests());

describe('Deux onglets sur le même appareil (A-B10-02)', () => {
  it('UT-B11-01 an album online and absent here is downloaded, whatever the last sync', () => {
    const plan = planSync([], [row(album('x', 10))], new Map(), 1000);
    expect(plan.markDeleted).toEqual([]);
    expect(plan.pull.map((a) => a.id)).toEqual(['album:x']);
  });

  it('UT-B11-02 a deletion by the person is noted with it; a deletion from elsewhere is not', async () => {
    await store().importAlbums([album('mine', 10), album('elsewhere', 20)]);
    await store().remove('album:mine');
    await store().drop('album:elsewhere');
    expect(await store().refresh()).toEqual(
      new Map([['album:mine', { version: 10, when: expect.any(Number) }]]),
    );
    expect(await (await getDb()).getAll('albums')).toEqual([]);
  });

  it('UT-B11-03 refresh takes what another tab made, changed or deleted, and keeps what is newer here', async () => {
    await store().importAlbums([album('changed', 10), album('newer-here', 10), album('gone', 10)]);
    const db = await getDb();
    // The other tab writes in the same database, not in this tab's memory
    await db.put('albums', album('made', 30));
    await db.put('albums', album('changed', 40, 'Changé'));
    await db.put('albums', album('newer-here', 5, 'Ancien'));
    await db.delete('albums', 'album:gone');
    await db.put('syncMemory', { userId: 'removed:album:gone', ids: ['album:gone'], at: 10 });
    await store().refresh();
    expect(
      store()
        .albums.map((a) => a.title)
        .sort(),
    ).toEqual(['Changé', 'made', 'newer-here']);
  });

  it('UT-B11-04 an album brought back is no longer a deletion to send', async () => {
    await store().importAlbums([album('x', 10)]);
    await store().remove('album:x');
    await store().importAlbums([album('x', 20)]);
    expect(await store().refresh()).toEqual(new Map());
    expect(store().albums).toHaveLength(1);
  });

  it('UT-B11-05 once the deletion is known online, its note is forgotten', async () => {
    await store().importAlbums([album('x', 10)]);
    await store().remove('album:x');
    await store().forgetRemovals(await store().refresh());
    expect(await store().refresh()).toEqual(new Map());
  });
});

describe('Relecture sans fin (A-B10-04)', () => {
  it('UT-B11-06 a row dated after the album it holds is not pulled again, and can still be deleted', () => {
    const mine = album('x', 10);
    const online = row(mine, 60);
    expect(planSync([mine], [online], new Map(), 60)).toEqual({
      pull: [],
      push: [],
      removeHere: [],
      markDeleted: [],
    });
    const deleted = planSync([], [online], new Map([['album:x', { version: 10, when: 70 }]]), 60);
    expect(deleted.markDeleted).toEqual(['album:x']);
  });

  it('UT-B11-07 importing nothing new does not wake the screens nor the sync', async () => {
    await store().importAlbums([album('x', 10)]);
    const before = store().albums;
    expect(await store().importAlbums([album('x', 10)])).toBe(0);
    expect(store().albums).toBe(before);
  });
});

// Relecture de la PR #61 : la vraie synchronisation, contre un service simulé
describe('Suppressions et synchronisation (relecture de la PR #61)', () => {
  let rows: (RemoteAlbum & { user_id?: string })[];
  /** Runs while the albums are being sent */
  let onSend: (() => Promise<void>) | null;
  const T = Date.now() - 3600_000;
  const online = () => rows.map((r) => [r.id, r.deleted]);
  const sync = () => useAccount.getState().syncNow();

  beforeEach(() => {
    rows = [];
    onSend = null;
    const empty = Promise.resolve({ data: [], error: null });
    setCloudForTests({
      from: (table: string) => ({
        select: () =>
          table === 'albums'
            ? Promise.resolve({ data: structuredClone(rows), error: null })
            : empty,
        upsert: async (sent: RemoteAlbum[]) => {
          const during = onSend;
          onSend = null;
          await during?.();
          for (const r of sent) rows = [...rows.filter((x) => x.id !== r.id), structuredClone(r)];
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient);
    setSessionForTests('u1');
  });
  afterEach(() => {
    vi.restoreAllMocks();
    resetAccountForTests();
    setCloudForTests(null);
  });

  it('UT-B11-08 late clock: a deletion is always dated after the album it deletes', async () => {
    rows = [row(album('x', T))];
    await sync();
    vi.spyOn(Date, 'now').mockReturnValue(T - 300_000);
    await store().remove('album:x');
    await sync();
    expect(rows[0]!.deleted).toBe(true);
    expect(rows[0]!.updated_at).toBeGreaterThan(T);
    // The other device, still holding it, removes it and does not send it back
    expect(planSync([album('x', T)], rows, new Map()).removeHere).toEqual(['album:x']);
  });

  it('UT-B11-09 late clock: a change is always dated after the version it changes', async () => {
    await store().importAlbums([album('x', T)]);
    vi.spyOn(Date, 'now').mockReturnValue(T - 300_000);
    await store().rename('album:x', 'Renommé');
    expect(store().albums[0]!.updatedAt).toBeGreaterThan(T);
  });

  it('UT-B11-10 deleted offline, changed elsewhere since: the change wins when both come back', async () => {
    rows = [row(album('x', T))];
    await sync();
    const deletedAt = Date.now();
    await store().remove('album:x');
    vi.spyOn(Date, 'now').mockReturnValue(deletedAt + 7200_000);
    await sync();
    expect(rows[0]!.updated_at).toBeLessThan(deletedAt + 60_000);
    const elsewhere = album('x', deletedAt + 3600_000, 'Changé ailleurs');
    expect(planSync([elsewhere], rows, new Map()).push).toEqual([elsewhere]);
  });

  it('UT-B11-11 a deletion made while the albums are being sent is not forgotten', async () => {
    rows = [{ ...row(album('x', T)), deleted: true }];
    await store().importAlbums([album('x', T + 10)]);
    onSend = () => store().remove('album:x');
    await sync();
    await sync();
    await sync();
    expect(online()).toEqual([['album:x', true]]);
    expect(store().albums).toEqual([]);
  });

  it('UT-B11-12 deleted in one tab, then changed in another: the album is kept', async () => {
    rows = [row(album('x', T))];
    await sync();
    const otherTab = store().albums;
    await store().remove('album:x');
    useAlbums.setState({ albums: otherTab });
    await store().rename('album:x', 'Changé dans l’autre onglet');
    // Back in the tab that deleted it
    useAlbums.setState({ albums: [] });
    await sync();
    await sync();
    expect(online()).toEqual([['album:x', false]]);
    expect(store().albums.map((a) => a.title)).toEqual(['Changé dans l’autre onglet']);
  });

  it('UT-B11-13 a reading of the database under way does not undo a deletion', async () => {
    await store().importAlbums([album('x', T)]);
    const reading = store().refresh();
    const removal = store().remove('album:x');
    await Promise.all([reading, removal]);
    expect(store().albums).toEqual([]);
  });
});
