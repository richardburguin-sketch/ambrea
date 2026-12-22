import { useVirtualizer } from '@tanstack/react-virtual';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { currentLanguage } from '../i18n';
import { formatMonthYear } from '../i18n/format';
import { useAlbums } from '../albums/store';
import { buildGalleryRows, rowIndexOfPhoto, type GalleryRow } from './grouping';
import { PhotoTile } from './PhotoTile';
import type { PhotoRecord } from './types';

export const TILE_MIN = 150;
export const GAP = 8;
const YEAR_ROW = 64;
const MONTH_ROW = 48;
/** Width used before the first measure (and in jsdom) */
const DEFAULT_WIDTH = 1024;

interface GalleryProps {
  photos: PhotoRecord[];
  onOpen(index: number): void;
  onToggleFavorite(id: string): void;
  /** Photo to bring into view and focus (e.g. after closing the large view) */
  focusRequest?: { index: number; seq: number } | null;
  /** Selection mode (J2): click, Entrée or Espace selects the photo */
  selecting?: boolean;
  /**
   * Opens the large view while tiles select (D-18): double-click, long press or Entrée. Without
   * it, Entrée selects like Espace.
   */
  onEnlarge?(index: number): void;
  /** F shortcut for « Coup de cœur » (default: when not selecting). No heart on the thumbnails (D-19) */
  allowFavorite?: boolean;
  selectedIds?: ReadonlySet<string>;
  /** After the last photo */
  footer?: ReactNode;
}

const NO_SELECTION: ReadonlySet<string> = new Set();

function useElementWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width || DEFAULT_WIDTH;
}

/**
 * Virtualised gallery grouped by year and month (CT-03): only the rows in view are in the DOM,
 * so 8 000 photos scroll as smoothly as 80.
 * Keyboard: arrows move between photos, Enter opens, F toggles the favourite (CT-04).
 */
