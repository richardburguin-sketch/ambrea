// Generates SYNTHETIC test photos (never real family photos – CLAUDE.md rule 2).
// Usage: npm run fixtures [-- --count 300 --out tests/fixtures/photos --if-stale]
// --if-stale (run before `npm test` and `npm run e2e`): only when this script has changed since the
// photos were made. They are not in Git: a PC kept old ones, and E2E-14 failed there (A-B10-01)
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import piexif from 'piexifjs';
import sharp from 'sharp';

const YEARS = [2022, 2023, 2024];

/** Deterministic pseudo-random generator so fixtures are identical between runs. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const pad = (n, w = 2) => String(n).padStart(w, '0');

function exifDate(d) {
  return `${d.getUTCFullYear()}:${pad(d.getUTCMonth() + 1)}:${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

async function makeJpeg({ width, height, hue, label }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="hsl(${hue},55%,62%)"/><stop offset="1" stop-color="hsl(${(hue + 60) % 360},55%,38%)"/>
    </linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <text x="50%" y="50%" font-family="sans-serif" font-size="${Math.round(Math.min(width, height) / 8)}"
      fill="white" text-anchor="middle" dominant-baseline="middle">${label}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 70 }).toBuffer();
}

function withExif(jpeg, { date, orientation, width, height }) {
  const exif = {
    '0th': {
      [piexif.ImageIFD.Make]: 'FixtureCam',
      [piexif.ImageIFD.Model]: 'Synthetic 1',
      [piexif.ImageIFD.Orientation]: orientation,
    },
    Exif: {
      [piexif.ExifIFD.DateTimeOriginal]: exifDate(date),
      [piexif.ExifIFD.PixelXDimension]: width,
      [piexif.ExifIFD.PixelYDimension]: height,
    },
  };
  const bytes = piexif.dump(exif);
  const inserted = piexif.insert(bytes, jpeg.toString('binary'));
  return Buffer.from(inserted, 'binary');
}

/**
 * @param {{ outDir: string, count?: number, seed?: number }} options
 * @returns {Promise<Array<object>>} manifest of generated files and their expected metadata
 */
export async function generateFixtures({ outDir, count = 300, seed = 42 }) {
  const random = rng(seed);
  await rm(outDir, { recursive: true, force: true });
  const manifest = [];

  for (let i = 0; i < count; i++) {
    const year = YEARS[i % YEARS.length];
    const date = new Date(
      Date.UTC(
        year,
        Math.floor(random() * 12),
        1 + Math.floor(random() * 28),
        Math.floor(random() * 24),
        Math.floor(random() * 60),
      ),
    );
    // Mostly small files to keep the suite fast; ~3 % large ones to test print resolution.
    const large = i % 33 === 0;
    const long = large ? 6000 : 800 + Math.floor(random() * 800);
    const short = Math.round(long * 0.75);
    const portrait = random() < 0.35;
    // ~10 % of photos are stored landscape but tagged as rotated (EXIF orientation 6 or 8)
    const rotated = !portrait && random() < 0.1;
    const width = portrait ? short : long;
    const height = portrait ? long : short;
    const orientation = rotated ? (random() < 0.5 ? 6 : 8) : 1;
    const name = `IMG_${pad(i + 1, 4)}.jpg`;
    const dir = path.join(outDir, String(year));
    await mkdir(dir, { recursive: true });
    const jpeg = await makeJpeg({
      width,
      height,
      hue: Math.floor(random() * 360),
      label: `#${i + 1}`,
    });
    await writeFile(path.join(dir, name), withExif(jpeg, { date, orientation, width, height }));
    manifest.push({
      file: `${year}/${name}`,
      takenAt: date.toISOString(),
      width,
      height,
      orientation,
      hasExif: true,
    });
  }

  // Edge cases
  await mkdir(path.join(outDir, 'divers'), { recursive: true });
  const noExif = await makeJpeg({ width: 1200, height: 900, hue: 200, label: 'no EXIF' });
  await writeFile(path.join(outDir, 'divers', 'SANS_EXIF.jpg'), noExif);
  manifest.push({
    file: 'divers/SANS_EXIF.jpg',
    takenAt: null,
    width: 1200,
    height: 900,
    orientation: 1,
    hasExif: false,
  });
  // A RAW file (not a real one): checks the "unsupported format" path (UT-05, E2E-14). HEIC is
  // shown since 0.8 (J4.5): its test photos are in tests/fixtures/heic/
  await writeFile(
    path.join(outDir, 'divers', 'APPAREIL.dng'),
    Buffer.from('II*\u0000raw-fake-fixture'),
  );
  manifest.push({ file: 'divers/APPAREIL.dng', unsupported: true });

  await writeFile(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}

/**
 * Synthetic screen captures and a panorama (D-23), in a folder of their own so the counts of the
 * main fixtures do not change. Two captures are hidden by default, the panorama is not.
 */
export async function generateScreenshots({ outDir }) {
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  const png = (width, height, hue, label) =>
    makeJpeg({ width, height, hue, label }).then((jpeg) => sharp(jpeg).png().toBuffer());
  // Found by its name
  await writeFile(
    path.join(outDir, 'Screenshot_20240512-101010.png'),
    await png(540, 1200, 30, 'capture'),
  );
  // Found by its screen shape, with no camera in its metadata
  await writeFile(path.join(outDir, '20240601_120000.png'), await png(540, 1170, 90, 'écran'));
  // A wide panorama taken with a camera: a real photo, never hidden
  const pano = await makeJpeg({ width: 1800, height: 600, hue: 150, label: 'pano' });
  await writeFile(
    path.join(outDir, 'PANO_20240701_100000.jpg'),
    withExif(pano, {
      date: new Date(Date.UTC(2024, 6, 1, 10)),
      orientation: 1,
      width: 1800,
      height: 600,
    }),
  );
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = (name, fallback) => {
    const idx = process.argv.indexOf(`--${name}`);
    return idx > -1 ? process.argv[idx + 1] : fallback;
  };
  const outDir = path.resolve(arg('out', 'tests/fixtures/photos'));
  const count = Number(arg('count', '300'));
  // Next to the photos, not among them: the tests load the whole folder
  const stampFile = `${outDir}.stamp`;
  const stamp = createHash('sha256')
    .update(await readFile(fileURLToPath(import.meta.url)))
    .update(String(count))
    .digest('hex');
  const made = await readFile(stampFile, 'utf8').catch(() => '');
  const present = await readFile(path.join(outDir, 'manifest.json')).catch(() => null);
  if (process.argv.includes('--if-stale') && made === stamp && present) process.exit(0);
  const manifest = await generateFixtures({ outDir, count });
  await generateScreenshots({ outDir: path.join(path.dirname(outDir), 'screenshots') });
  await writeFile(stampFile, stamp);
  console.log(`Generated ${manifest.length} fixture files in ${outDir}, and screen captures`);
}
