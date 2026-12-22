import { useDroppable } from '@dnd-kit/core';
import {
  Fragment,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { usePhotoLabel } from '../library/PhotoTile';
import type { PhotoRecord } from '../library/types';
import { useThumbnailUrl } from '../library/useObjectUrls';
import {
  TEMPLATES,
  TEXT_FIT,
  cropStyle,
  hasCaption,
  lowQuality,
  slotBox,
  slotMm,
  textSize,
} from './layout';
import { SQUARE_30, type Box, type Crop, type Page, type PageSize } from './types';

export interface SlotRef {
  page: number;
  slot: number;
}

const boxStyle = (box: Box): CSSProperties => ({
  left: `${box.x}%`,
  top: `${box.y}%`,
  width: `${box.w}%`,
  height: `${box.h}%`,
});

const EMPTY_PHOTO = { name: '', takenAt: 0, status: 'ok', dateEstimated: false } as PhotoRecord;

/** The picture of a photo inside its slot, cropped so that it always fills the slot. */
function SlotPicture({
  photo,
  page,
  slot,
  crop,
  size,
}: {
  photo: PhotoRecord;
  page: Page;
  slot: number;
  crop: Crop;
  size: PageSize;
}) {
  const url = useThumbnailUrl(photo.id);
  const style = cropStyle(photo, slotMm(page.template, slot, size, hasCaption(page)), crop);
  if (!url) return <span className="slot__placeholder" />;
  return (
    <img
      className="slot__img"
      src={url}
      alt=""
      draggable={false}
      style={{
        width: `${style.width}%`,
        height: `${style.height}%`,
        left: `${style.left}%`,
        top: `${style.top}%`,
      }}
    />
  );
}

interface SlotProps {
  page: Page;
  pageIndex: number;
  slot: number;
  photo: PhotoRecord | null;
  missing: boolean;
  selected: boolean;
  cropping: boolean;
  interactive: boolean;
  size: PageSize;
  onSelect(ref: SlotRef): void;
  onCropPreview?(crop: Crop): void;
  onCropKey?(event: KeyboardEvent<HTMLElement>): void;
}

function Slot({
  page,
  pageIndex,
  slot,
  photo,
  missing,
  selected,
  cropping,
  interactive,
  size,
  onSelect,
  onCropPreview,
  onCropKey,
}: SlotProps) {
  const { t } = useTranslation();
  const content = page.slots[slot] ?? null;
  const captioned = hasCaption(page);
  const box = slotBox(page.template, slot, captioned)!;
  const total = page.slots.length;
  const photoLabel = usePhotoLabel(photo ?? EMPTY_PHOTO);
  const { setNodeRef, isOver } = useDroppable({
    id: `slot:${pageIndex}:${slot}`,
    data: { page: pageIndex, slot },
    disabled: !interactive,
  });
  const drag = useRef<{ x: number; y: number; crop: Crop } | null>(null);

  const isBack = page.template === 'back';
  const label = content
    ? t(isBack ? 'editor.slot.backLabel' : 'editor.slot.label', {
        number: slot + 1,
        total,
        photo: photo ? photoLabel : t('editor.slot.missing'),
      })
    : t(isBack ? 'editor.slot.backEmpty' : 'editor.slot.empty', { number: slot + 1, total });
  const warn =
    content && photo && lowQuality(photo, page.template, slot, content.crop, size, captioned);
  // The visible warning is part of the name (WCAG 2.5.3, label in name)
  const name = warn ? `${label}. ${t('editor.slot.lowQuality')}` : label;

  // Dragging the picture moves the visible part (crop mode only)
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (!cropping || !content) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, crop: content.crop };
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const start = drag.current;
    if (!start || !photo || !onCropPreview) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const style = cropStyle(photo, slotMm(page.template, slot, size, captioned), start.crop);
    const overflowX = ((style.width - 100) / 100) * rect.width;
    const overflowY = ((style.height - 100) / 100) * rect.height;
    onCropPreview({
      zoom: start.crop.zoom,
      x: overflowX > 0 ? start.crop.x - (event.clientX - start.x) / overflowX : start.crop.x,
      y: overflowY > 0 ? start.crop.y - (event.clientY - start.y) / overflowY : start.crop.y,
    });
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  const className = [
    'slot',
    content ? 'slot--filled' : 'slot--empty',
    selected ? 'slot--selected' : '',
    cropping ? 'slot--cropping' : '',
    isOver ? 'slot--over' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const inner = (
    <>
      {content && photo && (
        <SlotPicture photo={photo} page={page} slot={slot} crop={content.crop} size={size} />
      )}
      {content && missing && <span className="slot__missing">{t('editor.slot.missing')}</span>}
      {!content && interactive && (
        <span className="slot__add" aria-hidden="true">
          +
        </span>
      )}
      {warn && interactive && (
        <span className="slot__warn" data-testid="quality-warning">
          {t('editor.slot.lowQuality')}
        </span>
      )}
    </>
  );

  if (!interactive) {
    return (
      <div className={className} style={boxStyle(box)}>
        {inner}
      </div>
    );
  }
  return (
    <div ref={setNodeRef} className="slot-wrap" style={boxStyle(box)}>
      <button
        type="button"
        className={className}
        aria-label={name}
        aria-pressed={selected}
        data-testid="slot"
        data-fingerprint={content?.fingerprint ?? ''}
        onClick={() => onSelect({ page: pageIndex, slot })}
        onKeyDown={cropping ? onCropKey : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {inner}
      </button>
    </div>
  );
}

interface PageViewProps {
  page: Page;
  pageIndex: number;
  albumTitle: string;
  byFingerprint: Map<string, PhotoRecord>;
  /** Trim size of the album's pages (EV-05); square 30 × 30 cm by default */
  size?: PageSize;
  interactive?: boolean;
  selected?: SlotRef | null;
  cropping?: boolean;
  onSelect?(ref: SlotRef): void;
  onCropPreview?(crop: Crop): void;
  onCropKey?(event: KeyboardEvent<HTMLElement>): void;
  onTextFocus?(): void;
  onTextChange?(box: number, text: string): void;
  onTextBlur?(): void;
  /** Shows the caption field of a page that has none yet (D-33) */
  captionOpen?: boolean;
  /** Drawn over the page (« Made with Ambrea » on the back cover) */
  children?: ReactNode;
}

/** One square page, drawn from its template (boxes in % of the page). */
export function PageView({
  page,
  pageIndex,
  albumTitle,
  byFingerprint,
  size = SQUARE_30,
  interactive = false,
  selected = null,
  cropping = false,
  onSelect = () => undefined,
  onCropPreview,
  onCropKey,
  onTextFocus,
  onTextChange,
  onTextBlur,
  captionOpen = false,
  children,
}: PageViewProps) {
  const { t } = useTranslation();
  const template = TEMPLATES[page.template];
  const [focused, setFocused] = useState<number | null>(null);
  const counterId = useId();
  return (
    <div
      className={`page page--${page.template}`}
      style={{ aspectRatio: `${size.w} / ${size.h}` }}
      data-testid={interactive ? (page.template === 'back' ? 'back-cover' : 'page') : undefined}
    >
      {template.slots.map((_, slot) => {
        const content = page.slots[slot] ?? null;
        const photo = content ? (byFingerprint.get(content.fingerprint) ?? null) : null;
        const isSelected = selected?.page === pageIndex && selected.slot === slot;
        return (
          <Slot
            key={slot}
            page={page}
            pageIndex={pageIndex}
            slot={slot}
            photo={photo}
            missing={Boolean(content) && !photo}
            selected={isSelected}
            cropping={isSelected && cropping}
            interactive={interactive}
            size={size}
            onSelect={onSelect}
            onCropPreview={onCropPreview}
            onCropKey={onCropKey}
          />
        );
      })}
      {template.texts.map((box, i) => {
        const raw = page.texts[i] ?? null;
        const value = box.role === 'title' ? (raw ?? albumTitle) : (raw ?? '');
        const className = `page__text page__text--${box.role}`;
        const style = {
          ...boxStyle(box),
          '--text-size': textSize(box.role, value),
        } as CSSProperties;
        // An empty caption is invisible (D-33), unless it is about to be written
        const empty = box.role === 'caption' && !value.trim();
        if (empty && !(interactive && (captionOpen || focused === i))) return null;
        if (!interactive) {
          return (
            <div key={i} className={className} style={style}>
              {value}
            </div>
          );
        }
        const field = (
          <textarea
            key={i}
            className={box.role === 'title' ? `${className} page__text--editable` : className}
            style={style}
            // D-35: typing stops at the limit; a longer text saved before is never cut
            maxLength={Math.max(TEXT_FIT[box.role].max, value.length)}
            autoFocus={box.role === 'caption' && captionOpen}
            value={value}
            rows={1}
            aria-label={t(
              box.role === 'title'
                ? 'editor.text.title'
                : page.template === 'back'
                  ? 'editor.text.back'
                  : 'editor.text.caption',
            )}
            // A-v079-04: the counter is read with the field by a screen reader
            aria-describedby={`${counterId}-${i}`}
            placeholder={box.role === 'caption' ? t('editor.text.placeholder') : undefined}
            onFocus={() => {
              setFocused(i);
              onTextFocus?.();
            }}
            onChange={(event) => onTextChange?.(i, event.target.value.replace(/\n/g, ' '))}
            // A text has one line: « Entrée » confirms it, like the ✓ button (EV-81)
            onKeyDown={(event) => {
              // A keyboard still composing a word (phone, Japanese) uses « Entrée » for itself
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
            onBlur={() => {
              setFocused(null);
              onTextBlur?.();
            }}
          />
        );
        // Always in the page, so a screen reader reads it on the first focus; seen only while
        // typing (A-v079-04, review of PR #35)
        const counter = (
          <span
            id={`${counterId}-${i}`}
            className={focused === i ? 'page__counter' : 'page__counter visually-hidden'}
            data-testid="text-counter"
            // Announced only once the limit is reached, not at every keystroke
            aria-live={value.length >= TEXT_FIT[box.role].max ? 'polite' : 'off'}
          >
            {t('editor.text.counter', { length: value.length, max: TEXT_FIT[box.role].max })}
          </span>
        );
        // EV-81: ✓ confirms the text while it is written (touching outside still does).
        // For touch: the keyboard confirms with « Entrée », and leaving the text to reach ✓
        // would confirm it anyway (review of PR #48)
        const done = (testId: string, label: string) => (
          <button
            type="button"
            className="page__done"
            aria-label={label}
            aria-hidden="true"
            tabIndex={-1}
            data-testid={testId}
            style={{ left: `${box.x + box.w}%`, top: `${box.y}%` }}
            // Keeps the focus in the text until the touch ends, then leaves it: saved
            onPointerDown={(event) => event.preventDefault()}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => (document.activeElement as HTMLElement | null)?.blur()}
          >
            ✓
          </button>
        );
        if (box.role !== 'title') {
          return (
            <Fragment key={i}>
              {field}
              {counter}
              {/* EV-81: ✓ confirms the caption while it is written (touching outside still does) */}
              {focused === i && done('caption-done', t('editor.text.done'))}
            </Fragment>
          );
        }
        // The cover title says it can be changed: a pencil, and a touch opens the field (A-RM-08)
        return (
          <Fragment key={i}>
            {field}
            {counter}
            {/* A-v200b7-02: while the title is written, the pencil becomes ✓, as for a caption */}
            {focused === i ? (
              done('title-done', t('editor.text.doneTitle'))
            ) : (
              <span
                className="page__edit"
                aria-hidden="true"
                data-testid="title-pencil"
                style={{ left: `${box.x + box.w}%`, top: `${box.y}%` }}
              >
                ✎
              </span>
            )}
          </Fragment>
        );
      })}
      {children}
    </div>
  );
}
