import {
  DndContext,
  PointerSensor,
  closestCenter,
  useDraggable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type ScreenReaderInstructions,
} from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from 'react-i18next';
import { useAlbums } from '../albums/store';
import { ExportDialog } from '../export/ExportDialog';
import { FORMAT_MM } from '../albums/types';
import { useBackCloses, useNav } from '../app/nav';
import { useIsPhone } from '../app/useMedia';
import { MoreMenu } from '../ui/MoreMenu';
import { usePhotoLabel } from '../library/PhotoTile';
import { photosByFingerprint, useLibrary } from '../library/store';
import type { PhotoRecord } from '../library/types';
import { useThumbnailUrl } from '../library/useObjectUrls';
import { brand } from '../ui/brand/tokens';
import { Dialog } from '../ui/Dialog';
import { useToast } from '../ui/toast';
import {
  CENTERED,
  TEMPLATES,
  addSpread,
  autoFill,
  captionLost,
  changeTemplate,
  clearSlot,
  emptyPage,
  fillPhotos,
  hasCaption,
  moveSpread,
  placePhoto,
  placedFingerprints,
  removeSpread,
  setCrop,
  setText,
  spreadCount,
  spreadOfPage,
  spreadPages,
  unplaced,
  backUsed,
  pageAt,
  spineTitle,
} from './layout';
import { PageView, type SlotRef } from './PageView';
import { useEditor } from './store';
import {
  INSIDE_TEMPLATES,
  MAX_ZOOM,
  type Crop,
  type Layout,
  type Page,
  type PageSize,
  type TemplateId,
  BACK,
} from './types';

type Mode = 'idle' | 'choose' | 'crop';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable);

/** While cropping, « back » gives up the crop instead of leaving the editor (A-J3.5-RM-02) */
function BackCancelsCrop({ onCancel }: { onCancel(): void }) {
  useBackCloses(onCancel);
  return null;
}

