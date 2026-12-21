import type { SupabaseClient } from '@supabase/supabase-js';
import {
  CaptureError,
  captureSize,
  CAPTURE_MAX_BYTES,
  prepareCapture,
} from '../../src/cloud/capture';
import { resetAccountForTests, setSessionForTests, useAccount } from '../../src/cloud/account';
import { setCloudForTests } from '../../src/cloud/client';
import { resetAlbumsForTests, useAlbums } from '../../src/albums/store';
import { planSync, type RemoteAlbum } from '../../src/cloud/sync';
import type { Album } from '../../src/albums/types';

// Lot 2.0.0-beta.6 « finitions » (campagne TF-B6, D-70, D-72)

afterEach(() => {
  setCloudForTests(null);
  resetAccountForTests();
  resetAlbumsForTests();
  localStorage.clear();
});

describe('Restaurer un album (EV-72, D-70)', () => {
  it('UT-B6-01 lists the deleted albums, most recent first; restoring makes it newer online and brings it back here', async () => {
    const data = (id: string, title: string) => ({
      id,
      schemaVersion: 2,
      title,
      format: 'square-30',
      createdAt: 1,
      updatedAt: 5,
      items: [{ fingerprint: 'a'.repeat(64), photoId: 'p', addedAt: 1 }],
    });
    const rows: RemoteAlbum[] = [
      {
        id: 'album:old',
        data: data('album:old', 'Noël'),
        schema_version: 2,
        updated_at: 100,
        deleted: true,
      },
      {
        id: 'album:new',
        data: data('album:new', 'Plage'),
        schema_version: 2,
        updated_at: 200,
        deleted: true,
      },
      {
        id: 'album:live',
        data: data('album:live', 'Ici'),
        schema_version: 2,
        updated_at: 300,
        deleted: false,
      },
    ];
    const upserts: unknown[] = [];
    const fake = {
      from: () => ({
        select: () => ({ eq: async () => ({ data: rows, error: null }) }),
        upsert: async (row: unknown) => {
          upserts.push(row);
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;
    setCloudForTests(fake);
    // Signed in (the session itself is not needed by these two calls beyond its id)
    setSessionForTests('u1');
    const list = await useAccount.getState().deletedAlbums();
    expect(list.map((a) => [a.title, a.deletedAt, a.photos])).toEqual([
      ['Plage', 200, 1],
      ['Noël', 100, 1],
    ]);
    await useAccount.getState().restoreAlbum('album:new');
    expect(upserts).toEqual([
      expect.objectContaining({ id: 'album:new', deleted: false, user_id: 'u1' }),
    ]);
    const back = useAlbums.getState().albums.find((a) => a.id === 'album:new')!;
    expect(back.title).toBe('Plage');
    expect(back.updatedAt).toBeGreaterThan(200);
  });
});

describe('Supprimer définitivement (EV-97, D-73)', () => {
  it('UT-B7-01 only an album already deleted is erased, as an empty trace; an album in use never; nothing erased is said', async () => {
    const calls: unknown[] = [];
    let matched = true;
    const fake = {
      from: (table: string) => ({
        update: (values: unknown) => ({
          eq: (column: string, value: unknown) => ({
            eq: (column2: string, value2: unknown) => ({
              select: async () => {
                calls.push({ table, values, where: [column, value, column2, value2] });
                return { data: matched ? [{ id: value }] : [], error: null };
              },
            }),
          }),
        }),
        select: async () => ({ data: [], error: null }),
        upsert: async () => ({ error: null }),
      }),
    } as unknown as SupabaseClient;
    setCloudForTests(fake);
    setSessionForTests('u1');
    const inUse = (await useAlbums.getState().create('Ici'))!;
    await expect(useAccount.getState().eraseAlbum(inUse.id)).rejects.toThrow('album still in use');
    await useAccount.getState().eraseAlbum('album:old');
    expect(calls).toEqual([
      {
        table: 'albums',
        values: expect.objectContaining({ erased: true, data: {} }),
        where: ['id', 'album:old', 'deleted', true],
      },
    ]);
    // Restored on another device meanwhile: nothing erased, and it is said
    matched = false;
    await expect(useAccount.getState().eraseAlbum('album:old')).rejects.toThrow('album not erased');
  });

  it('UT-B7-02 (review of PR #54) an erased album is removed from a device that still has it, even changed since, and never sent back', () => {
    const mine = {
      id: 'album:x',
      schemaVersion: 2,
      title: 'x',
      format: 'square-30',
      createdAt: 1,
      updatedAt: 999,
      items: [],
    } as unknown as Album;
    const plan = planSync(
      [mine],
      [
        {
          id: 'album:x',
          data: {},
          schema_version: 2,
          updated_at: 500,
          deleted: true,
          erased: true,
        },
      ],
      new Set(['album:x']),
      100,
    );
    expect(plan.removeHere).toEqual(['album:x']);
    expect(plan.push).toEqual([]);
  });
});

describe('Capture dans l’avis (EV-84, D-72)', () => {
  it('UT-B6-02 a capture over 5 MB or that is not an image is refused; a large one is shrunk to 2,000 px', async () => {
    expect(captureSize(4000, 3000)).toEqual({ width: 2000, height: 1500 });
    expect(captureSize(800, 1700)).toEqual({ width: 800, height: 1700 });
    await expect(prepareCapture(new Blob([new Uint8Array(CAPTURE_MAX_BYTES + 1)]))).rejects.toEqual(
      new CaptureError('tooBig'),
    );
    const notImage = async () => {
      throw new Error('cannot decode');
    };
    await expect(prepareCapture(new Blob(['<svg>']), notImage)).rejects.toEqual(
      new CaptureError('notImage'),
    );
    // Huge in pixels though light as a file: refused before drawing (review of PR #52)
    const huge = { width: 20000, height: 20000, close: () => {} } as unknown as ImageBitmap;
    await expect(prepareCapture(new Blob(['png']), async () => huge)).rejects.toEqual(
      new CaptureError('tooBig'),
    );
    const closed: boolean[] = [];
    const bitmap = {
      width: 4000,
      height: 3000,
      close: () => closed.push(true),
    } as unknown as ImageBitmap;
    const sizes: number[][] = [];
    const jpeg = await prepareCapture(
      new Blob(['png']),
      async () => bitmap,
      async (_image, width, height) => {
        sizes.push([width, height]);
        return new Blob(['jpeg'], { type: 'image/jpeg' });
      },
    );
    expect(jpeg.type).toBe('image/jpeg');
    expect(sizes).toEqual([[2000, 1500]]);
    expect(closed).toEqual([true]);
  });
});
