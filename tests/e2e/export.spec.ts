import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { expect, test, type Download, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { albumWithPhotos, layoutInDb } from './editor-helpers';
import { loadFolder } from './helpers';

const MM = 72 / 25.4;

async function bytesOf(download: Download): Promise<Buffer> {
  return readFile((await download.path())!);
}

async function openExport(page: Page) {
  await page.getByRole('button', { name: 'Imprimer ou partager', exact: true }).click();
  await expect(page.getByRole('dialog', { name: "Exporter l'album" })).toBeVisible();
}

async function runExport(page: Page): Promise<Download> {
  const downloading = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button', { name: 'Exporter', exact: true }).click();
  const download = await downloading;
  await expect(page.getByText('Votre fichier est prêt.')).toBeVisible();
  return download;
}

test.describe('Export (J4)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
    await loadFolder(page);
    await page.getByRole('button', { name: 'OK' }).click();
  });

  test('E2E-J4-01 format chosen on the album page (D-30); landscape pages; no Saal book of that shape', async ({
    page,
  }) => {
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
    await page.getByRole('button', { name: 'Créer un album' }).click();
    await page.getByLabel("Nom de l'album").fill('Paysage');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: /Ouvrir l'album Paysage/ }).click();
    await page.getByRole('button', { name: 'Modifier le format du livre' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('radio', { name: 'Carré 30 × 30 cm' })).toBeChecked();
    await dialog.getByRole('radio', { name: 'Paysage 28 × 21 cm' }).check();
    await dialog.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByTestId('album-format')).toHaveText('Format : Paysage 28 × 21 cm');

    await page.getByRole('button', { name: 'Ajouter des photos' }).click();
    for (let i = 0; i < 4; i++) await page.locator('.tile__open').nth(i).click();
    await page.getByRole('button', { name: 'Ajouter 4 photos' }).click();
    await page.getByRole('button', { name: 'Mettre en page' }).click();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
    const box = (await page.getByTestId('page').first().boundingBox())!;
    expect(box.width / box.height).toBeCloseTo(280 / 210, 1);

    await openExport(page);
    // The printer cannot make this format: its choice opens by itself (EV-21)
    await expect(page.getByTestId('export-printer-summary')).toHaveText(
      'Imprimeur : Saal Digital (changer)',
    );
    await expect(page.getByLabel('Imprimeur', { exact: true })).toHaveValue('saal');
    await expect(page.getByText(/ne propose pas de livre de ce format/)).toBeVisible();
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Exporter', exact: true }),
    ).toBeDisabled();
    await page.getByLabel('Imprimeur', { exact: true }).selectOption('generic');
    const pdf = await PDFDocument.load(await bytesOf(await runExport(page)), {
      updateMetadata: false,
    });
    // Generic: 280 × 210 mm plus 3 mm on every side
    expect(pdf.getPage(0).getWidth()).toBeCloseTo(286 * MM, 0);
    expect(pdf.getPage(0).getHeight()).toBeCloseTo(216 * MM, 0);
  });

  test('E2E-J4-02 PDF for Saal Digital, then the cover, then JPG pages and a PDF to share', async ({
    page,
  }) => {
    await albumWithPhotos(page, 'Été', 6);
    await page.getByRole('button', { name: 'Mettre en page' }).click();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
    const layout = (await layoutInDb(page, 'Été'))!;
    const total = layout.pages.length;

    await openExport(page);
    const results = await new AxeBuilder({ page })
      .include('[data-testid="export-dialog"]')
      .analyze();
    expect(
      results.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? '')),
    ).toEqual([]);
    await expect(page.getByLabel(/Made with Ambrea/)).toBeChecked();

    // Inside pages only, an even number, 30 × 30 cm + 3 mm of bleed, trim box in place
    const print = await runExport(page);
    expect(print.suggestedFilename()).toBe('Été - Saal Digital - pages intérieures.pdf');
    const pdf = await PDFDocument.load(await bytesOf(print), { updateMetadata: false });
    expect(pdf.getPageCount()).toBe(total - 1);
    expect(pdf.getPageCount() % 2).toBe(0);
    expect(pdf.getPage(0).getWidth()).toBeCloseTo(306 * MM, 0);
    expect(pdf.getPage(0).getTrimBox().width).toBeCloseTo(300 * MM, 0);
    expect(pdf.getProducer()).toBe('Ambrea');

    // The cover, apart
    const coverDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger la couverture (JPG)' }).click();
    const cover = await coverDownload;
    expect(cover.suggestedFilename()).toBe('Été - Saal Digital - couverture.jpg');
    const jpeg = await bytesOf(cover);
    expect(jpeg[0]).toBe(0xff);
    expect(jpeg[1]).toBe(0xd8);
    // No EXIF block (APP1 « Exif ») in the exported image
    expect(jpeg.includes(Buffer.from('Exif'))).toBe(false);
    await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();

    // JPG page by page: one archive with every page, cover included
    await openExport(page);
    await page.getByRole('radio', { name: /Images JPG page par page/ }).check();
    const zip = await runExport(page);
    expect(zip.suggestedFilename()).toBe('Été - pages JPG.zip');
    const archive = await bytesOf(zip);
    const end = archive.length - 22;
    expect(archive.readUInt32LE(end)).toBe(0x06054b50);
    expect(archive.readUInt16LE(end + 10)).toBe(total);
    expect(archive.includes(Buffer.from('Été - page 01.jpg'))).toBe(true);
    await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();

    // PDF to share: every page, no bleed, light
    await openExport(page);
    await page.getByRole('radio', { name: /PDF à partager/ }).check();
    const share = await runExport(page);
    expect(share.suggestedFilename()).toBe('Été - à partager.pdf');
    const light = await PDFDocument.load(await bytesOf(share), { updateMetadata: false });
    expect(light.getPageCount()).toBe(total);
    expect(light.getPage(0).getWidth()).toBeCloseTo(300 * MM, 0);
    expect((await bytesOf(share)).length).toBeLessThan(5 * 1024 * 1024);
  });

  test('E2E-J4-03 the colophon setting is kept with the album', async ({ page }) => {
    await albumWithPhotos(page, 'Mention', 2);
    await page.getByRole('button', { name: 'Mettre en page' }).click();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
    await openExport(page);
    await page.getByLabel(/Made with Ambrea/).uncheck();
    await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
    await page.reload();
    await page.getByRole('navigation').getByRole('button', { name: 'Mention' }).click();
    await page.getByRole('button', { name: 'Mettre en page' }).click();
    await openExport(page);
    await expect(page.getByLabel(/Made with Ambrea/)).not.toBeChecked();
  });
});
