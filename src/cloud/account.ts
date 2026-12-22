import {
  isAuthRetryableFetchError,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js';
import { create } from 'zustand';
import { inOneTab } from './oneTab';
import { readAll } from './readAll';
import { resetAlbumsForTests as forgetAlbums, useAlbums } from '../albums/store';
import { resetLibraryForTests as forgetLibrary, useLibrary } from '../library/store';
import { clearLiveSourcesForTests as forgetSources } from '../sources/registry';
import {
  dataBelongsTo,
  getDb,
  isOriginalDb,
  openAccountData,
  originalDbOwner,
} from '../storage/db';
import type { PhotoRecord } from '../library/types';
import { keepCopies } from './outbox';
import { cloud, cloudWanted, SESSION_STORAGE_KEY } from './client';
import {
  attachCloudSource,
  detachCloudSource,
  StorageFullError,
  syncPhotos,
  type MissingPhotos,
} from './photos';
import {
  fitsOnline,
  knownAfter,
  planSync,
  readRemoteAlbum,
  toDeletedRow,
  toRow,
  type RemoteAlbum,
} from './sync';

/**
 * Google account and online save (MVP, EV-54, D-39, D-52, D-53). Ambrea needs an account beyond
 * its welcome page; once signed in, every album is also kept online and comes back on another
 * device, and Ambrea keeps opening offline.
 * Photos never leave the device: albums reference them by fingerprint.
 */
export interface DeletedAlbum {
  id: string;
  title: string;
  /** When it was deleted, by the clock of the service when known */
  deletedAt: number;
  /** The day it is erased for good (D-99), unless restored before */
  erasedOn: number;
  photos: number;
}

/** A deleted album is kept 30 days, then erased by the service itself (D-99) */
export const KEPT_DAYS = 30;

export type SyncState = 'idle' | 'saving' | 'saved' | 'offline' | 'error';

interface AccountState {
  status: 'off' | 'loading' | 'signedIn';
  email: string | null;
  name: string | null;
  sync: SyncState;
  /** Time of the last successful exchange with the server */
  lastSync: number | null;
  /** Photos of albums still to send to the storage (D-63) */
  photosLeft: number;
  /** What the albums use that is still not online, once a round has counted it (A-B-01) */
  missing: MissingPhotos | null;
  /** Fingerprints of the photos of the albums that were not online after the last round (D-104) */
  notOnline: ReadonlySet<string> | null;
  /** The storage: fine, full (free offer, D-62), or the last round failed */
  storage: 'ok' | 'full' | 'error';
  /** Bytes kept in the storage for this account, once known (D-62) */
  usedBytes: number | null;
  start(): Promise<void>;
  resume(): Promise<void>;
  signIn(): Promise<void>;
  /** Sends a 6-digit sign-in code to this address (D-58); throws the service's error */
  sendEmailCode(email: string): Promise<void>;
  /** Signs in with the code received by e-mail (D-58); throws the service's error */
  verifyEmailCode(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
  /** The albums deleted but kept online (D-41), most recent first (EV-72, D-70) */
  deletedAlbums(): Promise<DeletedAlbum[]>;
  /** Brings a deleted album back, here and on every device (EV-72, D-70) */
  restoreAlbum(id: string): Promise<void>;
  /**
   * Erases a deleted album for good (EV-97, D-73): only one already deleted; the copies of its
   * photos used by no other album then leave the storage (D-64).
   */
  eraseAlbum(id: string): Promise<void>;
  syncNow(): Promise<void>;
}

const deletedAt = (row: RemoteAlbum): number =>
  row.deleted_at ? Date.parse(row.deleted_at) : row.updated_at;

const KNOWN_KEY = 'ambrea.cloud.known';
const PUSH_DELAY_MS = 1500;
/**
 * While Ambrea stays open and shown, what changed on another device is read again at this pace,
 * and at once when one comes back to it (window focused, tab shown): A-v200b2-01, 02.
 */
const REFRESH_MS = 60 * 1000;

export interface Known {
  ids: string[];
  /** Server time of the last sync (the newest date seen online) */
  at: number;
  /** Albums deleted online at the last sync, with the date of their row (A-B12-02) */
  gone?: [string, number][];
}

/**
 * A-B9-01: the sync memory belongs to the LOCAL DATABASE it describes (store `syncMemory`), not to
 * the account. A new or recreated database has none: it deletes nothing online and downloads
 * everything. Only the database from before accounts takes over, once, the memory kept per account
 * in localStorage until 2.0.0-beta.9, and only for its owner.
 */
export async function readKnown(userId: string): Promise<Known> {
  const mine = await (await getDb()).get('syncMemory', userId);
  if (mine && Array.isArray(mine.ids)) return { ids: mine.ids, at: mine.at, gone: mine.gone };
  if (isOriginalDb() && originalDbOwner() === userId) {
    try {
      const all = JSON.parse(localStorage.getItem(KNOWN_KEY) ?? '{}') as Record<string, Known>;
      const old = all[userId];
      if (old && Array.isArray(old.ids)) return { ids: old.ids, at: old.at };
    } catch {
      // Unreadable: no memory, nothing is deleted
    }
  }
  return { ids: [], at: 0 };
}

/**
 * Albums saved online by another account on this device (shared tablet, family PC): never sent
 * to the account signing in now (D-53). They stay on the device, as before any account.
 */
function knownByOthers(userId: string): Set<string> {
  try {
    const all = JSON.parse(localStorage.getItem(KNOWN_KEY) ?? '{}') as Record<string, Known>;
    return new Set(
      Object.entries(all)
        .filter(([id, known]) => id !== userId && Array.isArray(known?.ids))
        .flatMap(([, known]) => known.ids),
    );
  } catch {
    return new Set();
  }
}

export async function writeKnown(userId: string, known: Known): Promise<void> {
  try {
    await (
      await getDb()
    ).put('syncMemory', {
      userId,
      ids: known.ids,
      at: known.at,
      gone: known.gone,
    });
    // The old per-account memory now lives in the database: it is never read again
    const all = JSON.parse(localStorage.getItem(KNOWN_KEY) ?? '{}') as Record<string, Known>;
    if (userId in all) {
      delete all[userId];
      localStorage.setItem(KNOWN_KEY, JSON.stringify(all));
    }
  } catch {
    // Storage refused: the next sync only sends, it never deletes
  }
}

let session: Session | null = null;
let unsubscribeAlbums: (() => void) | null = null;
let pushTimer: ReturnType<typeof setTimeout> | undefined;
let refreshTimer: ReturnType<typeof setInterval> | undefined;
let running: Promise<void> | null = null;
let again = false;
/** Changes at each sign-in and sign-out: a sync started before never writes after it */
let generation = 0;
/** Aborted when signing out: this tab stops waiting for its turn (EV-73) */
let leaving = new AbortController();
/** How long a tab waits for another one before going on by itself */
const ALBUMS_PATIENCE_MS = 10 * 1000;
const PHOTOS_PATIENCE_MS = 2 * 60 * 1000;
/** Noted at each photo, so that the other tabs know the sending is still going on */
const BEAT_KEY = 'ambrea.cloud.sending';
const beat = () => {
  try {
    localStorage.setItem(BEAT_KEY, String(Date.now()));
  } catch {
    // Storage refused: the other tabs just wait less
  }
};
const sending = () => {
  try {
    return Date.now() - Number(localStorage.getItem(BEAT_KEY)) < PHOTOS_PATIENCE_MS;
  } catch {
    return false;
  }
};

/** The page address Google sends the person back to: the app itself, without the hash */
export const redirectUrl = (): string => `${location.origin}${location.pathname}`;

async function exchange(
  client: SupabaseClient,
  userId: string,
  run: number,
): Promise<{ data: unknown }[] | null> {
  // A-B-04: never read or send albums that are not this account's
  if (!dataBelongsTo(userId)) throw new Error('data of another account');
  const remote = await readAll<RemoteAlbum>(
    () => client.from('albums').select('id, data, schema_version, updated_at, deleted, erased'),
    'id',
  );
  if (run !== generation) return null;
  const known = await readKnown(userId);
  // What the other tabs of this browser did is read first (A-B10-02)
  const removed = await useAlbums.getState().refresh();
  if (run !== generation) return null;
  await useAlbums.getState().settleRestored(
    remote,
    readRemoteAlbum,
    // Already deleted online at the last sync, so before the copy was put back, whatever the
    // clock of the device that deleted it says (A-B12-02)
    new Map(known.gone),
  );
  if (run !== generation) return null;
  const albums = useAlbums.getState();
  const plan = planSync(albums.albums, remote, removed, known.at);
  const others = knownByOthers(userId);
  plan.push = plan.push.filter((album) => !others.has(album.id));
  const tooBig = plan.push.filter((album) => !fitsOnline(album));
  plan.push = plan.push.filter(fitsOnline);
  if (plan.pull.length > 0) await albums.importAlbums(plan.pull);
  for (const id of plan.removeHere) {
    const row = remote.find((r) => r.id === id);
    await useAlbums.getState().drop(id, row && !row.erased ? row.updated_at : undefined);
  }
  const now = Date.now();
  const rows = [
    ...plan.push.map(toRow),
    ...plan.markDeleted.flatMap((id) => {
      const row = remote.find((r) => r.id === id);
      // Dated from the deletion, not from its sending: a change made elsewhere in between wins.
      // And always after the row, even when this device's clock is late
      const when = removed.get(id)?.when ?? now;
      return row ? [toDeletedRow(row, when)] : [];
    }),
  ];
  if (rows.length > 0) {
    const { error: upsertError } = await client
      .from('albums')
      .upsert(rows.map((row) => ({ ...row, user_id: userId })));
    if (upsertError) throw upsertError;
    // Online now: a copy put back has done its work, a later deletion elsewhere counts
    await useAlbums.getState().settleRestored(rows, () => null);
  }
  if (run !== generation) return null;
  // Deleted online now: the note is done with. Kept, it could undo a later « Restaurer »
  // Only the notes read above: a deletion made during this exchange is still to send
  const deletedOnline = new Set([
    ...plan.markDeleted,
    ...remote.filter((r) => r.deleted).map((r) => r.id),
  ]);
  await useAlbums
    .getState()
    .forgetRemovals(new Map([...removed].filter(([id]) => deletedOnline.has(id))));
  const newest = Math.max(
    known.at,
    ...remote.map((r) => r.updated_at),
    ...rows.map((r) => r.updated_at),
  );
  const sent = new Map(rows.map((row) => [row.id, row]));
  /** Every album of the account as it stands online now, deleted ones kept included (D-64) */
  const online = [...remote.filter((r) => !sent.has(r.id)), ...rows];
  await writeKnown(userId, {
    ids: [...knownAfter(remote, plan)],
    at: Math.min(newest, now),
    gone: online.filter((r) => r.deleted).map((r) => [r.id, r.updated_at]),
  });
  if (tooBig.length > 0) throw new Error(`${tooBig.length} album(s) too big to save online`);
  return online;
}

/** The photos of the albums, sent and fetched in the background (D-63): one round at a time */
let photosRunning: Promise<void> | null = null;
let photosAgain = false;
function photoRound(client: SupabaseClient, userId: string, remoteAlbums: { data: unknown }[]) {
  if (photosRunning) {
    photosAgain = true;
    return;
  }
  const run = generation;
  const alive = () => run === generation;
  photosRunning = (async () => {
    try {
      do {
        photosAgain = false;
        const result = await inOneTab(
          `ambrea-photos-${userId}`,
          () =>
            syncPhotos({
              client,
              userId,
              localAlbums: useAlbums.getState().albums,
              currentAlbums: async () => (await getDb()).getAll('albums'),
              remoteAlbums,
              readRemoteAlbums: () =>
                readAll<{ id: string; data: unknown }>(
                  () => client.from('albums').select('id, data'),
                  'id',
                ),
              alive,
              onLeft: (photosLeft) => {
                beat();
                if (alive()) useAccount.setState({ photosLeft });
              },
            }),
          { patience: PHOTOS_PATIENCE_MS, signal: leaving.signal, busy: sending },
        );
        if (result && alive())
          useAccount.setState({
            usedBytes: result.usedBytes,
            storage: 'ok',
            missing: result.missing,
            notOnline: new Set(result.notOnline),
          });
      } while (photosAgain && alive());
    } catch (error) {
      console.error('Ambrea: album photos', error);
      if (alive())
        useAccount.setState({
          photosLeft: 0,
          missing: null,
          notOnline: null,
          storage: error instanceof StorageFullError ? 'full' : 'error',
        });
    } finally {
      photosRunning = null;
    }
  })();
}

/**
 * The account kept on this device, when the service cannot be reached (no network, expired
 * access renewed later): Ambrea stays open offline once signed in (D-53, TF-ACC-10).
 */
function storedAccount(): Session['user'] | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    const user = raw ? (JSON.parse(raw) as { user?: Session['user'] }).user : undefined;
    return user?.id ? user : null;
  } catch {
    return null;
  }
}
function storedUser(): { email: string | null; name: string | null } | null {
  try {
    const user = storedAccount();
    if (!user) return null;
    const meta = (user.user_metadata ?? {}) as { full_name?: string; name?: string };
    return { email: user.email ?? null, name: meta.full_name ?? meta.name ?? null };
  } catch {
    return null;
  }
}

