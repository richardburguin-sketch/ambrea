import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { expect, test, type Download, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { albumWithPhotos, layoutInDb, openExport } from './editor-helpers';
import { choosePhotos, fixturePhotos } from './helpers';

// Lot 2.0.0-beta.18 « dos du livre et tranche » (campagne TF-B18, D-102, EV-125)

const MM = 72 / 25.4;
const extraWidth = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
    ['serious', 'critical'].includes(v.impact ?? ''),
  );
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/b18-${name}.png` });
};
const bytesOf = async (download: Download) => readFile((await download.path())!);

async function laidOut(page: Page, title: string, count: number) {
  await page.goto('./');
  await choosePhotos(page, fixturePhotos(count));
  await albumWithPhotos(page, title, count);
  await page.getByRole('button', { name: 'Mettre en page' }).click();
  await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
}

/** The automatic layout puts a photo there (EV-131): out, to start from an empty back cover */
async function emptyBack(page: Page) {
  await page.getByRole('button', { name: /^Dos du livre, IMG/ }).click();
  await page.getByRole('button', { name: 'Vider la case' }).click();
}

/** Puts the first photo of the album and a text on the back cover, once empty */
async function fillBack(page: Page, text: string) {
  // On a phone, the photos are still offered once the back cover is emptied
  if (!(await page.locator('.panel--choosing').isVisible()))
    await page.getByRole('button', { name: 'Dos du livre, vide : choisir une photo' }).click();
  await page.locator('.panel-photo__button').first().click();
  await page.getByRole('button', { name: 'Ajouter un texte au dos du livre' }).click();
  await page.getByRole('textbox', { name: 'Texte au dos du livre' }).fill(text);
  await page.keyboard.press('Enter');
}

async function download(page: Page, button: string | RegExp): Promise<Download> {
  const waiting = page.waitForEvent('download');
  await page
    .getByTestId('export-dialog')
    .getByRole('button', { name: button, exact: typeof button === 'string' })
    .click();
  return waiting;
}

test('E2E-B18-01 computer: back, spine and front lie flat; a photo and a text on the back are kept, undone', async ({
  page,
}) => {
  await laidOut(page, 'Été', 6);
  const back = page.getByTestId('back-cover');
  const front = page.getByTestId('page');
  await expect(front).toHaveCount(1);
  await expect(page.locator('.spine__title')).toHaveText('Été');
  const [b, s, f] = [
    (await back.boundingBox())!,
    (await page.getByTestId('spine').boundingBox())!,
    (await front.boundingBox())!,
  ];
  expect(Math.abs(b.x + b.width - s.x)).toBeLessThan(2);
  expect(Math.abs(s.x + s.width - f.x)).toBeLessThan(2);
  expect(Math.abs(s.height - f.height)).toBeLessThan(3);
  expect(Math.abs(b.y - f.y)).toBeLessThan(2);
  await expect(back).toContainText('Made with Ambrea');
  expect((await layoutInDb(page, 'Été'))!.back!.slots[0]).not.toBeNull();

  await emptyBack(page);
  await fillBack(page, 'Juillet et août 2026');
  await expect
    .poll(async () => (await layoutInDb(page, 'Été'))!.back?.texts)
    .toEqual(['Juillet et août 2026']);
  expect(await serious(page)).toEqual([]);
  await shot(page, 'pc');
  // The title of the cover is the one of the spine
  await page.getByRole('textbox', { name: "Titre de l'album" }).fill('Été en Bretagne');
  await page.keyboard.press('Enter');
  await expect(page.locator('.spine__title')).toHaveText('Été en Bretagne');

  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Texte au dos du livre' })).toHaveValue(
    'Juillet et août 2026',
  );
  expect((await layoutInDb(page, 'Été'))!.back!.slots[0]).not.toBeNull();
  await page.getByRole('button', { name: /^Dos du livre, / }).click();
  await page.getByRole('button', { name: 'Vider la case' }).click();
  await expect.poll(async () => (await layoutInDb(page, 'Été'))!.back!.slots[0]).toBeNull();
  await page.getByRole('button', { name: 'Annuler la dernière action' }).click();
  await expect.poll(async () => (await layoutInDb(page, 'Été'))!.back!.slots[0]).not.toBeNull();
});

test.describe('Téléphone (360 px)', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  test('E2E-B18-02 phone: the back cover ends the book, with its photo, its text and the spine', async ({
    page,
  }) => {
    await laidOut(page, 'Été', 6);
    const back = page.getByTestId('back-cover');
    const last = (await page.getByTestId('pair').last().boundingBox())!;
    expect((await back.boundingBox())!.y).toBeGreaterThan(last.y);
    await emptyBack(page);
    await expect(page.getByTestId('back-label')).toContainText('facultatifs');
    await expect(page.getByTestId('spine-title')).toHaveText('Sur la tranche : Été');
    await fillBack(page, 'Juillet et août 2026');
    await expect
      .poll(async () => (await layoutInDb(page, 'Été'))!.back?.texts)
      .toEqual(['Juillet et août 2026']);
    await back.scrollIntoViewIfNeeded();
    await shot(page, 'telephone');
    expect(await serious(page)).toEqual([]);
    for (const language of ['Anglais', 'French']) {
      await page.getByRole('radio', { name: language }).click();
      for (const size of ['100%', '150%']) {
        await page.evaluate((value) => (document.documentElement.style.fontSize = value), size);
        expect(await extraWidth(page), `${language} ${size}`).toBeLessThanOrEqual(0);
      }
      await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    }
  });
});

test('E2E-B18-03 the cover in one piece for a Saal 19 × 19; front and back apart elsewhere; last page of the family PDF', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await laidOut(page, 'Été', 6);
  const total = (await layoutInDb(page, 'Été'))!.pages.length;
  await emptyBack(page);
  await fillBack(page, 'Juillet et août 2026');

  // 30 × 30 at Saal: front and back apart
  const dialog = await openExport(page);
  await download(page, 'Créer le fichier');
  await expect(page.getByTestId('cover-help')).toContainText('seul le devant est imprimé');
  expect((await download(page, 'Télécharger la couverture (JPG)')).suggestedFilename()).toBe(
    'Été - Saal Digital - couverture.jpg',
  );
  const back = await download(page, 'Télécharger le dos (JPG)');
  expect(back.suggestedFilename()).toBe('Été - Saal Digital - dos.jpg');
  await dialog.getByRole('button', { name: 'Terminer' }).click();

  // PDF for the family: the back cover is the last page
  await openExport(page);
  await dialog.getByRole('radio', { name: /PDF pour la famille/ }).check();
  const family = await PDFDocument.load(await bytesOf(await download(page, 'Créer le fichier')));
  expect(family.getPageCount()).toBe(total + 1);
  await dialog.getByRole('button', { name: 'Terminer' }).click();

  // 20 × 20, 26 inside pages: back, spine and front on one sheet
  for (let pages = total - 1; pages < 26; pages += 2)
    await page.getByRole('button', { name: 'Ajouter une double page' }).click();
  await expect.poll(async () => (await layoutInDb(page, 'Été'))!.pages.length).toBe(27);
  await page.getByRole('button', { name: /Retour à l'album/ }).click();
  await page.getByRole('button', { name: 'Modifier le format du livre' }).click();
  await page.getByRole('radio', { name: 'Carré 20 × 20 cm' }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByRole('button', { name: 'Mettre en page' }).click();
  await openExport(page);
  await download(page, 'Créer le fichier');
  await expect(page.getByTestId('cover-help')).toContainText('un livre de 26 pages');
  const sheet = await download(page, 'Télécharger la couverture (PDF)');
  expect(sheet.suggestedFilename()).toBe('Été - Saal Digital - couverture.pdf');
  if (process.env.SHOTS) await sheet.saveAs(`${process.env.SHOTS}/b18-couverture.pdf`);
  const pdf = await PDFDocument.load(await bytesOf(sheet), { updateMetadata: false });
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getPage(0).getWidth()).toBeCloseTo(414.4 * MM, 0);
  expect(pdf.getPage(0).getHeight()).toBeCloseTo(206 * MM, 0);
  expect(pdf.getPage(0).getTrimBox().width).toBeCloseTo(394 * MM, 0);
  await shot(page, 'export');
});
