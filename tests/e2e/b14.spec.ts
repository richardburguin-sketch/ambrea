import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { albumWithPhotos, layoutInDb, openPages } from './editor-helpers';
import { choosePhotos, fixturePhotos } from './helpers';

// Lot 2.0.0-beta.14 « créer et composer » (campagne TF-B14, D-30, D-31)

const extraWidth = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
    ['serious', 'critical'].includes(v.impact ?? ''),
  );
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/b14-${name}.png` });
};

test.describe('Téléphone (360 px)', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  test('E2E-B14-01 an album is created with its name only; its format changes later and the pages follow (EV-50, EV-51)', async ({
    page,
  }) => {
    await page.goto('./');
    await choosePhotos(page, fixturePhotos(4));
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).tap();
    await page.getByRole('button', { name: 'Créer un album' }).tap();
    const creation = page.getByTestId('album-name-dialog');
    await expect(creation.locator('input')).toHaveCount(1);
    await creation.getByRole('button', { name: 'Annuler' }).tap();

    await albumWithPhotos(page, 'Été', 4);
    await expect(page.getByTestId('album-format')).toHaveText('Format : Carré 30 × 30 cm');
    await page.getByRole('button', { name: 'Mettre en page' }).tap();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).tap();
    await expect(page.getByTestId('page').first()).toBeVisible();
    const before = await layoutInDb(page, 'Été');
    await page.goBack();

    await page.getByRole('button', { name: 'Modifier le format du livre' }).tap();
    const dialog = page.getByTestId('album-format-dialog');
    await dialog.getByText('Paysage 28 × 21 cm').tap();
    expect(await serious(page)).toEqual([]);
    await shot(page, 'format');
    await dialog.getByRole('button', { name: 'Enregistrer' }).tap();
    await expect(page.getByTestId('album-format')).toHaveText('Format : Paysage 28 × 21 cm');
    expect(await layoutInDb(page, 'Été')).toEqual(before);
    await page.getByRole('button', { name: 'Mettre en page' }).tap();
    const box = (await page.getByTestId('page').first().boundingBox())!;
    expect(box.width / box.height).toBeCloseTo(280 / 210, 1);
  });

  test('E2E-B14-02 the favourites of the period while adding photos: none yet, then chosen, still editable (EV-51, EV-123)', async ({
    page,
  }) => {
    await page.goto('./');
    await choosePhotos(page, fixturePhotos(4));
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).tap();
    await page.getByRole('button', { name: 'Créer un album' }).tap();
    await page.getByLabel("Nom de l'album").fill('Été');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Annuler' }).tap();
    const pick = async () => {
      await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).tap();
      await page.getByRole('button', { name: /Ouvrir l'album Été/ }).tap();
      await page.getByRole('button', { name: 'Ajouter des photos' }).tap();
      return page.getByTestId('pick-bar');
    };
    const favorites = page.getByRole('button', {
      name: 'Ajouter mes coups de cœur (3)',
    });
    await expect(await pick()).toContainText('Aucun coup de cœur sur cette période');
    await expect(favorites).toHaveCount(0);
    await page.getByRole('button', { name: 'Annuler' }).tap();

    await page.getByRole('navigation').getByRole('button', { name: 'Ma bibliothèque' }).tap();
    for (const i of [0, 1, 2]) await page.locator('.tile__open').nth(i).tap();
    await page.getByRole('button', { name: /Coup de cœur/ }).tap();

    await pick();
    expect(await serious(page)).toEqual([]);
    await shot(page, 'favorites');
    await favorites.tap();
    await expect(page.locator('.tile__open[aria-pressed="true"]')).toHaveCount(3);
    await shot(page, 'picked');
    await page.locator('.tile__open').first().tap();
    for (const size of ['100%', '150%']) {
      await page.evaluate((s) => (document.documentElement.style.fontSize = s), size);
      expect(await extraWidth(page), size).toBeLessThanOrEqual(0);
    }
    await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    await page.getByRole('button', { name: 'Ajouter 2 photos' }).tap();
    await expect(page.getByTestId('album-photo')).toHaveCount(2);
    // The library shows everything again
    await page.getByRole('navigation').getByRole('button', { name: 'Ma bibliothèque' }).tap();
    await expect(page.getByRole('radio', { name: 'Toutes' })).toBeChecked();
  });

  test('E2E-B14-03 on a phone, a pair of pages goes up and down, stays on screen, and undo brings it back (EV-28)', async ({
    page,
  }) => {
    await page.goto('./');
    await choosePhotos(page, fixturePhotos(6));
    await albumWithPhotos(page, 'Ordre', 6);
    await page.getByRole('button', { name: 'Mettre en page' }).tap();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).tap();
    await expect(page.getByTestId('page').first()).toBeVisible();
    // Two pages more, whatever the automatic layout made of the photos
    await openPages(page, 2);
    await page.getByRole('button', { name: 'Ajouter 2 pages après la page 3' }).tap();
    const order = async () =>
      (await layoutInDb(page, 'Ordre'))!.pages.map((p) => p.slots.map((s) => s?.fingerprint));
    const before = await order();
    expect(before.length).toBeGreaterThanOrEqual(5);
    await expect(
      page.getByRole('button', { name: 'Monter les pages 2 et 3', exact: true }),
    ).toBeDisabled();

    await page.getByRole('button', { name: 'Monter les pages 4 et 5', exact: true }).tap();
    await expect
      .poll(order)
      .toEqual([before[0], before[3], before[4], before[1], before[2], ...before.slice(5)]);
    await expect(page.locator('[data-page-index="1"]')).toBeInViewport();
    await shot(page, 'move');
    await page.getByRole('button', { name: 'Descendre les pages 2 et 3', exact: true }).tap();
    await expect.poll(order).toEqual(before);
    await page.getByRole('button', { name: 'Annuler la dernière action' }).tap();
    await expect.poll(async () => (await order())[1]).toEqual(before[3]);
    for (const size of ['100%', '150%']) {
      await page.evaluate((s) => (document.documentElement.style.fontSize = s), size);
      expect(await extraWidth(page), size).toBeLessThanOrEqual(0);
    }
  });
});