/** Offline with an account kept here: open, and retry the service when the network comes back */
let waitingForNetwork = false;

/** Only a network failure keeps the account open from this device (review of PR #41) */
const offline = (error: unknown): boolean =>
  navigator.onLine === false || isAuthRetryableFetchError(error) || error instanceof TypeError;

/**
 * Shows the data of this account only (A-B-04): its own database is opened, what the screens
 * held is emptied, and the library and the albums are read again from it.
 */
async function showDataOf(userId: string | null): Promise<void> {
  if (await openAccountData(userId)) {
    forgetAlbums();
    forgetLibrary();
    forgetSources();
    await useLibrary.getState().load();
  }
  await useAlbums.getState().load();
}

/** Once the session is known: watch the albums and save them online */
async function attach(syncNow: () => Promise<void>): Promise<void> {
  await showDataOf(session?.user.id ?? null);
  if (session) attachCloudSource(await cloud(), session.user.id);
  unsubscribeAlbums?.();
  unsubscribeAlbums = useAlbums.subscribe((state, before) => {
    if (state.albums !== before.albums && session) {
      clearTimeout(pushTimer);
      pushTimer = setTimeout(() => void syncNow(), PUSH_DELAY_MS);
    }
  });
  clearInterval(refreshTimer);
  refreshTimer = setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine !== false) void syncNow();
  }, REFRESH_MS);
  await syncNow();
}

