import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAlbums } from '../../src/albums/store';
import type { Album } from '../../src/albums/types';
import { resetAccountForTests, setSessionForTests, useAccount } from '../../src/cloud/account';
import { setCloudForTests } from '../../src/cloud/client';
import { inOneTab } from '../../src/cloud/oneTab';
import { PAGE_ROWS, readAll } from '../../src/cloud/readAll';
import type { RemoteAlbum } from '../../src/cloud/sync';
import { pages } from '../service';

// Lot 2.0.0-beta.15 « solidité de la sauvegarde » (campagne TF-B15)

const album = (id: string, updatedAt: number, title = id): Album => ({
  id: `album:${id}`,
  schemaVersion: 2,
  title,
  format: 'square-30',
  createdAt: 1,
  updatedAt,
  items: [],
});
const row = (a: Album, deleted = false): RemoteAlbum => ({
  id: a.id,
  data: a,
  schema_version: 2,
  updated_at: a.updatedAt,
  deleted,
});

describe('Lecture par paquets (EV-73)', () => {
  it('UT-B15-01 reads every row, page after page, from the last key read; an error is told', async () => {
    const rows = Array.from({ length: 2 * PAGE_ROWS + 3 }, (_, i) => ({ id: `album:${i}` }));
    const asked: string[] = [];
    const read = await readAll<{ id: string }>(() => pages(rows, asked), 'id');
    expect(new Set(read.map((r) => r.id)).size).toBe(rows.length);
    expect(asked).toHaveLength(2);
    // Exactly one page: the next one, empty, ends it
    expect(await readAll(() => pages(rows.slice(0, PAGE_ROWS)), 'id')).toHaveLength(PAGE_ROWS);
    const broken = {
      order: () => ({ limit: async () => ({ data: null, error: new Error('refused') }) }),
    };
    await expect(readAll<{ id: string }>(() => broken, 'id')).rejects.toThrow('refused');
  });
});

describe('Un onglet à la fois (EV-73, EV-15)', () => {
  /** The browser's locks, reduced to what is used here */
  function fakeLocks() {
    const queues = new Map<string, Promise<unknown>>();
    return {
      request: (name: string, options: { signal: AbortSignal }, job: () => Promise<unknown>) => {
        const before = queues.get(name) ?? Promise.resolve();
        let given = false;
        const turn = new Promise<void>((resolve, reject) => {
          void before.then(() => {
            if (options.signal.aborted) return;
            given = true;
            resolve();
          });
          options.signal.addEventListener('abort', () => {
            if (!given) reject(new DOMException('aborted', 'AbortError'));
          });
        });
        const result = turn.then(job);
        queues.set(name, Promise.all([before, result.catch(() => undefined)]));
        return result;
      },
    };
  }
  beforeEach(() => vi.stubGlobal('navigator', { ...navigator, locks: fakeLocks() }));
  afterEach(() => vi.unstubAllGlobals());

  const still = () => new AbortController().signal;

  it('UT-B15-03 two jobs of the same name take turns; an error of the job is told, and frees the turn', async () => {
    const seen: string[] = [];
    const job = (id: string) => async () => {
      seen.push(`${id}+`);
      await new Promise((r) => setTimeout(r, 20));
      seen.push(`${id}-`);
      return id;
    };
    const options = { patience: 5000, signal: still() };
    expect(
      await Promise.all([inOneTab('x', job('a'), options), inOneTab('x', job('b'), options)]),
    ).toEqual(['a', 'b']);
    expect(seen).toEqual(['a+', 'a-', 'b+', 'b-']);
    await expect(
      inOneTab('x', () => Promise.reject(new Error('no network')), options),
    ).rejects.toThrow('no network');
    expect(await inOneTab('x', job('c'), options)).toBe('c');
  });

  it('UT-B15-04 a tab that never ends does not stop the others: after a while they go on', async () => {
    void inOneTab('x', () => new Promise(() => undefined), { patience: 5000, signal: still() });
    expect(await inOneTab('x', async () => 'done', { patience: 30, signal: still() })).toBe('done');
  });

  it('UT-B15-08 while the other tab is still sending, this one keeps waiting (review of PR #67)', async () => {
    let end = () => undefined as void;
    let busy = true;
    void inOneTab('x', () => new Promise<void>((r) => (end = r)), {
      patience: 5000,
      signal: still(),
    });
    const job = vi.fn(async () => 'done');
    const waiting = inOneTab('x', job, { patience: 20, signal: still(), busy: () => busy });
    await new Promise((r) => setTimeout(r, 100));
    expect(job).not.toHaveBeenCalled();
    busy = false;
    end();
    expect(await waiting).toBe('done');
    expect(job).toHaveBeenCalledTimes(1);
  });

  it('UT-B15-05 signing out ends the wait, without running the job', async () => {
    void inOneTab('x', () => new Promise(() => undefined), { patience: 5000, signal: still() });
    const leaving = new AbortController();
    const job = vi.fn(async () => 'done');
    const waiting = inOneTab('x', job, { patience: 5000, signal: leaving.signal });
    leaving.abort();
    expect(await waiting).toBeNull();
    expect(await inOneTab('x', job, { patience: 5000, signal: leaving.signal })).toBeNull();
    expect(job).not.toHaveBeenCalled();
  });
});

describe('Synchronisation', () => {
  let rows: RemoteAlbum[];
  const T = Date.now() - 3600_000;
  const sync = () => useAccount.getState().syncNow();
  const store = () => useAlbums.getState();
  beforeEach(() => {
    rows = [];
    setCloudForTests({
      from: (table: string) => ({
        select: () => pages<unknown>(table === 'albums' ? structuredClone(rows) : []),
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
    useAlbums.setState({ albums: [] });
  });

  it('UT-B15-02 beyond 1,000 albums, one changed elsewhere is never overwritten by the old one here', async () => {
    rows = Array.from({ length: 1005 }, (_, i) =>
      row(album(String(i).padStart(4, '0'), T + 5000, 'Récent')),
    );
    await store().importAlbums([album('1004', T, 'Ancien')]);
    await sync();
    expect(store().albums).toHaveLength(1005);
    expect((rows.find((r) => r.id === 'album:1004')!.data as Album).title).toBe('Récent');
  });

  it('UT-B15-06 deleted by a device whose clock is ahead, then put back here: it stays; a new deletion counts (A-B12-02)', async () => {
    rows = [row(album('x', T))];
    await sync();
    const ahead = Date.now() + 5 * 60_000;
    rows = [{ ...rows[0]!, deleted: true, updated_at: ahead }];
    await sync();
    expect(store().albums).toEqual([]);
    await store().restoreFromCopy([album('x', T)]);
    await sync();
    await sync();
    expect(store().albums.map((a) => a.id)).toEqual(['album:x']);
    expect(rows[0]!.deleted).toBe(false);

    // Put back again, but deleted again elsewhere since the last sync: that deletion counts
    await store().restoreFromCopy([album('x', T)]);
    rows = [{ ...rows[0]!, deleted: true, updated_at: ahead + 60_000 }];
    await sync();
    expect(store().albums).toEqual([]);
  });
});
