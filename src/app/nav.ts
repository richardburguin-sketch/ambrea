import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { useToast } from '../ui/toast';

export type View =
  | { name: 'home' }
  | { name: 'library' }
  | { name: 'albums' }
  | { name: 'account' }
  | { name: 'album'; id: string }
  | { name: 'editor'; id: string };

interface NavState {
  /** null until the user navigates: the app then picks home or library by itself */
  view: View | null;
  /** Album being filled from the library ("Ajouter des photos"), or null */
  pickFor: string | null;
  /** The screen « Mon compte » was opened from (sent with a feedback), or null */
  cameFrom: string | null;
  go(view: View): void;
  startPicking(albumId: string): void;
  stopPicking(): void;
}

/*
 * Browser history (A-RM-01, recette RM-J2 on a phone): every screen has its own address
 * (`#/album/<id>`…) and every dialog or large view its own history entry, so the phone's back
 * button (or the browser's) goes back one step instead of leaving Ambrea. A guard entry sits
 * under the first screen: the first "back" there only shows a hint, the second one leaves.
 */

type EntryKind = 'guard' | 'view' | 'overlay';
interface EntryState {
  ambrea: EntryKind;
  idx: number;
}

interface Overlay {
  idx: number;
  close(): void;
}

let started = false;
/** Index of the history entry on screen */
let currentIdx = 0;
/** Address of each screen entry, by index: tells where one "back" would land */
const entryUrls = new Map<number, string>();

/** Index of the screen entry under the one on screen (dialogs and large views skipped) */
function previousScreenIdx(): number | undefined {
  let current: number | undefined;
  for (let i = currentIdx; i >= 1; i--) {
    if (!entryUrls.has(i)) continue;
    if (current === undefined) current = i;
    else return i;
  }
  return undefined;
}
/** Dialogs and large views open, innermost last */
const overlays: Overlay[] = [];
/** `history.back()` calls of our own whose popstate is still to come */
let pendingBacks = 0;
/** History changes to make once our own pending "back" has landed */
let queued: (() => void)[] = [];
let exitArmed = false;
let exitTimer: ReturnType<typeof setTimeout> | undefined;

const EXIT_WINDOW_MS = 3000;
/** An internal "back" whose popstate never came (rare browsers): stop waiting for it */
const PENDING_BACK_TIMEOUT_MS = 600;
let pendingTimer: ReturnType<typeof setTimeout> | undefined;

function flushQueued(): void {
  const changes = queued;
  queued = [];
  changes.forEach((change) => change());
}

/** Takes `steps` entries away from the history ourselves; their popstate is then ignored */
function internalBack(steps: number): void {
  if (steps <= 0) return;
  // history.go(-n) fires a single popstate, whatever n
  pendingBacks += 1;
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(() => {
    if (pendingBacks === 0) return;
    pendingBacks = 0;
    flushQueued();
  }, PENDING_BACK_TIMEOUT_MS);
  window.history.go(-steps);
}

/**
 * Leaving a screen also leaves the dialogs and large views opened on it: their history entries
 * go too, so that one "back" later is one step (review of PR #13). Returns the entries taken away.
 */
function dropOverlays(): void {
  if (!started) return;
  let steps = 0;
  while (overlays.length > 0) {
    const overlay = overlays.pop()!;
    if (overlay.idx >= 0 && overlay.idx <= currentIdx) steps += 1;
  }
  internalBack(steps);
}

export function urlFor(view: View | null, pickFor: string | null): string {
  if (pickFor) return `#/library/pick/${encodeURIComponent(pickFor)}`;
  if (!view) return '#/';
  if (view.name === 'album' || view.name === 'editor')
    return `#/${view.name}/${encodeURIComponent(view.id)}`;
  return `#/${view.name}`;
}

function safeDecode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export function parseUrl(hash: string): { view: View | null; pickFor: string | null } {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(safeDecode);
  const [name, a, b] = parts;
  switch (name) {
    case 'home':
    case 'library':
    case 'albums':
    case 'account':
      if (name === 'library' && a === 'pick' && b) return { view: { name: 'library' }, pickFor: b };
      return { view: { name }, pickFor: null };
    case 'album':
    case 'editor':
      if (a) return { view: { name, id: a }, pickFor: null };
      return { view: null, pickFor: null };
    default:
      return { view: null, pickFor: null };
  }
}

function entry(ambrea: EntryKind, idx: number): EntryState {
  return { ambrea, idx };
}

function push(url: string, kind: EntryKind = 'view'): void {
  if (!started) return;
  later(() => {
    currentIdx += 1;
    for (const idx of [...entryUrls.keys()]) if (idx >= currentIdx) entryUrls.delete(idx);
    if (kind === 'view') entryUrls.set(currentIdx, url);
    window.history.pushState(entry(kind, currentIdx), '', url);
  });
}

/** Runs now, or after our own pending "back" (a dialog closing) has landed: never before it */
function later(change: () => void): void {
  if (pendingBacks > 0) queued.push(change);
  else change();
}

