import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { albumWithPhotos, layoutInDb } from './editor-helpers';
import { choosePhotos, fixturePhotos } from './helpers';

const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/b21-${name}.png`, animations: 'disabled' });
};
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => v.id);

test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

const nav = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('button', { name }).tap();
async function create(page: Page, title: string) {
  await nav(page, 'Mes albums');
  await page.getByRole('button', { name: 'Créer un album' }).tap();
  await page.getByLabel("Nom de l'album").fill(title);
  await page.keyboard.press('Enter');
}
async function favourites(page: Page, count: number) {
  for (let i = 0; i < count; i++) await page.locator('.tile__open').nth(i).tap();
  await page.getByRole('button', { name: /Coup de cœur/ }).tap();
}

test('E2E-B21-01 adding photos: one line for the hearts, a full band at the bottom, more photos at the end (EV-129)', async ({
  page,
}) => {
  await page.goto('./');
  await choosePhotos(page, [...fixturePhotos(16), ...fixturePhotos(16, '2023')]);
  await favourites(page, 3);
  await create(page, 'Été');

  // Nothing but the album and its photos
  await expect(page.locator('.appbar')).toBeHidden();
  await expect(page.getByRole('navigation')).toBeHidden();
  await expect(page.locator('.pick__album')).toHaveText('Été');
  const hearts = page.getByRole('button', { name: 'Ajouter mes coups de cœur (3)' });
  const lines = await hearts.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return new Set([...range.getClientRects()].map((r) => Math.round(r.bottom / 12))).size;
  });
  expect(lines).toBe(1);
  await expect(page.getByRole('button', { name: 'Touchez les photos à ajouter' })).toBeDisabled();
  expect(await serious(page)).toEqual([]);
  // « Enregistré. » hides neither the name of the album nor the button
  const toast = await page.getByTestId('toast').boundingBox();
  if (toast) {
    const name = (await page.locator('.pick__album').boundingBox())!;
    const add = (await page.locator('.selection-bar--add').boundingBox())!;
    expect(toast.y).toBeGreaterThan(name.y + name.height);
    expect(toast.y + toast.height).toBeLessThanOrEqual(add.y);
  }
  await shot(page, 'ajout');

  // Taken all at once, then taken out: another chosen photo stays
  await page.locator('.tile__open').nth(4).tap();
  await hearts.tap();
  await expect(page.getByTestId('pick-favorites')).toContainText('3 coups de cœur choisis');
  await expect(page.getByRole('button', { name: 'Ajouter 4 photos' })).toBeEnabled();
  expect(await serious(page)).toEqual([]);
  await shot(page, 'choisis');
  await page.getByRole('button', { name: 'Retirer mes coups de cœur' }).tap();
  await expect(hearts).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ajouter 1 photo' })).toBeEnabled();

  // The band goes from side to side, down to the bottom, and hides what is behind
  const band = page.locator('.selection-bar--add');
  const box = (await band.boundingBox())!;
  expect(Math.round(box.x)).toBe(0);
  expect(Math.round(box.width)).toBe(360);
  expect(Math.round(box.y + box.height)).toBe(740);
  expect(await band.evaluate((el) => getComputedStyle(el).backgroundColor)).toMatch(/^rgb\(/);

  // Larger text: nothing off screen
  for (const size of ['100%', '150%']) {
    await page.evaluate((s) => (document.documentElement.style.fontSize = s), size);
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(extra, size).toBeLessThanOrEqual(0);
    await expect(page.getByRole('button', { name: 'Annuler' })).toBeInViewport({ ratio: 1 });
    if (size === '150%') await shot(page, 'grand');
  }
  await page.evaluate(() => (document.documentElement.style.fontSize = ''));

  // The end of the list: more photos, above the band
  const more = page.getByRole('button', { name: "Prendre d'autres photos" });
  await expect(more).toHaveCount(1);
  const gallery = (await page.locator('.gallery').boundingBox())!;
  await page.mouse.move(gallery.x + 100, gallery.y + 60);
  await expect(async () => {
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(150);
    const [link, bar] = [(await more.boundingBox())!, (await band.boundingBox())!];
    expect(link.y + link.height).toBeLessThanOrEqual(bar.y);
  }).toPass({ timeout: 15_000 });
  await shot(page, 'fin');
});

test('E2E-B21-02 a new album opens on its photos; « Annuler » leads to it, and so does the back button (EV-130)', async ({
  page,
}) => {
  await page.goto('./');
  await choosePhotos(page, fixturePhotos(4));
  await create(page, 'Direct');
  await expect(page.getByTestId('pick-bar')).toBeVisible();
  await page.getByRole('button', { name: 'Annuler' }).tap();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Direct');

  await create(page, 'Retour');
  await expect(page.getByTestId('pick-bar')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Retour');
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mes albums');

  // Photos added: the back button does not open the choice again (review)
  await create(page, 'Plein');
  await page.locator('.tile__open').first().tap();
  await page.getByRole('button', { name: 'Ajouter 1 photo' }).tap();
  await expect(page.getByTestId('album-photo')).toHaveCount(1);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mes albums');
});

test('E2E-B21-03 « Placer les photos pour moi » fills the back cover too; one made by hand stays (EV-131)', async ({
  page,
}) => {
  await page.goto('./');
  await choosePhotos(page, fixturePhotos(8));
  await favourites(page, 3);
  await albumWithPhotos(page, 'Dos', 8);
  await page.getByRole('button', { name: 'Mettre en page' }).tap();
  await page.getByRole('button', { name: 'Placer les photos pour moi' }).tap();
  await expect
    .poll(async () => (await layoutInDb(page, 'Dos'))?.back?.slots[0]?.fingerprint)
    .toBeTruthy();
  const layout = (await layoutInDb(page, 'Dos'))!;
  expect(layout.back!.slots[0]!.fingerprint).not.toBe(layout.pages[0]!.slots[0]!.fingerprint);

  // Emptied by hand, it stays so when the photos are placed again
  await page.getByRole('button', { name: /^Dos du livre, / }).tap();
  await page.getByRole('button', { name: 'Vider la case' }).tap();
  await expect.poll(async () => (await layoutInDb(page, 'Dos'))!.back!.slots[0]).toBeNull();
  await page.getByRole('button', { name: "Plus d'actions" }).tap();
  await page.getByRole('menuitem', { name: 'Replacer automatiquement' }).tap();
  await page.getByRole('dialog').getByRole('button', { name: 'Remplir' }).tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await layoutInDb(page, 'Dos'))!.back!.slots[0]).toBeNull();
});
