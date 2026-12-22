import type { Album } from '../../src/albums/types';
import { resetAlbumsForTests, useAlbums } from '../../src/albums/store';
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
    expect(await store().refresh()).toEqual(new Map([['album:mine', 10]]));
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
    await store().forgetRemovals(['album:x']);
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
    const deleted = planSync([], [online], new Map([['album:x', 10]]), 60);
    expect(deleted.markDeleted).toEqual(['album:x']);
  });

  it('UT-B11-07 importing nothing new does not wake the screens nor the sync', async () => {
    await store().importAlbums([album('x', 10)]);
    const before = store().albums;
    expect(await store().importAlbums([album('x', 10)])).toBe(0);
    expect(store().albums).toBe(before);
  });
});