function replace(url: string): void {
  if (!started) return;
  entryUrls.set(currentIdx, url);
  window.history.replaceState(entry('view', currentIdx), '', url);
}

export const useNav = create<NavState>()((set, get) => ({
  view: null,
  pickFor: null,
  cameFrom: null,
  go: (view) => {
    exitArmed = false;
    const before = urlFor(get().view, get().pickFor);
    const after = urlFor(view, null);
    set({ view, pickFor: null });
    if (after === before) return;
    if (view.name === 'account') set({ cameFrom: before });
    const target = previousScreenIdx();
    if (started && target !== undefined && entryUrls.get(target) === after) {
      // Going where "back" would go (« Retour à l'album », photos added, album deleted): go back
      // in the history instead of stacking a new entry, so the next "back" is one step further
      overlays.length = 0;
      later(() => internalBack(currentIdx - target));
      return;
    }
    dropOverlays();
    push(after);
  },
  startPicking: (albumId) => {
    if (get().pickFor === albumId) return;
    exitArmed = false;
    dropOverlays();
    set({ view: { name: 'library' }, pickFor: albumId });
    push(urlFor({ name: 'library' }, albumId));
  },
  stopPicking: () => {
    set({ pickFor: null });
    replace(urlFor(get().view, null));
  },
}));

function onPopState(event: PopStateEvent): void {
  const state = (event.state ?? null) as EntryState | null;
  const idx = typeof state?.idx === 'number' ? state.idx : 0;
  currentIdx = idx;

  if (pendingBacks > 0) {
    pendingBacks -= 1;
    if (pendingBacks === 0) {
      clearTimeout(pendingTimer);
      flushQueued();
    }
    return;
  }

  // "Back" closes the dialogs and large views opened after this entry, one step at a time
  let closed = false;
  while (
    overlays.length > 0 &&
    overlays[overlays.length - 1]!.idx >= 0 &&
    overlays[overlays.length - 1]!.idx > idx
  ) {
    overlays.pop()!.close();
    closed = true;
  }

  if (state?.ambrea === 'guard') {
    if (exitArmed) {
      // Second "back" in a row on the first screen: leave Ambrea, as the user asked
      window.history.back();
      return;
    }
    exitArmed = true;
    clearTimeout(exitTimer);
    exitTimer = setTimeout(() => (exitArmed = false), EXIT_WINDOW_MS);
    useToast.getState().show('nav.exitHint');
    const { view, pickFor } = useNav.getState();
    currentIdx += 1;
    entryUrls.set(currentIdx, urlFor(view, pickFor));
    window.history.pushState(entry('view', currentIdx), '', urlFor(view, pickFor));
    return;
  }
  if (closed && state?.ambrea === 'overlay') return;

  const { view, pickFor } = parseUrl(window.location.hash);
  const nav = useNav.getState();
  if (urlFor(view, pickFor) !== urlFor(nav.view, nav.pickFor)) {
    useNav.setState(view ? { view, pickFor } : { view: null, pickFor: null });
  }
}

/**
 * Starts following the browser history: the address of the page decides the first screen, and a
 * guard entry is placed under it. Called once by the app.
 */
export function startHistory(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const { view, pickFor } = parseUrl(window.location.hash);
  if (view) useNav.setState({ view, pickFor });
  const url = window.location.hash ? window.location.hash : '#/';
  currentIdx = 0;
  window.history.replaceState(entry('guard', 0), '', url);
  currentIdx = 1;
  entryUrls.set(1, url);
  window.history.pushState(entry('view', 1), '', url);
  window.addEventListener('popstate', onPopState);
}

/**
 * A dialog or large view gets its own history entry while it is open: "back" closes it. Closing
 * it on screen takes that entry away again.
 */
export function useBackCloses(onClose: () => void): void {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!started) return;
    const overlay: Overlay = { idx: -1, close: () => closeRef.current() };
    overlays.push(overlay);
    later(() => {
      if (!overlays.includes(overlay)) return; // Closed before its entry was made
      currentIdx += 1;
      overlay.idx = currentIdx;
      window.history.pushState(entry('overlay', overlay.idx), '', window.location.hash || '#/');
    });
    return () => {
      const at = overlays.indexOf(overlay);
      if (at < 0) return; // Already closed by "back"
      overlays.splice(at, 1);
      const state = window.history.state as EntryState | null;
      // Only take our entry away if it is still the one on screen (nothing pushed since)
      if (overlay.idx >= 0 && state?.ambrea === 'overlay' && state.idx === overlay.idx) {
        internalBack(1);
      }
    };
  }, []);
}

/** Tests only */
export function resetNavForTests(): void {
  useNav.setState({ view: null, pickFor: null, cameFrom: null });
}

/** Tests only: forgets the history set-up, so that `startHistory` can run again */
export function resetHistoryForTests(): void {
  if (started) window.removeEventListener('popstate', onPopState);
  started = false;
  currentIdx = 0;
  overlays.length = 0;
  pendingBacks = 0;
  queued = [];
  exitArmed = false;
  entryUrls.clear();
  clearTimeout(pendingTimer);
  clearTimeout(exitTimer);
}
