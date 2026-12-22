import type { SupabaseClient } from '@supabase/supabase-js';
import { resetAlbumsForTests, useAlbums } from '../../src/albums/store';
import type { Album } from '../../src/albums/types';
import { resetAccountForTests, useAccount } from '../../src/cloud/account';
import { AuthRetryableFetchError } from '@supabase/supabase-js';
import { SESSION_STORAGE_KEY, setCloudForTests } from '../../src/cloud/client';
import { feedbackRow } from '../../src/cloud/FeedbackDialog';
import { planSync, readRemoteAlbum, type RemoteAlbum } from '../../src/cloud/sync';

// MVP – compte Google et sauvegarde en ligne (EV-54, D-39, D-52), avis (EV-53, D-38)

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

describe('Sauvegarde en ligne : ce qu’on échange (MVP)', () => {
  it('UT-CLOUD-01 the most recent change wins, album by album', () => {
    const plan = planSync(
      [album('a', 10), album('b', 30), album('c', 5)],
      [row(album('a', 20, 'A en ligne')), row(album('b', 25)), row(album('d', 7))],
      new Map(),
    );
    expect(plan.pull.map((a) => a.id).sort()).toEqual(['album:a', 'album:d']);
    expect(plan.pull.find((a) => a.id === 'album:a')!.title).toBe('A en ligne');
    expect(plan.push.map((a) => a.id).sort()).toEqual(['album:b', 'album:c']);
    expect(plan.removeHere).toEqual([]);
    expect(plan.markDeleted).toEqual([]);
  });

  it('UT-CLOUD-02 deletions travel, and an album is never erased online (D-41)', () => {
    // Deleted here since the last sync: marked online; deleted elsewhere: removed here
    const plan = planSync(
      [album('kept', 10), album('gone-elsewhere', 10)],
      [row(album('kept', 10)), row(album('gone-here', 10)), row(album('gone-elsewhere', 20), true)],
      new Map([['album:gone-here', { version: 10, when: 10 }]]),
      15,
    );
    expect(plan.markDeleted).toEqual(['album:gone-here']);
    expect(plan.removeHere).toEqual(['album:gone-elsewhere']);
    // Changed here after the deletion elsewhere: it comes back online
    const back = planSync([album('x', 50)], [row(album('x', 20), true)], new Map());
    expect(back.push.map((a) => a.id)).toEqual(['album:x']);
    expect(back.removeHere).toEqual([]);
  });

  it('UT-CLOUD-03 a damaged or forged row never reaches the screen', () => {
    expect(readRemoteAlbum({ ...row(album('ok', 1)) })?.title).toBe('ok');
    expect(readRemoteAlbum({ ...row(album('ok', 1)), data: { id: 'album:ok' } })).toBeNull();
    expect(readRemoteAlbum({ ...row(album('ok', 1)), id: 'album:other' })).toBeNull();
    expect(readRemoteAlbum({ ...row(album('ok', 1)), data: '<script>' })).toBeNull();
  });
});

describe('Avis (EV-53, D-38)', () => {
  it('UT-CLOUD-04 the feedback row: optional first name, mark only for a mission, bounded', () => {
    const free = feedbackRow(
      { mode: 'free', firstName: '  ', rating: 4, message: ' Super ', screen: '#/albums' },
      null,
    );
    // EV-83: one form, the mark goes with any opinion
    expect(free).toMatchObject({ mode: 'free', first_name: null, rating: 4, message: 'Super' });
    const mission = feedbackRow(
      { mode: 'mission', firstName: 'Stéphanie', rating: 3, message: 'x'.repeat(5000), screen: '' },
      'user-1',
    );
    expect(mission.rating).toBe(3);
    expect(mission.first_name).toBe('Stéphanie');
    expect(mission.message.length).toBe(4000);
    expect(mission.user_id).toBe('user-1');
  });
});