/** The service's sign-in and sign-out events update the account (once per page) */
let listening = false;
function listen(client: SupabaseClient): void {
  if (listening) return;
  listening = true;
  client.auth.onAuthStateChange((_event, next) => {
    if (next?.user.id !== session?.user.id) generation++;
    session = next;
    if (next) useAccount.setState(signedInAs(next));
    else useAccount.setState({ status: 'off', email: null, name: null, sync: 'idle' });
  });
}

function signedInAs(next: Session): Pick<AccountState, 'status' | 'email' | 'name'> {
  const meta = next.user.user_metadata as { full_name?: string; name?: string };
  return {
    status: 'signedIn',
    email: next.user.email ?? null,
    name: meta.full_name ?? meta.name ?? null,
  };
}

export const useAccount = create<AccountState>()((set, get) => ({
  status: 'off',
  email: null,
  name: null,
  sync: 'idle',
  lastSync: null,
  photosLeft: 0,
  missing: null,
  notOnline: null,
  storage: 'ok',
  usedBytes: null,

  async start() {
    if (!cloudWanted() || get().status !== 'off') return;
    set({ status: 'loading' });
    try {
      const client = await cloud();
      listen(client);
      const { data, error: sessionError } = await client.auth.getSession();
      session = data.session;
      // Remove « ?code=… » left by the sign-in from the address bar, signed in or not
      if (new URLSearchParams(location.search).has('code'))
        history.replaceState(history.state, '', redirectUrl() + location.hash);
      if (!session) {
        const kept =
          (sessionError && offline(sessionError)) || navigator.onLine === false
            ? storedUser()
            : null;
        if (kept) {
          set({ status: 'signedIn', ...kept, sync: 'offline' });
          waitingForNetwork = true;
        } else set({ status: 'off' });
        return;
      }
      await attach(() => get().syncNow());
    } catch (error) {
      console.error('Ambrea: online account', error);
      const kept = offline(error) ? storedUser() : null;
      if (kept) {
        set({ status: 'signedIn', ...kept, sync: 'offline' });
        waitingForNetwork = true;
      } else set({ status: 'off', sync: 'offline' });
    }
  },

  /** Opened offline, the network is back: the session and the save resume, the screen stays */
  async resume() {
    if (!waitingForNetwork) return;
    waitingForNetwork = false;
    try {
      const client = await cloud();
      const { data, error } = await client.auth.getSession();
      if (data.session) {
        session = data.session;
        await attach(() => get().syncNow());
      } else if (error && offline(error)) waitingForNetwork = true;
      // Session refused by the service (revoked, signed out elsewhere): back to the welcome page
      else set({ status: 'off', email: null, name: null, sync: 'idle' });
    } catch (error) {
      console.error('Ambrea: online account', error);
      waitingForNetwork = true;
    }
  },

  async signIn() {
    const client = await cloud();
    await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirectUrl() },
    });
  },

  async sendEmailCode(email) {
    const client = await cloud();
    const { error } = await client.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true },
    });
    if (error) throw error;
  },

  async verifyEmailCode(email, code) {
    const client = await cloud();
    const { data, error } = await client.auth.verifyOtp({
      email: email.trim(),
      token: code.replace(/\D/g, ''),
      type: 'email',
    });
    if (error) throw error;
    if (!data.session) throw new Error('no session');
    // Signed in without leaving the page (unlike Google): the save starts here
    listen(client);
    generation++;
    session = data.session;
    set({ ...signedInAs(data.session), sync: 'saving' });
    // Signed in whatever happens next: a failed first save shows in the cloud, not here
    try {
      await attach(() => get().syncNow());
    } catch (error) {
      console.error('Ambrea: online account', error);
      set({ sync: 'error' });
    }
  },

  async deletedAlbums() {
    if (!session) return [];
    const client = await cloud();
    const rows = await readAll<RemoteAlbum>(
      () =>
        client
          .from('albums')
          .select('id, data, schema_version, updated_at, deleted, erased, deleted_at')
          .eq('deleted', true),
      'id',
    );
    return rows
      .filter((row) => row.deleted && !row.erased)
      .flatMap((row) => {
        const album = readRemoteAlbum(row);
        return album
          ? [
              {
                id: row.id,
                title: album.title,
                deletedAt: deletedAt(row),
                erasedOn: deletedAt(row) + KEPT_DAYS * 24 * 3600 * 1000,
                photos: album.items.length,
              },
            ]
          : [];
      })
      .sort((a, b) => b.deletedAt - a.deletedAt);
  },

  async restoreAlbum(id) {
    if (!session) return;
    const client = await cloud();
    const { data, error } = await client
      .from('albums')
      .select('id, data, schema_version, updated_at, deleted')
      .eq('id', id);
    if (error) throw error;
    const row = ((data ?? []) as RemoteAlbum[]).find((r) => r.id === id && r.deleted);
    const album = row ? readRemoteAlbum(row) : null;
    if (!album) throw new Error('album not found');
    // Newer than the deletion: every device takes it back (its photos stayed stored, D-64)
    const restored = { ...album, updatedAt: Math.max(Date.now(), row!.updated_at + 1) };
    const { error: upsertError } = await client
      .from('albums')
      .upsert({ ...toRow(restored), user_id: session.user.id });
    if (upsertError) throw upsertError;
    await useAlbums.getState().importAlbums([restored]);
  },

  async eraseAlbum(id) {
    if (!session) return;
    if (useAlbums.getState().albums.some((album) => album.id === id))
      throw new Error('album still in use');
    const client = await cloud();
    // An empty trace, newer than the deletion (D-73, review of PR #54): « deleted » means an album
    // in use is never erased in one step; the server checks it too, and keeps the trace empty
    const { data, error } = await client
      .from('albums')
      .update({ erased: true, data: {}, updated_at: Date.now() })
      .eq('id', id)
      .eq('deleted', true)
      .select('id');
    if (error) throw error;
    // Restored meanwhile on another device, or refused: nothing was erased, and it is said
    if (!data || data.length === 0) throw new Error('album not erased');
    // The next round frees the copies of its photos (D-64)
    await get().syncNow();
  },

  async signOut() {
    unsubscribeAlbums?.();
    unsubscribeAlbums = null;
    clearTimeout(pushTimer);
    clearInterval(refreshTimer);
    // A sync under way ends before signing out, and writes nothing after (review of PR #39)
    generation++;
    // Nor does it wait for another tab
    leaving.abort();
    leaving = new AbortController();
    await running?.catch(() => undefined);
    waitingForNetwork = false;
    session = null;
    const mine = generation;
    await photosRunning?.catch(() => undefined);
    // All of this account's data leaves the screen and is closed BEFORE the welcome page can
    // appear: another account signing in at once never meets the end of this clean-up (A-B-04)
    await detachCloudSource().catch((error: unknown) => console.error('Ambrea: sign out', error));
    // Nothing of this account stays on screen, nor open (shared device); its data stays on disk
    await showDataOf(null).catch((error: unknown) => console.error('Ambrea: sign out', error));
    const client = await cloud();
    // The albums stay in this browser: signing out never deletes anything (D-43).
    // « local »: the session leaves this device even offline (shared device, review of PR #41)
    await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
    // Another account signed in meanwhile: its session and its screen are not ours to clear
    if (generation !== mine) return;
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Storage refused: nothing kept to remove
    }
    set({
      status: 'off',
      email: null,
      name: null,
      sync: 'idle',
      lastSync: null,
      photosLeft: 0,
      missing: null,
      notOnline: null,
      storage: 'ok',
      usedBytes: null,
    });
  },

  async syncNow() {
    if (!session) return;
    if (running) {
      again = true;
      return running;
    }
    set({ sync: 'saving' });
    const run = generation;
    running = (async () => {
      try {
        let online: { data: unknown }[] | null = null;
        do {
          again = false;
          const client = await cloud();
          const { id } = session!.user;
          online = await inOneTab(`ambrea-albums-${id}`, () => exchange(client, id, run), {
            patience: ALBUMS_PATIENCE_MS,
            signal: leaving.signal,
          });
        } while (again && run === generation);
        // Then the photos of the albums, in the background (D-63)
        if (online && run === generation && session)
          photoRound(await cloud(), session.user.id, online);
        if (run === generation) set({ sync: 'saved', lastSync: Date.now() });
      } catch (error) {
        console.error('Ambrea: online save', error);
        if (run === generation) set({ sync: navigator.onLine === false ? 'offline' : 'error' });
      } finally {
        running = null;
      }
    })();
    return running;
  },
}));

