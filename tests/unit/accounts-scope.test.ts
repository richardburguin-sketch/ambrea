import { pages } from '../service';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Album } from '../../src/albums/types';
import { syncPhotos } from '../../src/cloud/photos';
import { readKnown, writeKnown } from '../../src/cloud/account';
import { planSync, type RemoteAlbum } from '../../src/cloud/sync';
import {
  closeDbForTests,
  dataBelongsTo,
  getDb,
  OWNER_KEY,
  openAccountData,
} from '../../src/storage/db';

// Correctif 2.0.0-beta.9, A-B-04: the local data is kept per account (confidentiality)

const album = (id: string, title: string): Album =>
  ({
    id,
    schemaVersion: 2,
    title,
    format: 'square-30',
    createdAt: 1,
    updatedAt: 1,
    items: [{ fingerprint: 'a'.repeat(64), addedAt: 1 }],
  }) as unknown as Album;

afterEach(() => localStorage.clear());

const titles = async () => (await (await getDb()).getAll('albums')).map((a) => a.title);

describe('Données locales par compte (A-B-04)', () => {
  it('UT-B9-01 the database from before accounts goes to the first account, and only to it', async () => {
    await (await getDb()).put('albums', album('album:1', 'Album de Marie'));
    await openAccountData('marie');
    expect(await titles()).toEqual(['Album de Marie']);

    // Another account on the same device: its own, empty database; nothing of Marie's is seen
    expect(await openAccountData('paul')).toBe(true);
    expect(await titles()).toEqual([]);
    await (await getDb()).put('albums', album('album:2', 'Album de Paul'));
    expect(await titles()).toEqual(['Album de Paul']);

    // Back to Marie: everything is still there, nothing was lost or mixed
    await openAccountData('marie');
    expect(await titles()).toEqual(['Album de Marie']);
    await openAccountData('paul');
    expect(await titles()).toEqual(['Album de Paul']);
  });

  it('UT-B9-02 signed out after the first account: an empty database, the albums stay for their owner', async () => {
    await (await getDb()).put('albums', album('album:1', 'Album de Marie'));
    await openAccountData('marie');
    expect(await openAccountData(null)).toBe(true);
    expect(await titles()).toEqual([]);
    expect(localStorage.getItem(OWNER_KEY)).toBe('marie');
    await openAccountData('marie');
    expect(await titles()).toEqual(['Album de Marie']);
  });

  it('UT-B9-03 the account that already saved albums from this device takes the old database, whoever signs in first', async () => {
    localStorage.setItem(
      'ambrea.cloud.known',
      JSON.stringify({ marie: { ids: ['album:1'], at: 1 }, recette: { ids: [], at: 1 } }),
    );
    await (await getDb()).put('albums', album('album:1', 'Album de Marie'));
    await openAccountData('recette');
    expect(await titles()).toEqual([]);
    await openAccountData('marie');
    expect(await titles()).toEqual(['Album de Marie']);
  });

  it('UT-B9-04 a guard refuses anything that is not the open account’s', async () => {
    await openAccountData('marie');
    expect(dataBelongsTo('marie')).toBe(true);
    expect(dataBelongsTo('paul')).toBe(false);
    await openAccountData('paul');
    expect(dataBelongsTo('marie')).toBe(false);
    await openAccountData(null);
    expect(dataBelongsTo('paul')).toBe(false);
  });

  it('UT-B9-05 no photo is sent to the storage of an account whose data is not open', async () => {
    await openAccountData('marie');
    const calls: string[] = [];
    const client = {
      from: () => ({ select: () => (calls.push('select'), pages([])) }),
      storage: { from: () => ({ upload: async () => (calls.push('upload'), { error: null }) }) },
    } as unknown as SupabaseClient;
    await expect(
      syncPhotos({
        client,
        userId: 'paul',
        localAlbums: [album('album:1', 'x')],
        remoteAlbums: [],
        alive: () => true,
        onLeft: () => undefined,
      }),
    ).rejects.toThrow(/another account/);
    expect(calls).toEqual([]);
  });
});

// Correctif 2.0.0-beta.10, A-B9-01: the sync memory belongs to the local database, not the account
describe('Mémoire de synchronisation par base locale (A-B9-01)', () => {
  const remoteRow = (id: string, updatedAt: number): RemoteAlbum => ({
    id,
    data: album(id, id),
    schema_version: 2,
    updated_at: updatedAt,
    deleted: false,
  });

  it('UT-B10-01 the original database keeps its owner’s memory, any other database starts empty', async () => {
    localStorage.setItem(
      'ambrea.cloud.known',
      JSON.stringify({ marie: { ids: ['album:1'], at: 5 } }),
    );
    await openAccountData('marie');
    expect(await readKnown('marie')).toEqual({ ids: ['album:1'], at: 5 });
    await openAccountData('paul');
    expect(await readKnown('paul')).toEqual({ ids: [], at: 0 });
  });

  it('UT-B10-05 a recreated original database has no memory once the first sync moved it into the database', async () => {
    localStorage.setItem(
      'ambrea.cloud.known',
      JSON.stringify({ marie: { ids: ['album:1'], at: 5 } }),
    );
    await openAccountData('marie');
    await writeKnown('marie', { ids: ['album:1', 'album:2'], at: 8 });
    expect(await readKnown('marie')).toEqual({ ids: ['album:1', 'album:2'], at: 8 });
    // The browser loses the database (memory included): nothing of the old memory comes back
    await closeDbForTests();
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase('albums-photo');
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
    localStorage.setItem(OWNER_KEY, 'marie');
    await openAccountData('marie');
    expect(await readKnown('marie')).toEqual({ ids: [], at: 0 });
  });

  it('UT-B10-02 an account that had synced, now on a brand new database, remembers nothing', async () => {
    // The case of 21/12: recette had synced, Marie owns the old database, recette has a new one
    localStorage.setItem(
      'ambrea.cloud.known',
      JSON.stringify({
        marie: { ids: ['album:1'], at: 5 },
        recette: { ids: ['album:recette'], at: 7 },
      }),
    );
    localStorage.setItem(OWNER_KEY, 'marie');
    await openAccountData('recette');
    expect(await readKnown('recette')).toEqual({ ids: [], at: 0 });
    await writeKnown('recette', { ids: ['album:recette'], at: 9 });
    expect((await readKnown('recette')).at).toBe(9);
    // Marie's memory is untouched by what recette writes
    await openAccountData('marie');
    expect(await readKnown('marie')).toEqual({ ids: ['album:1'], at: 5 });
  });

  it('UT-B10-03 planSync: an empty memory deletes nothing online and downloads everything', () => {
    const plan = planSync([], [remoteRow('album:x', 10), remoteRow('album:y', 20)], new Map(), 0);
    expect(plan.markDeleted).toEqual([]);
    expect(plan.pull.map((a) => a.id).sort()).toEqual(['album:x', 'album:y']);
  });

  it('UT-B10-04 planSync: without a deletion made by the person, no album is ever marked deleted', () => {
    // Whatever the date of the last sync: an absence is not a deletion (A-B9-01, A-B10-02)
    const plan = planSync([], [remoteRow('album:x', 0)], new Map(), 100);
    expect(plan.markDeleted).toEqual([]);
    expect(plan.pull.map((a) => a.id)).toEqual(['album:x']);
  });
});