/** Small drawing of a template, for the template chooser */
function TemplatePreview({ template }: { template: TemplateId }) {
  const t = TEMPLATES[template];
  return (
    <span className="template-preview" aria-hidden="true">
      {t.slots.map((box, i) => (
        <span
          key={`s${i}`}
          className="template-preview__slot"
          style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%` }}
        />
      ))}
      {t.texts
        // The optional caption is drawn for the template named after it
        .filter((box) => box.role === 'title' || template === 'single-caption')
        .map((box, i) => (
          <span
            key={`t${i}`}
            className="template-preview__text"
            style={{ left: `${box.x}%`, top: `${box.y + box.h / 3}%`, width: `${box.w}%` }}
          />
        ))}
    </span>
  );
}

function TemplateDialog({
  page,
  onChoose,
  onClose,
}: {
  page: Page;
  onChoose(template: TemplateId): void;
  onClose(): void;
}) {
  const { t } = useTranslation();
  const current = page.template;
  return (
    <Dialog
      title={t('editor.templates.title')}
      onClose={onClose}
      testId="template-dialog"
      actions={
        <button type="button" className="button button--secondary" onClick={onClose}>
          {t('editor.templates.cancel')}
        </button>
      }
    >
      <ul className="template-list">
        {INSIDE_TEMPLATES.map((template) => (
          <li key={template}>
            <button
              type="button"
              className="template-choice"
              aria-current={template === current ? 'true' : undefined}
              onClick={() => onChoose(template)}
            >
              <TemplatePreview template={template} />
              <span>
                {t(`editor.templates.${template}`)}
                {template === current && (
                  <span className="template-choice__current">
                    {' '}
                    – {t('editor.templates.current')}
                  </span>
                )}
                {template !== current && captionLost(page, template) && (
                  <span className="template-choice__warn">{t('editor.templates.captionLost')}</span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

const PanelPhoto = memo(function PanelPhoto({
  fingerprint,
  photo,
  placed,
  canPlace,
  choosing,
  onPlace,
}: {
  fingerprint: string;
  photo: PhotoRecord | null;
  placed: boolean;
  canPlace: boolean;
  /** Phone, choosing a photo for a box: a touch places it, the finger scrolls the list (A-v200b7-01) */
  choosing: boolean;
  onPlace(fingerprint: string): void;
}) {
  const { t } = useTranslation();
  const url = useThumbnailUrl(photo?.id ?? null);
  const label = usePhotoLabel(
    photo ?? ({ name: '', takenAt: 0, status: 'ok', dateEstimated: false } as PhotoRecord),
  );
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `photo:${fingerprint}`,
    data: { fingerprint },
    // A-v200b7-01: no drag while choosing, so a swipe on a photo scrolls the list
    disabled: !photo || choosing,
  });
  if (!photo) return null;
  return (
    <li
      className={`panel-photo${placed ? ' panel-photo--placed' : ''}${isDragging ? ' panel-photo--dragging' : ''}`}
    >
      <button
        ref={setNodeRef}
        type="button"
        className="panel-photo__button"
        {...listeners}
        {...attributes}
        // Not draggable while choosing on a phone, but still to be touched: never told « disabled »
        aria-disabled={undefined}
        aria-roledescription={t('editor.dnd.photoRole')}
        aria-label={
          canPlace
            ? t('editor.photos.place', { photo: label })
            : placed
              ? t('editor.photos.placedLabel', { photo: label })
              : label
        }
        data-testid="panel-photo"
        data-fingerprint={fingerprint}
        // Keyboard and click: put the photo in the chosen box (dnd-kit keeps the pointer drag)
        onClick={() => canPlace && onPlace(fingerprint)}
        onKeyDown={(event) => {
          if (canPlace && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            onPlace(fingerprint);
          }
        }}
      >
        {url ? <img src={url} alt="" draggable={false} /> : <span className="tile__placeholder" />}
      </button>
      {placed && <span className="panel-photo__placed">{t('editor.photos.placed')}</span>}
    </li>
  );
});

interface StripItemProps {
  spread: number;
  /** dnd-kit id, made of the page ids so it follows the spread when it moves (null: the cover) */
  sortId: string | null;
  pages: Page[];
  firstIndex: number;
  albumTitle: string;
  byFingerprint: Map<string, PhotoRecord>;
  size: PageSize;
  current: boolean;
  onGo(spread: number): void;
  label: string;
}

/** Strip entries are redrawn only when one of their pages changes (200 photos, C-1) */
function sameStripItem(a: StripItemProps, b: StripItemProps): boolean {
  return (
    a.spread === b.spread &&
    a.sortId === b.sortId &&
    a.firstIndex === b.firstIndex &&
    a.albumTitle === b.albumTitle &&
    a.byFingerprint === b.byFingerprint &&
    a.size === b.size &&
    a.current === b.current &&
    a.label === b.label &&
    a.onGo === b.onGo &&
    a.pages.length === b.pages.length &&
    a.pages.every((page, i) => page === b.pages[i])
  );
}

const StripItem = memo(function StripItem({
  spread,
  sortId,
  pages,
  firstIndex,
  albumTitle,
  byFingerprint,
  size,
  current,
  onGo,
  label,
}: StripItemProps) {
  const { t } = useTranslation();
  const sortable = useSortable({ id: sortId ?? 'cover', disabled: sortId === null });
  const style = {
    transform: CSS.Transform.toString(sortable.transform),
    transition: sortable.transition,
  };
  return (
    <li ref={sortable.setNodeRef} style={style} className="strip__item">
      <button
        type="button"
        className="strip__button"
        aria-current={current ? 'true' : undefined}
        onClick={() => onGo(spread)}
        {...(sortId === null ? {} : sortable.listeners)}
        {...(sortId === null ? {} : sortable.attributes)}
        aria-roledescription={sortId === null ? undefined : t('editor.dnd.spreadRole')}
      >
        <span className="strip__pages" aria-hidden="true">
          {pages.map((page, i) => (
            <PageView
              key={page.id}
              page={page}
              pageIndex={firstIndex + i}
              albumTitle={albumTitle}
              byFingerprint={byFingerprint}
              size={size}
            />
          ))}
        </span>
        <span className="strip__label">{label}</span>
      </button>
    </li>
  );
}, sameStripItem);

/** Ids used by the strip: the ids of a spread's pages, so they follow the spread when it moves */
const spreadSortId = (layout: Layout, spread: number) =>
  `spread:${spreadPages(layout, spread)
    .map((i) => layout.pages[i]!.id)
    .join('+')}`;

/** Page editor of an album (J3): double-page view, templates, crops, captions, undo / redo. */
export function EditorView({ id }: { id: string }) {
  const { t } = useTranslation();
  const album = useAlbums((s) => s.albums.find((a) => a.id === id));
  const photos = useLibrary((s) => s.photos);
  const go = useNav((s) => s.go);
  const show = useToast((s) => s.show);
  const editor = useEditor(
    useShallow((s) => ({
      albumId: s.albumId,
      layout: s.layout,
      canUndo: s.past.length > 0 || s.gestureStart !== null,
      canRedo: s.future.length > 0,
      apply: s.apply,
      begin: s.begin,
      preview: s.preview,
      end: s.end,
      cancel: s.cancel,
      undo: s.undo,
      redo: s.redo,
    })),
  );
  // Before the editor opens the album (first render), show its saved pages, not the welcome
  const layout = editor.albumId === id ? editor.layout : (album?.layout ?? null);
  const [spread, setSpread] = useState(0);
  const [selected, setSelected] = useState<SlotRef | null>(null);
  const [mode, setMode] = useState<Mode>('idle');
  const [dialog, setDialog] = useState<'template' | 'delete' | 'refill' | 'export' | null>(null);
  const [templatePage, setTemplatePage] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(0);
  // Phone (EV-124, D-101): pages are seen two by two; the pair touched opens large, to work on it
  const [openPair, setOpenPair] = useState<number | null>(null);
  // Page whose empty caption is being written (D-33)
  const [captionPage, setCaptionPage] = useState<string | null>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  // D-22: on a phone the pages follow one another and scroll down; a double page elsewhere
  const phone = useIsPhone();

  const byFingerprint = useMemo(() => photosByFingerprint(photos), [photos]);
  // Trim size of the pages: the album format (EV-05, EV-50)
  const size = FORMAT_MM[album?.format ?? 'square-30'] ?? FORMAT_MM['square-30'];
  const items = album?.items;
  const fingerprints = useMemo(() => items?.map((i) => i.fingerprint) ?? [], [items]);

  // Opens the album in the editor once it is loaded; later album saves come from the editor
  // itself. After a reload on #/editor/…, the albums are read from the database after the first
  // render: opening then would show the welcome screen over a saved layout (A-J4-01).
  const loaded = album !== undefined;
  useEffect(() => {
    if (!loaded) return;
    if (useEditor.getState().albumId !== id) {
      const current = useAlbums.getState().albums.find((a) => a.id === id);
      useEditor.getState().open(id, current?.layout ?? null);
    }
  }, [id, loaded]);
  useEffect(() => () => useEditor.getState().close(), []);

  const count = layout ? spreadCount(layout) : 0;
  const current = Math.min(spread, Math.max(0, count - 1));
  const totalPages = layout?.pages.length ?? 0;

  const spreadLabel = (s: number) => {
    if (!layout) return '';
    if (s === 0) return t('editor.spread.cover');
    const indexes = spreadPages(layout, s);
    const first = indexes[0]! + 1;
    const last = indexes[indexes.length - 1]! + 1;
    return first === last
      ? t('editor.spread.page', { first, total: totalPages })
      : t('editor.spread.pages', { first, last, total: totalPages });
  };

  const goSpread = (s: number) => {
    const target = Math.max(0, Math.min(count - 1, s));
    setSpread(target);
    setSelected(null);
    setMode('idle');
    setOpenPair(target > 0 ? target : null);
    // On a phone every page is on screen: bring the first page of that spread into view
    if (phone && layout) {
      const page = target === 0 ? 0 : (spreadPages(layout, target)[0] ?? 0);
      requestAnimationFrame(() =>
        pagesRef.current
          ?.querySelector(`[data-page-index="${page}"]`)
          ?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
      );
    }
  };

  // The welcome screen goes away with its buttons: keep the keyboard focus on the page (C-3)
  const focusTitle = () =>
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.editor__title')?.focus());

  const fill = () => {
    const filled = autoFill(fillPhotos(fingerprints, (f) => byFingerprint.get(f)));
    // The back cover is made by hand: laying the pages out again leaves it alone (EV-125)
    editor.apply(layout?.back ? { ...filled, back: layout.back } : filled);
    goSpread(0);
    show('editor.toast.filled');
    focusTitle();
  };

  const startBlank = () => {
    editor.apply({
      pages: [emptyPage('cover'), emptyPage('single-caption'), emptyPage('single-caption')],
    });
    goSpread(0);
    focusTitle();
  };

  // After an undo or a redo the chosen box may no longer exist: start again from nothing
  const undo = () => {
    editor.undo();
    setSelected(null);
    setMode('idle');
  };
  const redo = () => {
    editor.redo();
    setSelected(null);
    setMode('idle');
  };

  const place = (fingerprint: string, target: SlotRef | null = selected) => {
    if (!layout || !target) return;
    editor.apply(placePhoto(layout, target.page, target.slot, fingerprint));
    setSelected(target);
    setMode('idle');
  };

  // Stable callbacks for the memoised panel and strip entries
  const latest = useRef({ place, goSpread });
  useEffect(() => {
    latest.current = { place, goSpread };
  });
  const onPlace = useCallback((fingerprint: string) => latest.current.place(fingerprint), []);
  const onGo = useCallback((s: number) => latest.current.goSpread(s), []);

  const selectedContent =
    layout && selected ? (pageAt(layout, selected.page)?.slots[selected.slot] ?? null) : null;

  const onSelect = (ref: SlotRef) => {
    if (!layout) return;
    if (mode === 'crop' && selected?.page === ref.page && selected.slot === ref.slot) return;
    editor.end();
    setSelected(ref);
    setMode(pageAt(layout, ref.page)?.slots[ref.slot] ? 'idle' : 'choose');
  };

  const cropPreview = (crop: Crop) => {
    if (!layout || !selected) return;
    editor.preview(setCrop(layout, selected.page, selected.slot, crop));
  };

  const cropBy = (dz: number, dx: number, dy: number) => {
    if (!selectedContent) return;
    const c = selectedContent.crop;
    cropPreview({ zoom: c.zoom + dz, x: c.x + dx, y: c.y + dy });
  };

  const onCropKey = (event: KeyboardEvent<HTMLElement>) => {
    const moves: Record<string, [number, number, number]> = {
      ArrowLeft: [0, -0.05, 0],
      ArrowRight: [0, 0.05, 0],
      ArrowUp: [0, 0, -0.05],
      ArrowDown: [0, 0, 0.05],
      '+': [0.1, 0, 0],
      '=': [0.1, 0, 0],
      '-': [-0.1, 0, 0],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      event.stopPropagation();
      cropBy(...move);
    } else if (event.key === 'Escape' || event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      finishCrop();
    }
  };

  const finishCrop = () => {
    editor.end();
    setMode('idle');
  };

  const cancelCrop = () => {
    editor.cancel();
    setMode('idle');
  };

  // Keyboard: arrows change spread, Ctrl+Z / Ctrl+Y undo and redo (not while typing a text)
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (dialog || isTyping(event.target)) return;
      const ctrl = event.ctrlKey || event.metaKey;
      if (ctrl && event.key.toLowerCase() === 'z' && !event.shiftKey) {
        event.preventDefault();
        useEditor.getState().undo();
        setSelected(null);
        setMode('idle');
      } else if (
        ctrl &&
        (event.key.toLowerCase() === 'y' || (event.key.toLowerCase() === 'z' && event.shiftKey))
      ) {
        event.preventDefault();
        useEditor.getState().redo();
        setSelected(null);
        setMode('idle');
      } else if (
        !ctrl &&
        mode !== 'crop' &&
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
      ) {
        const target = event.target as HTMLElement | null;
        if (target?.closest('.panel, .editor__slot-actions, input[type="range"]')) return;
        event.preventDefault();
        setSpread((s) =>
          Math.max(0, Math.min(count - 1, s + (event.key === 'ArrowLeft' ? -1 : 1))),
        );
        setSelected(null);
        setMode('idle');
        // From the strip, the keyboard focus follows the spread shown (A-J3-02)
        if (target?.closest('.strip')) {
          requestAnimationFrame(() =>
            document.querySelector<HTMLElement>('.strip__button[aria-current="true"]')?.focus(),
          );
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, mode, count]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const onDragEnd = (event: DragEndEvent) => {
    const fingerprint = event.active.data.current?.fingerprint as string | undefined;
    const target = event.over?.data.current as SlotRef | undefined;
    if (fingerprint && target && typeof target.page === 'number') place(fingerprint, target);
  };

  const onStripEnd = (event: DragEndEvent) => {
    if (!layout || !event.over) return;
    const ids = Array.from({ length: spreadCount(layout) }, (_, s) => spreadSortId(layout, s));
    const from = ids.indexOf(String(event.active.id));
    const to = ids.indexOf(String(event.over.id));
    if (from > 0 && to > 0 && from !== to) {
      editor.apply(moveSpread(layout, from, to));
      setSpread(to);
    }
  };

  /** Two new pages after a spread, shown at once (phone) */
  const addPagesAfter = (after: number) => {
    if (!layout) return;
    editor.apply(addSpread(layout, after));
    setSelected(null);
    setMode('idle');
    setOpenPair(after + 1);
    const added = after <= 0 ? 1 : Math.min(layout.pages.length, 2 * after + 1);
    requestAnimationFrame(() =>
      pagesRef.current
        ?.querySelector(`[data-page-index="${added}"]`)
        ?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
    );
  };

  /** « Monter » / « Descendre » (phone, EV-28): the pair moves and stays on screen, focus kept */
  const movePagesOnPhone = (from: number, to: number) => {
    if (!layout) return;
    editor.apply(moveSpread(layout, from, to));
    setSelected(null);
    setMode('idle');
    if (openPair !== null) setOpenPair(openPair === from ? to : null);
    requestAnimationFrame(() => {
      const target = pagesRef.current?.querySelector<HTMLElement>(
        `[data-page-index="${2 * to - 1}"]`,
      );
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'start' });
    });
  };

  /** « Ajouter des pages » of the « … » menu: at the end of the book */
  const addPagesAtEnd = () => {
    if (layout) addPagesAfter(spreadCount(layout) - 1);
  };

  if (!album) return null;

  const placed = layout ? placedFingerprints(layout) : new Set<string>();
  // Photos missing from the library are not shown in the panel: do not count them either
  const present = fingerprints.filter((f) => byFingerprint.has(f));
  const notPlaced = layout ? unplaced(layout, present).length : present.length;

  // dnd-kit's built-in texts are English and mention a keyboard drag that does not exist here
  const photoAnnouncements: Announcements = {
    onDragStart: () => t('editor.dnd.picked'),
    onDragOver: ({ over }) => {
      const target = over?.data.current as SlotRef | undefined;
      if (!target) return undefined;
      return target.page === BACK
        ? t('editor.page.backLabel')
        : t('editor.dnd.over', { number: target.slot + 1, page: target.page + 1 });
    },
    onDragEnd: ({ over }) => {
      const target = over?.data.current as SlotRef | undefined;
      if (!target) return t('editor.dnd.cancelled');
      return target.page === BACK
        ? t('editor.page.backLabel')
        : t('editor.dnd.dropped', { number: target.slot + 1, page: target.page + 1 });
    },
    onDragCancel: () => t('editor.dnd.cancelled'),
  };
  const photoInstructions: ScreenReaderInstructions = {
    draggable: t('editor.dnd.photoInstructions'),
  };
  const stripAnnouncements: Announcements = {
    onDragStart: () => t('editor.dnd.spreadPicked'),
    onDragOver: () => undefined,
    onDragEnd: ({ over }) => (over ? t('editor.dnd.spreadMoved') : t('editor.dnd.cancelled')),
    onDragCancel: () => t('editor.dnd.cancelled'),
  };
  const stripInstructions: ScreenReaderInstructions = {
    draggable: t('editor.dnd.spreadInstructions'),
  };

  if (!layout) {
    return (
      <main className="editor editor--welcome">
        <button
          type="button"
          className="button button--quiet album__back"
          onClick={() => go({ name: 'album', id })}
        >
          <span aria-hidden="true">← </span>
          {t('editor.back')}
        </button>
        <div className="editor__welcome">
          <h1 data-focus-fallback tabIndex={-1}>
            {t('editor.welcome.title')}
          </h1>
          <p>{album.items.length > 0 ? t('editor.welcome.text') : t('editor.welcome.noPhotos')}</p>
          <div className="editor__welcome-actions">
            <button
              type="button"
              className="button button--large"
              onClick={fill}
              disabled={album.items.length === 0}
            >
              {t('editor.welcome.autofill')}
            </button>
            <button type="button" className="button button--secondary" onClick={startBlank}>
              {t('editor.welcome.blank')}
            </button>
          </div>
        </div>
      </main>
    );
  }

  const indexes = spreadPages(layout, current);
  const spine = spineTitle(layout, album.title);

  /** ↑ and ↓ of a pair of pages on a phone (EV-28, EV-124) */
  const moveButtons = (from: number) =>
    count > 2 &&
    ([-1, 1] as const).map((step) => (
      <button
        key={step}
        type="button"
        className="button button--secondary pair__move"
        aria-label={t(`editor.page.${step < 0 ? 'moveUp' : 'moveDown'}Label`, {
          first: 2 * from,
          last: 2 * from + 1,
        })}
        disabled={from + step < 1 || from + step > count - 1}
        onClick={() => movePagesOnPhone(from, from + step)}
      >
        <span aria-hidden="true">{step < 0 ? '↑' : '↓'}</span>
      </button>
    ));
  /** A pair of pages as in the open book; touched, it opens large */
  const pair = (s: number) => {
    const pages = spreadPages(layout, s);
    const names = { first: pages[0]! + 1, last: pages[pages.length - 1]! + 1 };
    return (
      <div key={`pair:${layout.pages[pages[0]!]!.id}`} className="pair" data-testid="pair">
        <button
          type="button"
          className="pair__pages"
          data-page-index={pages[0]}
          aria-label={t('editor.page.openLabel', names)}
          onClick={() => {
            setOpenPair(s);
            setSpread(s);
            setSelected(null);
            setMode('idle');
            requestAnimationFrame(() => {
              const first = pagesRef.current?.querySelector<HTMLElement>(
                `[data-page-index="${pages[0]}"]`,
              );
              first?.focus({ preventScroll: true });
              first?.scrollIntoView({ block: 'start' });
            });
          }}
        >
          {pages.map((index) => (
            <PageView
              key={layout.pages[index]!.id}
              page={layout.pages[index]!}
              pageIndex={index}
              albumTitle={album.title}
              byFingerprint={byFingerprint}
              size={size}
            />
          ))}
        </button>
        <div className="pair__bar">
          <strong>{t('editor.page.pair', names)}</strong>
          <span className="pair__moves">{moveButtons(s)}</span>
        </div>
      </div>
    );
  };

  return (
    <DndContext
      sensors={sensors}
      onDragEnd={onDragEnd}
      accessibility={{
        announcements: photoAnnouncements,
        screenReaderInstructions: photoInstructions,
      }}
    >
      <main className="editor">
        <div className="editor__top">
          <button
            type="button"
            className="button button--quiet album__back"
            onClick={() => go({ name: 'album', id })}
          >
            <span aria-hidden="true">← </span>
            {t('editor.back')}
          </button>
          <h1 className="editor__title" data-focus-fallback tabIndex={-1}>
            {t('editor.title')} – {album.title}
          </h1>
          <div className="editor__toolbar" role="group" aria-label={t('editor.toolbar.label')}>
            <button
              type="button"
              className="button button--secondary"
              aria-label={t('editor.toolbar.undoLabel')}
              disabled={!editor.canUndo}
              onClick={undo}
            >
              <span aria-hidden="true">↶</span>
              <span className="toolbar__label">{t('editor.toolbar.undo')}</span>
            </button>
            <button
              type="button"
              className="button button--secondary"
              aria-label={t('editor.toolbar.redoLabel')}
              disabled={!editor.canRedo}
              onClick={redo}
            >
              <span aria-hidden="true">↷</span>
              <span className="toolbar__label">{t('editor.toolbar.redo')}</span>
            </button>
            {phone ? (
              <>
                <button type="button" className="button" onClick={() => setDialog('export')}>
                  {t('editor.toolbar.export')}
                </button>
                {/* Less frequent actions in « … »: one line on a phone (A-RM-05) */}
                <MoreMenu
                  label={t('editor.toolbar.more')}
                  items={[
                    { label: t('editor.toolbar.addPages'), onSelect: addPagesAtEnd },
                    { label: t('editor.toolbar.autofill'), onSelect: () => setDialog('refill') },
                  ]}
                />
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => {
                    editor.apply(addSpread(layout, current));
                    goSpread(current + 1);
                  }}
                >
                  {t('editor.toolbar.addPage')}
                </button>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => setDialog('refill')}
                >
                  {t('editor.toolbar.autofill')}
                </button>
                <button type="button" className="button" onClick={() => setDialog('export')}>
                  {t('editor.toolbar.export')}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="editor__body">
          <section className="editor__stage" aria-label={spreadLabel(current)}>
            <div className="editor__nav" hidden={phone}>
              <button
                type="button"
                className="button button--quiet"
                aria-label={t('editor.spread.previous')}
                disabled={current === 0}
                onClick={() => goSpread(current - 1)}
              >
                ←
              </button>
              <p className="editor__position" data-testid="spread-position" aria-live="polite">
                {spreadLabel(current)}
              </p>
              <button
                type="button"
                className="button button--quiet"
                aria-label={t('editor.spread.next')}
                disabled={current >= count - 1}
                onClick={() => goSpread(current + 1)}
              >
                →
              </button>
            </div>

            <div
              ref={pagesRef}
              className={
                phone ? 'spread spread--list' : `spread${current === 0 ? ' spread--cover' : ''}`
              }
              data-testid="spread"
            >
              {/* The back cover: beside the cover, spine between them; at the end on a phone */}
              {(phone
                ? [...layout.pages.map((_, i) => i), BACK]
                : current === 0
                  ? [0, BACK]
                  : indexes
              ).map((index) => {
                if (phone && index > 0 && spreadOfPage(index) !== openPair)
                  return index % 2 === 1 ? pair(spreadOfPage(index)) : null;
                const page = pageAt(layout, index)!;
                const isBack = index === BACK;
                return (
                  <div
                    key={page.id}
                    className={`spread__page${isBack ? ' spread__page--back' : ''}${index > 0 && !phone ? (index % 2 === 1 ? ' spread__page--left' : ' spread__page--right') : ''}`}
                    data-page-index={index}
                    style={
                      isBack ? ({ '--page-ratio': size.w / size.h } as CSSProperties) : undefined
                    }
                    // Receives the focus after a pair of pages is removed (A-v079-01)
                    tabIndex={-1}
                    role="group"
                    aria-label={
                      isBack
                        ? t('editor.page.backLabel')
                        : index === 0
                          ? t('editor.page.coverLabel')
                          : t('editor.page.label', { number: index + 1 })
                    }
                  >
                    <PageView
                      page={page}
                      pageIndex={index}
                      albumTitle={album.title}
                      byFingerprint={byFingerprint}
                      size={size}
                      interactive
                      selected={selected}
                      cropping={mode === 'crop'}
                      onSelect={onSelect}
                      onCropPreview={cropPreview}
                      onCropKey={onCropKey}
                      onTextFocus={() => {
                        // Writing validates a crop in progress: two gestures never mix
                        if (mode === 'crop') finishCrop();
                        editor.begin();
                      }}
                      onTextChange={(box, text) =>
                        editor.preview(
                          setText(useEditor.getState().layout ?? layout, index, box, text),
                        )
                      }
                      onTextBlur={() => {
                        editor.end();
                        setCaptionPage(null);
                      }}
                      captionOpen={captionPage === page.id}
                    >
                      {isBack && album.colophon !== false && (
                        <span className="page__colophon">{brand.colophon}</span>
                      )}
                    </PageView>
                    {isBack && !phone && (
                      <div className="spine" data-testid="spine">
                        <span className="visually-hidden">
                          {t('editor.page.spine', { title: spine })}
                        </span>
                        <span className="spine__title" aria-hidden="true">
                          {spine}
                        </span>
                      </div>
                    )}
                    {/* Slot actions come right after the chosen page in the tab order (A-J3-04) */}
                    {selected?.page === index && selectedContent && mode !== 'crop' && (
                      <div
                        className="editor__slot-actions"
                        role="group"
                        aria-label={t('editor.slot.actionsLabel')}
                      >
                        <button
                          type="button"
                          className="button button--secondary"
                          onClick={() => setMode('choose')}
                        >
                          {t('editor.slot.change')}
                        </button>
                        <button
                          type="button"
                          className="button button--secondary"
                          disabled={!byFingerprint.get(selectedContent.fingerprint)}
                          onClick={() => {
                            setMode('crop');
                            editor.begin();
                            // Keyboard users can move the picture right away
                            requestAnimationFrame(() => {
                              const slot =
                                pagesRef.current?.querySelector<HTMLElement>('.slot--selected');
                              slot?.focus({ preventScroll: phone });
                              // Phone: the crop controls cover the bottom of the screen
                              if (phone) slot?.scrollIntoView({ block: 'start' });
                            });
                          }}
                        >
                          {t('editor.slot.crop')}
                        </button>
                        <button
                          type="button"
                          className="button button--quiet"
                          onClick={() => {
                            editor.apply(clearSlot(layout, selected.page, selected.slot));
                            setMode('choose');
                            // Keep the keyboard focus on the emptied slot (A-J3-03)
                            requestAnimationFrame(() =>
                              pagesRef.current
                                ?.querySelector<HTMLElement>('.slot--selected')
                                ?.focus(),
                            );
                          }}
                        >
                          {t('editor.slot.clear')}
                        </button>
                      </div>
                    )}

                    <div className="spread__page-actions">
                      {isBack ? (
                        <>
                          <span className="spread__page-number" data-testid="back-label">
                            <strong>{t('editor.page.backLabel')}</strong>
                            {!backUsed(layout) && ` – ${t('editor.page.backHint')}`}
                          </span>
                          {!hasCaption(page) && captionPage !== page.id && (
                            <button
                              type="button"
                              className="button button--quiet"
                              aria-label={t('editor.page.addBackTextLabel')}
                              onClick={() => setCaptionPage(page.id)}
                            >
                              {t('editor.page.addBackText')}
                            </button>
                          )}
                          {phone && spine && (
                            <span className="spread__page-number" data-testid="spine-title">
                              {t('editor.page.spine', { title: spine })}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="spread__page-number" data-testid="page-number">
                          {index === 0
                            ? t('editor.page.coverLabel')
                            : t('editor.page.label', { number: index + 1 })}
                        </span>
                      )}
                      {index > 0 && (
                        <button
                          type="button"
                          className="button button--quiet"
                          aria-label={t('editor.page.changeTemplateLabel', { number: index + 1 })}
                          onClick={() => {
                            if (mode === 'crop') finishCrop();
                            setTemplatePage(index);
                            setDialog('template');
                          }}
                        >
                          {t('editor.page.changeTemplate')}
                        </button>
                      )}
                      {index > 0 && !hasCaption(page) && captionPage !== page.id && (
                        <button
                          type="button"
                          className="button button--quiet"
                          aria-label={t('editor.page.addCaptionLabel', { number: index + 1 })}
                          onClick={() => setCaptionPage(page.id)}
                        >
                          {t('editor.page.addCaption')}
                        </button>
                      )}
                    </div>
                    {/* D-34: on a phone, under the second page of each pair */}
                    {phone && index > 0 && index % 2 === 0 && (
                      <div className="spread__page-actions">
                        <button
                          type="button"
                          className="button button--secondary"
                          onClick={() => addPagesAfter(spreadOfPage(index))}
                        >
                          {t('editor.page.addTwo', { number: index + 1 })}
                        </button>
                        {moveButtons(spreadOfPage(index))}
                        <button
                          type="button"
                          className="button button--quiet"
                          onClick={() => {
                            setDeleteTarget(spreadOfPage(index));
                            setDialog('delete');
                          }}
                        >
                          {t('editor.page.deleteTwo', { first: index, last: index + 1 })}
                        </button>
                        <button
                          type="button"
                          className="button button--quiet"
                          onClick={() => {
                            if (mode === 'crop') finishCrop();
                            setSelected(null);
                            setMode('idle');
                            setOpenPair(null);
                            requestAnimationFrame(() => {
                              const closed = pagesRef.current?.querySelector<HTMLElement>(
                                `[data-page-index="${index - 1}"]`,
                              );
                              closed?.focus({ preventScroll: true });
                              closed?.scrollIntoView({ block: 'center' });
                            });
                          }}
                        >
                          {t('editor.page.close')}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {selected && selectedContent && mode === 'crop' && (
              <div className="editor__crop" role="group" aria-label={t('editor.crop.title')}>
                <BackCancelsCrop onCancel={cancelCrop} />
                <label className="editor__zoom">
                  {t('editor.crop.zoom')}
                  <input
                    type="range"
                    min={100}
                    max={MAX_ZOOM * 100}
                    step={5}
                    value={Math.round(selectedContent.crop.zoom * 100)}
                    onChange={(event) =>
                      cropPreview({
                        ...selectedContent.crop,
                        zoom: Number(event.target.value) / 100,
                      })
                    }
                  />
                  <span>{Math.round(selectedContent.crop.zoom * 100)} %</span>
                </label>
                <button
                  type="button"
                  className="button button--quiet"
                  onClick={() => cropPreview(CENTERED)}
                >
                  {t('editor.crop.reset')}
                </button>
                <button type="button" className="button" onClick={finishCrop}>
                  {t('editor.crop.done')}
                </button>
                <p className="editor__help">
                  {t('editor.crop.help')} {t('editor.crop.original')}
                </p>
              </div>
            )}

            {current > 0 && !phone && (
              <div className="editor__spread-actions">
                <button
                  type="button"
                  className="button button--quiet"
                  disabled={current <= 1}
                  onClick={() => {
                    editor.apply(moveSpread(layout, current, current - 1));
                    setSpread(current - 1);
                  }}
                >
                  {t('editor.spread.moveLeft')}
                </button>
                <button
                  type="button"
                  className="button button--quiet"
                  disabled={current >= count - 1}
                  onClick={() => {
                    editor.apply(moveSpread(layout, current, current + 1));
                    setSpread(current + 1);
                  }}
                >
                  {t('editor.spread.moveRight')}
                </button>
                <button
                  type="button"
                  className="button button--quiet"
                  onClick={() => {
                    setDeleteTarget(current);
                    setDialog('delete');
                  }}
                >
                  {t('editor.spread.delete')}
                </button>
              </div>
            )}
          </section>

          <aside
            className={`panel${mode === 'choose' ? ' panel--choosing' : ''}`}
            aria-label={t('editor.photos.title')}
          >
            <h2 className="panel__title">{t('editor.photos.title')}</h2>
            <p className="panel__count" data-testid="unplaced-count">
              {notPlaced > 0
                ? t('editor.photos.unplaced', { count: notPlaced })
                : t('editor.photos.allPlaced')}
            </p>
            {!selected && notPlaced > 0 && (
              <p className="panel__hint">{t('editor.photos.selectFirst')}</p>
            )}
            {mode === 'choose' && selected && (
              <div className="panel__choose" role="status">
                <strong>{t('editor.photos.choose')}</strong>
                <span>
                  {t(phone ? 'editor.photos.chooseHintPhone' : 'editor.photos.chooseHint')}
                </span>
                <button
                  type="button"
                  className="button button--quiet"
                  onClick={() => {
                    setMode('idle');
                    if (!selectedContent) setSelected(null);
                  }}
                >
                  {t('editor.photos.cancel')}
                </button>
              </div>
            )}
            <ul className="panel__photos">
              {/* Photos not placed yet come first */}
              {[...fingerprints]
                .sort((a, b) => Number(placed.has(a)) - Number(placed.has(b)))
                .map((fingerprint) => (
                  <PanelPhoto
                    key={fingerprint}
                    fingerprint={fingerprint}
                    photo={byFingerprint.get(fingerprint) ?? null}
                    placed={placed.has(fingerprint)}
                    canPlace={selected !== null}
                    choosing={phone && mode === 'choose'}
                    onPlace={onPlace}
                  />
                ))}
            </ul>
          </aside>
        </div>

        {!phone && (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onStripEnd}
            accessibility={{
              announcements: stripAnnouncements,
              screenReaderInstructions: stripInstructions,
            }}
          >
            {/* The cover is not sortable: it always stays first */}
            <SortableContext
              items={Array.from({ length: count - 1 }, (_, i) => spreadSortId(layout, i + 1))}
              strategy={rectSortingStrategy}
            >
              <nav className="strip" aria-label={t('editor.spread.stripLabel')}>
                <ol className="strip__list">
                  {Array.from({ length: count }, (_, s) => (
                    <StripItem
                      key={s === 0 ? 'cover' : spreadSortId(layout, s)}
                      spread={s}
                      sortId={s === 0 ? null : spreadSortId(layout, s)}
                      pages={spreadPages(layout, s).map((i) => layout.pages[i]!)}
                      firstIndex={spreadPages(layout, s)[0]!}
                      albumTitle={album.title}
                      byFingerprint={byFingerprint}
                      size={size}
                      current={s === current}
                      label={spreadLabel(s)}
                      onGo={onGo}
                    />
                  ))}
                </ol>
                <p className="strip__hint">{t('editor.spread.dragHint')}</p>
              </nav>
            </SortableContext>
          </DndContext>
        )}

        {dialog === 'template' && layout.pages[templatePage] && (
          <TemplateDialog
            page={layout.pages[templatePage]!}
            onClose={() => setDialog(null)}
            onChoose={(template) => {
              setDialog(null);
              editor.apply(changeTemplate(layout, templatePage, template));
              setSelected(null);
              setMode('idle');
            }}
          />
        )}
        {dialog === 'delete' && (
          <Dialog
            title={t('editor.deleteSpread.title')}
            onClose={() => setDialog(null)}
            testId="delete-spread-dialog"
            actions={
              <>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => setDialog(null)}
                >
                  {t('editor.deleteSpread.cancel')}
                </button>
                <button
                  type="button"
                  className="button button--danger"
                  onClick={() => {
                    setDialog(null);
                    const next = removeSpread(layout, deleteTarget);
                    // Never fewer than two inside pages
                    editor.apply(next.pages.length < 3 ? addSpread(next, 0) : next);
                    // On a phone the screen stays where it is: every page is listed, and the
                    // focus goes to the pair just before the removed one, not back to the top
                    // of the book (A-v079-01), closed since EV-124
                    if (phone) {
                      setSelected(null);
                      setMode('idle');
                      setOpenPair(null);
                      const before = Math.max(0, 2 * deleteTarget - 3);
                      requestAnimationFrame(() => {
                        const target = pagesRef.current?.querySelector<HTMLElement>(
                          `[data-page-index="${before}"]`,
                        );
                        target?.focus({ preventScroll: true });
                        target?.scrollIntoView({ block: 'center' });
                      });
                    } else goSpread(Math.min(deleteTarget, spreadCount(next) - 1));
                  }}
                >
                  {t('editor.deleteSpread.confirm')}
                </button>
              </>
            }
          >
            <p>{t('editor.deleteSpread.text')}</p>
          </Dialog>
        )}
        {dialog === 'export' && (
          <ExportDialog
            album={{ ...album, layout }}
            byFingerprint={byFingerprint}
            onClose={() => setDialog(null)}
            onGoToPage={(pageIndex, slot) => {
              setDialog(null);
              goSpread(spreadOfPage(pageIndex));
              if (phone && pageIndex === BACK)
                requestAnimationFrame(() =>
                  pagesRef.current
                    ?.querySelector(`[data-page-index="${BACK}"]`)
                    ?.scrollIntoView({ block: 'start' }),
                );
              // The photo itself, with « Changer la photo » at hand (D-97)
              if (slot !== undefined) setSelected({ page: pageIndex, slot });
            }}
          />
        )}
        {dialog === 'refill' && (
          <Dialog
            title={t('editor.refill.title')}
            onClose={() => setDialog(null)}
            actions={
              <>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => setDialog(null)}
                >
                  {t('editor.refill.cancel')}
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    setDialog(null);
                    fill();
                  }}
                >
                  {t('editor.refill.confirm')}
                </button>
              </>
            }
          >
            <p>{t('editor.refill.text')}</p>
          </Dialog>
        )}
      </main>
    </DndContext>
  );
}
