import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { albumWithPhotos, layoutInDb, openPages } from './editor-helpers';
import { choosePhotos, fixturePhotos } from './helpers';

// Lot 2.0.0-beta.17 « ajouter des photos, déplacer les pages » (campagne TF-B17, D-101)

const extraWidth = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
    ['serious', 'critical'].includes(v.impact ?? ''),
  );
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/b17-${name}.png` });
};
const fits = async (page: Page, what: string) => {
  for (const language of ['English', 'French']) {
    // The bar with the languages is out of sight while photos are being added (EV-129)
    await page
      .getByRole('radio', {
        name: language === 'English' ? 'Anglais' : 'French',
        includeHidden: true,
      })
      .dispatchEvent('click');
    for (const size of ['100%', '150%']) {
      await page.evaluate((s) => (document.documentElement.style.fontSize = s), size);
      expect(await extraWidth(page), `${what} ${language} ${size}`).toBeLessThanOrEqual(0);
    }
    await page.evaluate(() => (document.documentElement.style.fontSize = ''));
  }
};

test.describe('Téléphone (360 px)', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  const pickInto = async (page: Page, title: string) => {
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).tap();
    await page.getByRole('button', { name: 'Créer un album' }).tap();
    await page.getByLabel("Nom de l'album").fill(title);
    await page.keyboard.press('Enter');
  };

  test('E2E-B17-01 adding photos: the period on one line, only its photos, what is chosen elsewhere stays (EV-123)', async ({
    page,
  }) => {
    await page.goto('./');
    // A phone has no folder chooser: photos of two years, from the gallery
    await choosePhotos(page, [...fixturePhotos(16), ...fixturePhotos(16, '2023')]);
    await pickInto(page, 'Été');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Choisissez les photos à ajouter à « Été »',
    );
    const from = page.getByLabel('Du mois de');
    const to = page.getByLabel('Au mois de');
    const [a, b] = [(await from.boundingBox())!, (await to.boundingBox())!];
    expect(Math.abs(a.y - b.y)).toBeLessThan(2);
    await expect(page.getByRole('radio', { name: 'Jamais utilisées' })).toHaveCount(0);
    expect(await serious(page)).toEqual([]);
    await shot(page, 'photos');
    await fits(page, 'pick');

    // One photo in the whole library, then only the last month
    await page.locator('.tile__open').first().tap();
    await expect(page.getByRole('button', { name: 'Ajouter 1 photo' })).toBeInViewport();
    const months = await from
      .locator('option')
      .evaluateAll((els) => els.map((el) => (el as HTMLOptionElement).value));
    expect(months.length).toBeGreaterThan(1);
    await from.selectOption(months[0]!);
    await to.selectOption(months[0]!);
    await expect(page.locator('.gallery__month')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Ajouter 1 photo' })).toBeEnabled();
    await page.locator('.tile__open[aria-pressed="false"]').first().tap();
    await page.getByRole('button', { name: 'Ajouter 2 photos' }).tap();
    await expect(page.getByTestId('album-photo')).toHaveCount(2);
  });

  test('E2E-B17-02 going down, the top shrinks to one line that opens again; the button to add stays (EV-123)', async ({
    page,
  }) => {
    await page.goto('./');
    // A phone has no folder chooser: photos of two years, from the gallery
    await choosePhotos(page, [...fixturePhotos(16), ...fixturePhotos(16, '2023')]);
    await pickInto(page, 'Été');
    const line = page.getByTestId('pick-line');
    await expect(line).toBeHidden();
    const tall = (await page.getByTestId('pick-bar').boundingBox())!.height;
    const box = (await page.locator('.gallery').boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + 60);
    for (let i = 0; i < 5 && !(await line.isVisible()); i++) {
      await page.mouse.wheel(0, 250);
      await page.waitForTimeout(450);
    }
    await expect(line).toBeVisible();
    await expect(line).toContainText(/^\S+ \d{4} à \S+ \d{4}\s?·\s?Modifier$/);
    expect((await page.getByTestId('pick-bar').boundingBox())!.height).toBeLessThan(tall / 2);
    await expect(
      page.getByRole('button', { name: 'Touchez les photos à ajouter' }),
    ).toBeInViewport();
    await shot(page, 'photos-bas');
    await line.tap();
    await expect(page.getByLabel('Du mois de')).toBeVisible();
    await page.waitForTimeout(600);
    await page.mouse.wheel(0, 200);
    await expect(line).toBeVisible();
  });

  test('E2E-B17-03 the pages two by two like the open book; ↑ ↓ move the pair; touched, it opens large (EV-124)', async ({
    page,
  }) => {
    await page.goto('./');
    await choosePhotos(page, fixturePhotos(6));
    await albumWithPhotos(page, 'Livre', 6);
    await page.getByRole('button', { name: 'Mettre en page' }).tap();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).tap();
    await page.getByRole('button', { name: "Plus d'actions" }).tap();
    await page.getByRole('menuitem', { name: 'Ajouter des pages' }).tap();
    const last = (await layoutInDb(page, 'Livre'))!.pages.length;
    await expect(page.getByRole('button', { name: 'Voir la double page' })).toBeVisible();
    await page.getByRole('button', { name: 'Voir la double page' }).tap();
    const pairs = page.getByTestId('pair');
    await expect(pairs).toHaveCount((last - 1) / 2);
    expect(await serious(page)).toEqual([]);
    // Both pages of a pair side by side
    const [left, right] = await pairs
      .first()
      .locator('.page')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    expect(Math.abs(left!.y - right!.y)).toBeLessThan(2);
    expect(right!.x).toBeGreaterThan(left!.x + left!.width - 2);

    const order = async () => (await layoutInDb(page, 'Livre'))!.pages.map((p) => p.id);
    const before = await order();
    await page.getByRole('button', { name: 'Descendre les pages 2 et 3', exact: true }).tap();
    await expect
      .poll(order)
      .toEqual([before[0], before[3], before[4], before[1], before[2], ...before.slice(5)]);
    await expect(pairs).toHaveCount((last - 1) / 2);
    await shot(page, 'pages');

    await openPages(page, 4);
    await expect(page.getByTestId('page')).toHaveCount(3);
    await expect(page.getByRole('button', { name: 'Changer de modèle (page 4)' })).toBeVisible();
    await shot(page, 'pages-ouvertes');
    await page.getByRole('button', { name: 'Voir la double page' }).tap();
    await expect(pairs).toHaveCount((last - 1) / 2);
    await fits(page, 'pages');
  });
});