// Back online: send what changed meanwhile
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    if (waitingForNetwork) void useAccount.getState().resume();
    else void useAccount.getState().syncNow();
  });
  // Back to Ambrea after using another device: read what changed there (A-v200b2-01, 02)
  // Focus and « tab shown » usually come together: one reading for both
  let backTimer: ReturnType<typeof setTimeout> | undefined;
  const comeBack = () => {
    clearTimeout(backTimer);
    backTimer = setTimeout(() => {
      if (session && document.visibilityState === 'visible') void useAccount.getState().syncNow();
    }, 300);
  };
  window.addEventListener('focus', comeBack);
  document.addEventListener('visibilitychange', comeBack);
}

/** Tests only: a session for this user id, without the service */
export function setSessionForTests(userId: string): void {
  session = { user: { id: userId } } as Session;
}

export function resetAccountForTests(): void {
  waitingForNetwork = false;
  unsubscribeAlbums?.();
  unsubscribeAlbums = null;
  clearInterval(refreshTimer);
  session = null;
  listening = false;
  running = null;
  photosRunning = null;
  photosAgain = false;
  useAccount.setState({
    status: 'off',
    email: null,
    name: null,
    sync: 'idle',
    lastSync: null,
    photosLeft: 0,
    missing: null,
    notOnline: null,
    storage: 'ok',
    usedBytes: null,
  });
}

/**
 * Photos of a folder just put in an album: copied until they are online, as the phone may take
 * back the access to the folder at the next reload (D-103). Signed in only; never awaited by the
 * screen.
 */
export async function keepUntilSent(photos: PhotoRecord[]): Promise<void> {
  // Opened without network, the session may be asleep: the account kept here is the one that adds
  // the photos (review of the beta.20)
  const userId = session?.user.id ?? (waitingForNetwork ? storedAccount()?.id : undefined);
  if (!userId || !dataBelongsTo(userId)) return;
  // The session waking up in the middle changes nothing; another account or signing out stops it
  const alive = () =>
    dataBelongsTo(userId) &&
    useAccount.getState().status === 'signedIn' &&
    (!session || session.user.id === userId);
  try {
    // Photos chosen one by one already have their own copy (D-21)
    await keepCopies(
      userId,
      photos.filter((photo) => photo.sourceId.startsWith('folder:')),
      alive,
    );
  } catch (error) {
    console.warn('Ambrea: copies waiting to be sent', error);
  }
}
