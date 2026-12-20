import { create } from 'zustand';
import { useAlbums } from '../albums/store';
import type { Layout } from './types';

const MAX_HISTORY = 100;

interface EditorState {
  albumId: string | null;
  layout: Layout | null;
  past: Layout[];
  future: Layout[];
  /** Layout before a gesture in progress (typing a caption, dragging a crop) */
  gestureStart: Layout | null;
  open(albumId: string, layout: Layout | null): void;
  close(): void;
  /** One change that can be undone */
  apply(next: Layout): void;
  /** A gesture made of many small changes, undone in one step: begin, preview…, end */
  begin(): void;
  preview(next: Layout): void;
  end(): void;
  /** Gives up the gesture in progress: the layout goes back to what it was before */
  cancel(): void;
  undo(): void;
  redo(): void;
}

/** Every change is saved at once: nothing to lose if the tab is closed (UT-J3-08). */
function persist(albumId: string | null, layout: Layout | null) {
  cancelPending();
  if (albumId && layout) void useAlbums.getState().setLayout(albumId, layout);
}

/**
 * During a gesture (dragging a crop, typing a caption) the album is saved at most every 300 ms,
 * and at once when the gesture ends or the page is left (review of PR #9, C-1).
 */
const GESTURE_SAVE_DELAY = 300;
let pending: { timer: ReturnType<typeof setTimeout>; albumId: string; layout: Layout } | null =
  null;

function cancelPending() {
  if (pending) clearTimeout(pending.timer);
  pending = null;
}

function persistSoon(albumId: string | null, layout: Layout | null) {
  if (!albumId || !layout) return;
  if (pending) clearTimeout(pending.timer);
  pending = {
    albumId,
    layout,
    timer: setTimeout(() => flushPending(), GESTURE_SAVE_DELAY),
  };
}

/** Writes a save waiting for its delay, if any */
export function flushPending(): void {
  const waiting = pending;
  cancelPending();
  if (waiting) void useAlbums.getState().setLayout(waiting.albumId, waiting.layout);
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', flushPending);

export const useEditor = create<EditorState>()((set, get) => ({
  albumId: null,
  layout: null,
  past: [],
  future: [],
  gestureStart: null,

  open: (albumId, layout) => {
    heldAt = useAlbums.getState().albums.find((a) => a.id === albumId)?.updatedAt ?? 0;
    set({ albumId, layout, past: [], future: [], gestureStart: null });
  },

  close: () => {
    get().end();
    flushPending();
    set({ albumId: null, layout: null, past: [], future: [], gestureStart: null });
  },

  apply: (next) => {
    const { layout, past, albumId } = get();
    if (next === layout) return;
    get().end();
    const before = get().layout;
    set({
      layout: next,
      past: before ? [...past, before].slice(-MAX_HISTORY) : past,
      future: [],
    });
    persist(albumId, next);
  },

  begin: () => {
    const { gestureStart, layout } = get();
    if (!gestureStart && layout) set({ gestureStart: layout });
  },

  preview: (next) => {
    if (!get().gestureStart) get().begin();
    set({ layout: next });
    persistSoon(get().albumId, next);
  },

  end: () => {
    const { gestureStart, layout, past } = get();
    if (!gestureStart) return;
    flushPending();
    set({
      gestureStart: null,
      ...(layout !== gestureStart
        ? { past: [...past, gestureStart].slice(-MAX_HISTORY), future: [] }
        : {}),
    });
  },

  cancel: () => {
    const { gestureStart, albumId } = get();
    if (!gestureStart) return;
    set({ layout: gestureStart, gestureStart: null });
    persist(albumId, gestureStart);
  },

  undo: () => {
    get().end();
    const { past, future, layout, albumId } = get();
    const previous = past[past.length - 1];
    if (!previous || !layout) return;
    set({ layout: previous, past: past.slice(0, -1), future: [layout, ...future] });
    persist(albumId, previous);
  },

  redo: () => {
    get().end();
    const { past, future, layout, albumId } = get();
    const next = future[0];
    if (!next || !layout) return;
    set({ layout: next, past: [...past, layout], future: future.slice(1) });
    persist(albumId, next);
  },
}));

/**
 * A newer version of the open album arrived from another device (A-v200b2-01, 02): the editor
 * shows it, so that the next change made here builds on it instead of writing the old pages
 * over it. Only a version saved after the one the editor holds counts: the albums read again
 * from the database (sign-in, network back) are the same or older and never replace the pages.
 * A gesture under way (typing, dragging) is never interrupted: its save is newer and wins.
 */
let heldAt = 0;
useAlbums.subscribe((state) => {
  const { albumId, layout, gestureStart } = useEditor.getState();
  if (!albumId) return;
  const album = state.albums.find((a) => a.id === albumId);
  if (!album?.layout) return;
  // The editor's own saves keep its layout object: remember how recent they are
  if (album.layout === layout) {
    heldAt = Math.max(heldAt, album.updatedAt);
    return;
  }
  if (gestureStart || pending || album.updatedAt <= heldAt) return;
  heldAt = album.updatedAt;
  useEditor.setState({ layout: album.layout, past: [], future: [] });
});

/** Tests only */
export function resetEditorForTests(): void {
  cancelPending();
  heldAt = 0;
  useEditor.setState({ albumId: null, layout: null, past: [], future: [], gestureStart: null });
}
