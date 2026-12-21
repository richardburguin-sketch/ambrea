import { color } from '../ui/brand/tokens';

/**
 * A screen capture joined to a feedback (EV-84, D-72): an image of 5 MB at most, re-encoded as a
 * JPEG of 2,000 px at most. Re-encoding keeps only the pixels: the place and every other
 * metadata of the file are left behind.
 */

export const CAPTURE_MAX_BYTES = 5 * 1024 * 1024;
export const CAPTURE_MAX_SIDE = 2000;
/** Beyond this, an image is refused before drawing it (a small file can hide huge pixels) */
export const CAPTURE_MAX_PIXELS = 50_000_000;

export type CaptureProblem = 'tooBig' | 'notImage';

export class CaptureError extends Error {
  constructor(readonly problem: CaptureProblem) {
    super(problem);
    this.name = 'CaptureError';
  }
}

/** Size of the re-encoded image: the longest side at 2,000 px at most, never enlarged */
export function captureSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, CAPTURE_MAX_SIDE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

type Decode = (file: Blob) => Promise<ImageBitmap>;
type Encode = (image: ImageBitmap, width: number, height: number) => Promise<Blob>;

const PAGE_WHITE = color.white;

const decodeImage: Decode = (file) => createImageBitmap(file);

const encodeJpeg: Encode = async (image, width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new CaptureError('notImage');
  // A transparent capture is drawn on the page's white, not on black (review of PR #52)
  context.fillStyle = PAGE_WHITE;
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.85),
  );
  if (!blob) throw new CaptureError('notImage');
  return blob;
};

/** Checks the chosen file and returns the JPEG to send (UT-B6-02) */
export async function prepareCapture(
  file: Blob,
  decode: Decode = decodeImage,
  encode: Encode = encodeJpeg,
): Promise<Blob> {
  if (file.size > CAPTURE_MAX_BYTES) throw new CaptureError('tooBig');
  let image: ImageBitmap;
  try {
    // Judged by its content, not by its name or announced type
    image = await decode(file);
  } catch {
    throw new CaptureError('notImage');
  }
  try {
    if (image.width * image.height > CAPTURE_MAX_PIXELS) throw new CaptureError('tooBig');
    const { width, height } = captureSize(image.width, image.height);
    const jpeg = await encode(image, width, height);
    if (jpeg.size > CAPTURE_MAX_BYTES) throw new CaptureError('tooBig');
    return jpeg;
  } finally {
    image.close();
  }
}
