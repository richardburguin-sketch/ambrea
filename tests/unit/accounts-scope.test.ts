import type { SupabaseClient } from '@supabase/supabase-js';
import type { Album } from '../../src/albums/types';
import { syncPhotos } from '../../src/cloud/photos';
import { dataBelongsTo, getDb, OWNER_KEY, openAccountData } from '../../src/storage/db';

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
      from: () => ({ select: async () => (calls.push('select'), { data: [], error: null }) }),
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
