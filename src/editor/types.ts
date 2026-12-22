/**
 * Page layout of an album (J3, decision D-14). Everything here is a setting saved in the album:
 * a photo is referenced by its fingerprint and never copied, a crop never touches the file
 * (CLAUDE.md rules 1 and 5), and captions belong to the album, not to the photo.
 */
export type TemplateId =
  'cover' | 'single-full' | 'single-caption' | 'two-side' | 'large-small' | 'grid-4' | 'back';

/** Templates offered for inside pages, in the order shown to the user */
export const INSIDE_TEMPLATES: TemplateId[] = [
  'single-full',
  'single-caption',
  'two-side',
  'large-small',
  'grid-4',
];

/** Box in % of the page (top-left origin), as described in templates.json */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TextBox extends Box {
  role: 'title' | 'caption';
}

export interface Template {
  slots: Box[];
  texts: TextBox[];
}

/**
 * Crop of a photo in its slot. The photo always covers the whole slot: `zoom` ≥ 1 enlarges it,
 * `x` and `y` (0 to 1) say which part of the overflow is kept: 0.5 is centred.
 */
export interface Crop {
  zoom: number;
  x: number;
  y: number;
}

export interface SlotContent {
  fingerprint: string;
  crop: Crop;
}

export interface Page {
  id: string;
  template: TemplateId;
  slots: (SlotContent | null)[];
  /**
   * One entry per text box of the template. On the cover, `null` means "the album name", so a
   * renamed album keeps a matching cover until the title is written by hand.
   */
  texts: (string | null)[];
}

/** pages[0] is the cover; inside pages come by two (spreads), so their number stays even. */
export interface Layout {
  pages: Page[];
  /**
   * Back cover (EV-125, D-102): an optional photo and an optional text. Apart from `pages`, whose
   * number stays even; absent on the albums made before, and until something is put on it.
   */
  back?: Page;
}

/** « Page index » of the back cover, which is not one of `pages` */
export const BACK = -1;

/** Size of the printed page (trim) in millimetres; depends on the album format (EV-05). */
export interface PageSize {
  w: number;
  h: number;
}

/** Square 30 × 30 cm, the format of every album made before EV-05 (decision D-09). */
export const SQUARE_30: PageSize = { w: 300, h: 300 };

export const MAX_ZOOM = 4;
export const MAX_TEXT = 300;