describe('Compte et synchronisation (EV-54)', () => {
  afterEach(() => {
    setCloudForTests(null);
    resetAccountForTests();
    resetAlbumsForTests();
    localStorage.clear();
  });

  it('UT-CLOUD-05 without a session nothing is loaded; with one, albums go online and come back', async () => {
    await useAccount.getState().start();
    expect(useAccount.getState().status).toBe('off');

    const upserts: unknown[][] = [];
    const remote: RemoteAlbum[] = [row(album('from-phone', 99, 'Du téléphone'))];
    const user = {
      id: 'u1',
      email: 'richard@example.com',
      user_metadata: { full_name: 'Richard' },
    };
    const fake = {
      auth: {
        onAuthStateChange: (cb: (e: string, s: unknown) => void) => cb('SIGNED_IN', { user }),
        getSession: async () => ({ data: { session: { user } } }),
      },
      from: () => ({
        select: async () => ({ data: remote, error: null }),
        upsert: async (rows: unknown[]) => {
          upserts.push(rows);
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;
    setCloudForTests(fake);
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    await useAlbums.getState().load();
    await useAlbums.getState().create('Sur ce PC');

    await useAccount.getState().start();
    expect(useAccount.getState()).toMatchObject({
      status: 'signedIn',
      name: 'Richard',
      sync: 'saved',
    });
    // The album of the phone is here, the album of this PC went online, with its owner
    expect(useAlbums.getState().albums.map((a) => a.title)).toContain('Du téléphone');
    const sent = upserts.flat() as { user_id: string; data: Album }[];
    expect(sent.map((r) => r.data.title)).toEqual(['Sur ce PC']);
    expect(sent[0]!.user_id).toBe('u1');
  });

  it('UT-CLOUD-10 (D-53) signed in before, opened without network: Ambrea opens, the save waits', async () => {
    const fake = {
      auth: {
        onAuthStateChange: () => undefined,
        getSession: async () => ({
          data: { session: null },
          error: new AuthRetryableFetchError('Failed to fetch', 0),
        }),
      },
    } as unknown as SupabaseClient;
    setCloudForTests(fake);
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        user: { id: 'u1', email: 'richard@example.com', user_metadata: { full_name: 'Richard' } },
      }),
    );
    await useAccount.getState().start();
    expect(useAccount.getState()).toMatchObject({
      status: 'signedIn',
      name: 'Richard',
      sync: 'offline',
    });
    // Never signed in here: the welcome page
    resetAccountForTests();
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.setItem(SESSION_STORAGE_KEY + '-code-verifier', 'x');
    await useAccount.getState().start();
    expect(useAccount.getState().status).toBe('off');
  });

  it('UT-CLOUD-11 (D-53) opened offline: the network comes back, the screen stays, the save resumes; signing out offline leaves nothing', async () => {
    const user = {
      id: 'u1',
      email: 'richard@example.com',
      user_metadata: { full_name: 'Richard' },
    };
    let online = false;
    const signOuts: unknown[] = [];
    const upserts: unknown[][] = [];
    const fake = {
      auth: {
        onAuthStateChange: () => undefined,
        getSession: async () =>
          online
            ? { data: { session: { user } }, error: null }
            : { data: { session: null }, error: new AuthRetryableFetchError('Failed to fetch', 0) },
        signOut: async (options: unknown) => {
          signOuts.push(options);
          return { error: new AuthRetryableFetchError('Failed to fetch', 0) };
        },
      },
      from: () => ({
        select: async () => ({ data: [], error: null }),
        upsert: async (rows: unknown[]) => {
          upserts.push(rows);
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;
    setCloudForTests(fake);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ user }));
    await useAlbums.getState().load();
    await useAlbums.getState().create('Fait hors ligne');
    await useAccount.getState().start();
    const states: string[] = [];
    const stop = useAccount.subscribe((state) => states.push(state.status));
    online = true;
    await useAccount.getState().resume();
    stop();
    expect(states.every((status) => status === 'signedIn')).toBe(true);
    expect(useAccount.getState().sync).toBe('saved');
    expect((upserts.flat() as { data: Album }[]).map((r) => r.data.title)).toEqual([
      'Fait hors ligne',
    ]);

    await useAccount.getState().signOut();
    expect(signOuts).toEqual([{ scope: 'local' }]);
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(useAccount.getState().status).toBe('off');
  });

  it('UT-CLOUD-12 (D-53) a session refused for another reason than the network does not open Ambrea', async () => {
    const fake = {
      auth: {
        onAuthStateChange: () => undefined,
        getSession: async () => ({
          data: { session: null },
          error: new Error('Invalid Refresh Token'),
        }),
      },
    } as unknown as SupabaseClient;
    setCloudForTests(fake);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ user: { id: 'u1' } }));
    await useAccount.getState().start();
    expect(useAccount.getState().status).toBe('off');
  });

  it('UT-CLOUD-09 (D-53) a second account on the same device never receives the albums of the first', async () => {
    const upserts: unknown[][] = [];
    const user = { id: 'u2', email: 'stephanie@example.com', user_metadata: {} };
    const fake = {
      auth: {
        onAuthStateChange: (cb: (e: string, s: unknown) => void) => cb('SIGNED_IN', { user }),
        getSession: async () => ({ data: { session: { user } } }),
      },
      from: () => ({
        select: async () => ({ data: [], error: null }),
        upsert: async (rows: unknown[]) => {
          upserts.push(rows);
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;
    setCloudForTests(fake);
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    await useAlbums.getState().load();
    const first = await useAlbums.getState().create('Album de Richard');
    await useAlbums.getState().create('Album de Stéphanie');
    // The first album was saved online by Richard's account on this device
    const firstId = first!.id;
    localStorage.setItem('ambrea.cloud.known', JSON.stringify({ u1: { ids: [firstId], at: 1 } }));

    await useAccount.getState().start();
    const sent = upserts.flat() as { data: Album }[];
    // A-B-04: the old database belongs to the account that saved from it (u1); u2 opens its own,
    // empty one, so nothing of the device reaches u2 at all (UT-B9-03)
    expect(sent).toEqual([]);
    expect(useAlbums.getState().albums).toEqual([]);
  });
});

describe('Synchronisation pendant qu’Ambrea est ouvert (A-v200b2-01, 02)', () => {
  afterEach(() => {
    setCloudForTests(null);
    resetAccountForTests();
    resetAlbumsForTests();
    localStorage.clear();
  });

  it('UT-CLOUD-13 coming back to Ambrea (window focused, tab shown) reads what changed on the other device', async () => {
    const user = { id: 'u1', email: 'richard@example.com', user_metadata: {} };
    const remote: RemoteAlbum[] = [row(album('shared', 10, 'Avant'))];
    const fake = {
      auth: {
        onAuthStateChange: (cb: (e: string, s: unknown) => void) => cb('SIGNED_IN', { user }),
        getSession: async () => ({ data: { session: { user } } }),
      },
      from: () => ({
        select: async () => ({ data: remote.map((r) => ({ ...r })), error: null }),
        upsert: async () => ({ error: null }),
      }),
    } as unknown as SupabaseClient;
    setCloudForTests(fake);
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    await useAccount.getState().start();
    const title = () => useAlbums.getState().albums.find((a) => a.id === 'album:shared')?.title;
    expect(title()).toBe('Avant');

    // Changed on the phone meanwhile; nothing changed here
    remote[0] = row(album('shared', 20, 'Légende du téléphone'));
    window.dispatchEvent(new Event('focus'));
    await vi.waitFor(() => expect(title()).toBe('Légende du téléphone'));

    remote[0] = row(album('shared', 30, 'Encore'));
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => expect(title()).toBe('Encore'));
  });
});

describe('Sauvegarde en ligne : cas difficiles (relecture de la PR #39)', () => {
  it('UT-CLOUD-06 deleted here but changed elsewhere since the last sync: it comes back', async () => {
    const { planSync } = await import('../../src/cloud/sync');
    const plan = planSync(
      [],
      [row(album('both', 500))],
      new Map([['album:both', { version: 50, when: 50 }]]),
      100,
    );
    expect(plan.markDeleted).toEqual([]);
    expect(plan.pull.map((a) => a.id)).toEqual(['album:both']);
    // Unchanged elsewhere since the last sync: the deletion made here travels
    const gone = planSync(
      [],
      [row(album('both', 50))],
      new Map([['album:both', { version: 50, when: 50 }]]),
      100,
    );
    expect(gone.markDeleted).toEqual(['album:both']);
  });

  it('UT-CLOUD-07 a date far in the future (wrong clock, forged row) does not win for ever', async () => {
    const { planSync } = await import('../../src/cloud/sync');
    const now = 1_000_000_000;
    const plan = planSync(
      [album('x', now + 20 * 60_000)],
      [row(album('x', now + 99 * 86_400_000))],
      new Map(),
      0,
      now,
    );
    expect(plan.push.map((a) => a.id)).toEqual(['album:x']);
    expect(plan.pull).toEqual([]);
  });

  it('UT-CLOUD-08 the known albums come from what is online after the sync, not from the screen', async () => {
    const { knownAfter, planSync } = await import('../../src/cloud/sync');
    const remote = [row(album('a', 10)), row(album('b', 10)), row(album('old', 5), true)];
    const plan = planSync(
      [album('a', 10), album('c', 30)],
      remote,
      new Map([['album:b', { version: 10, when: 10 }]]),
      20,
    );
    expect([...knownAfter(remote, plan)].sort()).toEqual(['album:a', 'album:c']);
  });
});
