import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { albumWithPhotos, layoutInDb, openExport } from './editor-helpers';
import { choosePhotos, loadFolder } from './helpers';

// Campaign TF-J4.5 (docs/tests/campagne-TF-J4.5.md): HEIC photos (iPhone), the `[auto]` cases.
// Chromium cannot decode HEIC: everything goes through libheif (WebAssembly, hosted in the app).
const HEIC_DIR = path.resolve('tests/fixtures/heic');
const HEIC_FILES = ['IMG_9001.HEIC', 'IMG_9002.heic', 'IMG_9003.HEIC', 'vacances.heif'].map((f) =>
  path.join(HEIC_DIR, f),
);

async function tileSizes(page: Page) {
  return page
    .locator('.tile__img')
    .evaluateAll((imgs) =>
      (imgs as HTMLImageElement[]).map((img) => [img.naturalWidth, img.naturalHeight]),
    );
}

test.describe('Photos HEIC (J4.5)', () => {
  test('E2E-J45-01 a folder of HEIC: thumbnails, right way up, at their EXIF date; decoder loaded on demand (TF-J45-01, 02, 06)', async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    await page.goto('./');
    // No HEIC yet: the decoder is not loaded
    expect(requests.some((url) => /libheif/i.test(url))).toBe(false);
    await loadFolder(page, HEIC_DIR);
    await page.getByRole('button', { name: 'OK' }).click();
    await expect(page.locator('.tile__img')).toHaveCount(4);
    await expect(page.getByTestId('unsupported-tile')).toHaveCount(0);
    await expect.poll(async () => (await tileSizes(page)).filter(([w]) => w! > 0).length).toBe(4);
    const sizes = await tileSizes(page);
    // IMG_9002 (portrait pixels) and IMG_9003 (landscape pixels turned by irot) stand up;
    // the two others are wider than high
    expect(sizes.filter(([w, h]) => h! > w!)).toHaveLength(2);
    expect(sizes.filter(([w, h]) => w! > h!)).toHaveLength(2);
    // Grouped under their capture year (EXIF), not under the file date
    await expect(page.getByRole('heading', { name: /2025/ }).first()).toBeVisible();
    // Only files of the app: no other site (CSP, rule 3)
    const origin = new URL(page.url()).origin;
    expect(requests.filter((url) => !url.startsWith(origin) && !url.startsWith('blob:'))).toEqual(
      [],
    );
  });

  test('E2E-J45-02 the large view of a HEIC is sharp, in full definition (TF-J45-03)', async ({
    page,
  }) => {
    await page.goto('./');
    await loadFolder(page, HEIC_DIR);
    await page.getByRole('button', { name: 'OK' }).click();
    await page.locator('.tile__img').first().dblclick();
    const viewer = page.getByRole('dialog', { name: 'Photo en grand' });
    await expect(viewer).toBeVisible();
    await expect
      .poll(() =>
        viewer
          .locator('img')
          .last()
          .evaluate((img) => Math.max((img as HTMLImageElement).naturalWidth, 0)),
      )
      .toBeGreaterThanOrEqual(600);
  });

  test('E2E-J45-03 HEIC chosen on the phone are copied and kept after a reload (TF-J45-04, EV-29)', async ({
    page,
  }) => {
    await page.goto('./');
    await choosePhotos(page, HEIC_FILES);
    await expect(page.locator('.tile__img')).toHaveCount(4);
    await page.reload();
    await page.getByRole('button', { name: 'Ma bibliothèque' }).first().click();
    await expect(page.locator('.tile__img')).toHaveCount(4);
    await expect(page.getByTestId('unsupported-tile')).toHaveCount(0);
  });

  test('E2E-J45-04 a HEIC in an album: laid out, then exported in full definition (TF-J45-05)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.goto('./');
    await loadFolder(page, HEIC_DIR);
    await page.getByRole('button', { name: 'OK' }).click();
    await albumWithPhotos(page, 'iPhone', 4);
    await page.getByRole('button', { name: 'Mettre en page' }).click();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
    const layout = await layoutInDb(page, 'iPhone');
    expect(layout!.pages.flatMap((p) => p.slots).filter(Boolean)).toHaveLength(4);
    // Read from the originals (not the thumbnails): no « floue » warning for 800 × 600 photos
    // printed small would be wrong to promise, so only the export itself is checked
    await openExport(page);
    await page.getByRole('radio', { name: /PDF à partager/ }).check();
    const downloading = page.waitForEvent('download');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Créer le fichier', exact: true })
      .click();
    const download = await downloading;
    await expect(page.getByText('Votre fichier est prêt.')).toBeVisible();
    const pdf = await PDFDocument.load(await readFile((await download.path())!));
    // And the back cover, filled by the automatic layout (EV-131)
    expect(pdf.getPageCount()).toBe(layout!.pages.length + 1);
    // No « reduced » note: the HEIC originals were decoded, not replaced by their thumbnails
    await expect(page.getByRole('dialog')).not.toContainText(/aperçu|réduite/i);
  });
});