export function Gallery({
  photos,
  onOpen,
  onToggleFavorite,
  focusRequest,
  selecting = false,
  selectedIds = NO_SELECTION,
  footer,
  onEnlarge,
  allowFavorite = !selecting,
}: GalleryProps) {
  const { t } = useTranslation();
  const usage = useAlbums((s) => s.usage);
  const language = currentLanguage();
  const scrollRef = useRef<HTMLDivElement>(null);
  const width = useElementWidth(scrollRef);
  const columns = Math.max(1, Math.floor((width - 2 * GAP + GAP) / (TILE_MIN + GAP)));
  const tileSize = Math.floor((width - 2 * GAP - GAP * (columns - 1)) / columns);
  const rows = useMemo(() => buildGalleryRows(photos, columns), [photos, columns]);
  const [active, setActive] = useState(0);
  const pendingFocus = useRef<number | null>(null);

  const rowHeight = useCallback(
    (row: GalleryRow | undefined) =>
      row?.kind === 'year' || row?.kind === 'unknown'
        ? YEAR_ROW
        : row?.kind === 'month'
          ? MONTH_ROW
          : tileSize + GAP,
    [tileSize],
  );

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (i) => rowHeight(rows[i]),
    getItemKey: (i) => rows[i]?.key ?? i,
    overscan: 4,
  });

  useEffect(() => {
    virtualizer.measure();
  }, [virtualizer, tileSize, rows]);

  const activeIndex = Math.min(active, Math.max(0, photos.length - 1));

  const moveFocus = useCallback(
    (index: number) => {
      const target = Math.max(0, Math.min(photos.length - 1, index));
      setActive(target);
      pendingFocus.current = target;
      const rowIndex = rowIndexOfPhoto(rows, target);
      if (rowIndex >= 0) virtualizer.scrollToIndex(rowIndex, { align: 'auto' });
    },
    [photos.length, rows, virtualizer],
  );

  // Declared before the focus effect below, so a request is served in the same commit
  useEffect(() => {
    if (focusRequest) moveFocus(focusRequest.index);
    // Only when a new request arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest?.seq]);

  // Focus the photo once its row is rendered
  useEffect(() => {
    const index = pendingFocus.current;
    if (index === null) return;
    const button = scrollRef.current?.querySelector<HTMLButtonElement>(
      `[data-photo-index="${index}"]`,
    );
    if (button) {
      button.focus({ preventScroll: true });
      pendingFocus.current = null;
    }
  });

  const onTileKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
      const rowIndex = rowIndexOfPhoto(rows, index);
      const row = rows[rowIndex];
      const column = row?.kind === 'photos' ? index - row.start : 0;
      const photoRowAt = (from: number, step: number) => {
        for (let r = from + step; r >= 0 && r < rows.length; r += step) {
          const candidate = rows[r];
          if (candidate?.kind === 'photos') return candidate;
        }
        return null;
      };
      let target: number | null = null;
      switch (event.key) {
        case 'ArrowRight':
          target = index + 1;
          break;
        case 'ArrowLeft':
          target = index - 1;
          break;
        case 'ArrowDown': {
          const next = photoRowAt(rowIndex, 1);
          if (next) target = Math.min(next.start + column, next.end - 1);
          break;
        }
        case 'ArrowUp': {
          const previous = photoRowAt(rowIndex, -1);
          if (previous) target = Math.min(previous.start + column, previous.end - 1);
          break;
        }
        case 'Home':
          target = 0;
          break;
        case 'End':
          target = photos.length - 1;
          break;
        case ' ':
          if (selecting) {
            event.preventDefault();
            onOpen(index);
          }
          return;
        case 'Enter':
          if (selecting && onEnlarge) {
            event.preventDefault();
            onEnlarge(index);
          }
          return;
        case 'f':
        case 'F': {
          const photo = photos[index];
          if (photo && allowFavorite && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventDefault();
            onToggleFavorite(photo.id);
          }
          return;
        }
        default:
          return;
      }
      event.preventDefault();
      if (target !== null) moveFocus(target);
    },
    [rows, photos, moveFocus, onToggleFavorite, onOpen, onEnlarge, selecting, allowFavorite],
  );

  const items = virtualizer.getVirtualItems();
  const activeRendered = items.some((item) => {
    const row = rows[item.index];
    return row?.kind === 'photos' && activeIndex >= row.start && activeIndex < row.end;
  });
  const firstRenderedPhoto = items
    .map((item) => rows[item.index])
    .find((row): row is Extract<GalleryRow, { kind: 'photos' }> => row?.kind === 'photos')?.start;
  const tabbableIndex = activeRendered ? activeIndex : (firstRenderedPhoto ?? 0);

  return (
    <div
      ref={scrollRef}
      className="gallery"
      role="region"
      aria-label={t('gallery.label')}
      aria-describedby="gallery-keyboard-hint"
      data-testid="gallery"
    >
      <div className="gallery__inner" style={{ height: virtualizer.getTotalSize() }}>
        {items.map((item) => {
          const row = rows[item.index];
          if (!row) return null;
          return (
            <div
              key={item.key}
              className={`gallery__row gallery__row--${row.kind}`}
              style={{ transform: `translateY(${item.start}px)`, height: item.size }}
            >
              {row.kind === 'year' && (
                <h2 className="gallery__year" data-testid="year-heading" data-year={row.year}>
                  <span>{row.year}</span>
                  <span className="gallery__count">
                    {t('gallery.photoCount', { count: row.count })}
                  </span>
                </h2>
              )}
              {row.kind === 'unknown' && (
                <h2 className="gallery__year" data-testid="unknown-heading">
                  <span>{t('gallery.unknownDate')}</span>
                  <span className="gallery__count">
                    {t('gallery.photoCount', { count: row.count })}
                  </span>
                </h2>
              )}
              {row.kind === 'month' && (
                <h3
                  className="gallery__month"
                  data-testid="month-heading"
                  data-month={`${row.year}-${String(row.month + 1).padStart(2, '0')}`}
                >
                  <span>{formatMonthYear(row.year, row.month, language)}</span>
                  <span className="gallery__count">
                    {t('gallery.photoCount', { count: row.count })}
                  </span>
                </h3>
              )}
              {row.kind === 'photos' &&
                photos.slice(row.start, row.end).map((photo, offset) => (
                  <PhotoTile
                    key={photo.id}
                    photo={photo}
                    index={row.start + offset}
                    size={tileSize}
                    tabbable={row.start + offset === tabbableIndex}
                    usage={photo.fingerprint ? (usage.get(photo.fingerprint) ?? 0) : 0}
                    selecting={selecting}
                    selected={selectedIds.has(photo.id)}
                    onOpen={onOpen}
                    onEnlarge={onEnlarge}
                    // D-19: the heart is in the large view and the selection bar
                    allowFavorite={false}
                    onToggleFavorite={onToggleFavorite}
                    onKeyDown={onTileKeyDown}
                  />
                ))}
            </div>
          );
        })}
      </div>
      {footer}
    </div>
  );
}
