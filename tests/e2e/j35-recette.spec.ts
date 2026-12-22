import { expect, test, type Page } from '@playwright/test';
import { albumWithPhotos, layoutInDb, openPages } from './editor-helpers';
import { choosePhotos, fixturePhotos } from './helpers';

// Anomalies of the user sheet J3.5 (15/12/2026), with touches, on 412 px and 360 px phones.
// Run by the « phone » project (see testMatch in playwright.config.ts).

async function laidOutAlbum(page: Page, title: string, count: number, width: number) {
  // Chrome refuses the file chooser below 400 px: the photos are chosen first, then the width set
  await page.goto('./');
  await choosePhotos(page, fixturePhotos(count));
  await albumWithPhotos(page, title, count);
  await page.setViewportSize({ width, height: width === 360 ? 780 : 915 });
  await page.getByRole('button', { name: 'Mettre en page' }).tap();
  await page.getByRole('button', { name: 'Placer les photos pour moi' }).tap();
  // Pages are seen two by two since EV-124: the first pair opens to work on it
  await openPages(page, 2);
}

/** Chooses the photo of the second page and starts cropping it, then zooms in */
async function startCrop(page: Page) {
  await page.getByTestId('page').nth(1).getByTestId('slot').first().tap();
  await page.getByRole('button', { name: 'Recadrer' }).tap();
  await page.getByRole('slider', { name: /Zoom/ }).fill('200');
}

const zoomInDb = async (page: Page, title: string) =>
  (await layoutInDb(page, title))?.pages[1]?.slots[0]?.crop.zoom;

for (const width of [412, 360]) {
  test.describe(`Recette J3.5 sur téléphone, ${width} px`, () => {
    test.beforeEach(({ page }) => {
      test.skip((page.viewportSize()?.width ?? 1000) > 600, 'Phone format only');
    });

    test(`E2E-J35-30 the crop is validated from the screen (A-J3.5-RM-01, ${width} px)`, async ({
      page,
    }) => {
      await laidOutAlbum(page, 'Recadrage', 8, width);
      await startCrop(page);
      const done = page.getByRole('button', { name: 'Valider le recadrage' });
      // In view without scrolling: the pages follow one another under the crop controls
      await expect(done).toBeInViewport();
      await done.tap();
      await expect(done).toHaveCount(0);
      await expect.poll(() => zoomInDb(page, 'Recadrage')).toBe(2);
    });

    test(`E2E-J35-31 « back » cancels the crop and stays in the editor (A-J3.5-RM-02, ${width} px)`, async ({
      page,
    }) => {
      await laidOutAlbum(page, 'Retour', 8, width);
      await startCrop(page);
      await expect.poll(() => zoomInDb(page, 'Retour')).toBe(2);
      await page.goBack();
      await expect(page.getByRole('heading', { level: 1, name: /Mise en page/ })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Valider le recadrage' })).toHaveCount(0);
      await expect.poll(() => zoomInDb(page, 'Retour')).toBe(1);
      // The next « back » leaves the editor, one step as before
      await page.goBack();
      await expect(page.getByTestId('album-summary')).toBeVisible();
    });

    test(`E2E-J35-32 two pages are added and removed (A-J3.5-RM-03, D-34, ${width} px)`, async ({
      page,
    }) => {
      await laidOutAlbum(page, 'Pages', 8, width);
      const pages = async () => (await layoutInDb(page, 'Pages'))!.pages.length;
      const pairs = page.getByTestId('pair');
      const before = await pages();
      const closed = await pairs.count();
      await page.getByRole('button', { name: 'Ajouter 2 pages après la page 3' }).tap();
      // The new pair is open, the first one closed again
      await expect(pairs).toHaveCount(closed + 1);
      await expect.poll(pages).toBe(before + 2);
      await page.getByRole('button', { name: 'Supprimer les pages 4 et 5' }).tap();
      await page
        .getByTestId('delete-spread-dialog')
        .getByRole('button', { name: 'Supprimer' })
        .tap();
      await expect.poll(pages).toBe(before);
    });

    test(`E2E-J35-33 photos added after the layout get their pages (A-J3.5-RM-03, D-34, ${width} px)`, async ({
      page,
    }) => {
      await page.goto('./');
      await choosePhotos(page, fixturePhotos(8));
      await albumWithPhotos(page, 'Suite', 4);
      await page.setViewportSize({ width, height: width === 360 ? 780 : 915 });
      await page.getByRole('button', { name: 'Mettre en page' }).tap();
      await page.getByRole('button', { name: 'Placer les photos pour moi' }).tap();
      await page.getByRole('button', { name: /Retour à l'album/ }).tap();
      await page.getByRole('button', { name: 'Ajouter des photos' }).tap();
      // Only the photos used in no album: the picker hides the screen captures (D-23)
      const tiles = page
        .getByTestId('photo-tile')
        .filter({ hasNot: page.getByTestId('usage-badge') })
        .locator('.tile__open');
      await expect(tiles.first()).toBeVisible();
      const count = await tiles.count();
      // One tap at a time, as a person would: two quick taps read as a double tap (vue en grand)
      for (let i = 0; i < count; i++) {
        await tiles.nth(i).tap();
        await expect(tiles.nth(i)).toHaveAttribute('aria-pressed', 'true');
        await page.waitForTimeout(400);
      }
      await page
        .getByRole('button', { name: `Ajouter ${count} photo${count > 1 ? 's' : ''}` })
        .tap();
      await page.getByRole('button', { name: 'Mettre en page' }).tap();
      await expect(page.getByTestId('unplaced-count')).toHaveText(
        'Toutes les photos sont placées.',
      );
      // A-v079-03: every photo of the album is on a page, and the pages go by two
      const layout = await layoutInDb(page, 'Suite');
      const placed = layout!.pages.flatMap((p) => p.slots).filter(Boolean).length;
      expect(placed).toBe(4 + count);
      expect((layout!.pages.length - 1) % 2).toBe(0);
    });

    test(`E2E-J35-34 an optional caption on every template, the photo takes its place back (D-33, A-J3.5-RM-08, ${width} px)`, async ({
      page,
    }) => {
      await laidOutAlbum(page, 'Légende', 8, width);
      const second = page.getByTestId('page').nth(1);
      const slot = second.getByTestId('slot').first();
      const caption = second.getByRole('textbox', { name: 'Légende' });
      await expect(caption).toHaveCount(0);
      const height = (await slot.boundingBox())!.height;
      await page.getByRole('button', { name: 'Ajouter une légende à la page 2' }).tap();
      await caption.fill('Au lac');
      await caption.blur();
      expect((await slot.boundingBox())!.height).toBeLessThan(height);
      await caption.fill('');
      await caption.blur();
      await expect(caption).toHaveCount(0);
      await expect.poll(async () => (await slot.boundingBox())!.height).toBeCloseTo(height, 0);
    });

    test(`E2E-J35-35 long texts shrink then stop, with a counter (D-35, A-J3.5-RM-04, ${width} px)`, async ({
      page,
    }) => {
      await laidOutAlbum(page, 'Longueur', 8, width);
      await page.getByRole('button', { name: 'Ajouter une légende à la page 2' }).tap();
      const caption = page.getByTestId('page').nth(1).getByRole('textbox', { name: 'Légende' });
      await caption.fill('mot '.repeat(100));
      expect((await caption.inputValue()).length).toBe(120);
      await expect(page.locator('.page__counter:not(.visually-hidden)')).toHaveText('120 / 120');
    });

    test(`E2E-J35-36 a long album name keeps « Mettre en page » reachable and the cover title whole (A-v079-02, A-v079-05, ${width} px)`, async ({
      page,
    }) => {
      const long = 'Notre très bel été en Bretagne chez les grands-parents 2026, avec tous';
      await page.goto('./');
      await choosePhotos(page, fixturePhotos(4));
      await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
      await page.getByRole('button', { name: 'Créer un album' }).click();
      const name = page.getByLabel("Nom de l'album");
      await name.fill(long);
      // The name stops where the cover title stops (D-35, D-45 provisional)
      expect((await name.inputValue()).length).toBe(60);
      await page.keyboard.press('Enter');
      await page.getByRole('button', { name: /Ouvrir l'album Notre très bel été/ }).click();
      await page.setViewportSize({ width, height: width === 360 ? 780 : 915 });
      // Nothing covers the button: a real tap reaches it
      await page.getByRole('button', { name: 'Mettre en page' }).tap({ timeout: 5000 });
      await page.getByRole('button', { name: 'Commencer avec une page vide' }).tap();
      const title = page.getByRole('textbox', { name: "Titre de l'album" });
      await expect(title).toHaveValue(long.slice(0, 60));
      // The pencil sits on the corner of the frame, not over the end of the title (EV-34)
      const field = (await title.boundingBox())!;
      const pencil = (await page.getByTestId('title-pencil').boundingBox())!;
      expect(pencil.y).toBeLessThan(field.y + 4);
      await title.focus();
      await expect(page.locator('.page__counter:not(.visually-hidden)')).toHaveText('60 / 60');
    });

    test(`E2E-J35-37 removing two pages keeps the reader where they were (A-v079-01, ${width} px)`, async ({
      page,
    }) => {
      await laidOutAlbum(page, 'Lecture', 8, width);
      await openPages(page, 4);
      const remove = page.getByRole('button', { name: 'Supprimer les pages 4 et 5' });
      await remove.scrollIntoViewIfNeeded();
      await remove.tap();
      await page
        .getByTestId('delete-spread-dialog')
        .getByRole('button', { name: 'Supprimer' })
        .tap();
      // The focus is on the pair just before the removed one (pages 2 and 3, one button since
      // EV-124), not on the book's title
      await expect
        .poll(() => page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.pageIndex))
        .toBe('1');
      await expect(page.locator('[data-page-index="1"]')).toBeInViewport();
      // Pages by two take half the height they did (EV-124): the screen left the top all the same
      expect(await page.evaluate(() => scrollY)).toBeGreaterThan(50);
    });

    test(`E2E-J35-38 writing or changing the template during a crop validates it (A-v079-03, ${width} px)`, async ({
      page,
    }) => {
      await laidOutAlbum(page, 'Geste', 8, width);
      await startCrop(page);
      await page.getByRole('button', { name: 'Ajouter une légende à la page 2' }).tap();
      await page.getByTestId('page').nth(1).getByRole('textbox', { name: 'Légende' }).fill('Plage');
      await expect(page.getByRole('button', { name: 'Valider le recadrage' })).toHaveCount(0);
      await expect.poll(() => zoomInDb(page, 'Geste')).toBe(2);

      await startCrop(page);
      await page.getByRole('slider', { name: /Zoom/ }).fill('150');
      await page.getByRole('button', { name: 'Changer de modèle (page 2)' }).tap();
      await expect(page.getByRole('button', { name: 'Valider le recadrage' })).toHaveCount(0);
      await expect.poll(() => zoomInDb(page, 'Geste')).toBe(1.5);
    });

    test(`E2E-J35-39 the text counter is read with its field (A-v079-04, ${width} px)`, async ({
      page,
    }) => {
      await laidOutAlbum(page, 'Compteur', 8, width);
      await page.getByRole('button', { name: 'Ajouter une légende à la page 2' }).tap();
      const caption = page.getByTestId('page').nth(1).getByRole('textbox', { name: 'Légende' });
      await caption.fill('Au lac');
      const describedBy = await caption.getAttribute('aria-describedby');
      expect(describedBy).toBeTruthy();
      await expect(page.locator(`[id="${describedBy}"]`)).toHaveText('6 / 120');
    });

    test(`E2E-J35-40 a quick double tap selects then unselects, without the large view (A-v079-04, ${width} px)`, async ({
      page,
    }) => {
      await page.goto('./');
      await choosePhotos(page, fixturePhotos(4));
      await page.setViewportSize({ width, height: width === 360 ? 780 : 915 });
      await page.getByRole('button', { name: 'Ma bibliothèque' }).first().tap();
      const tile = page.locator('.tile__open').first();
      await tile.tap();
      await tile.tap();
      await expect(page.getByRole('dialog', { name: 'Photo en grand' })).toHaveCount(0);
      await expect(tile).toHaveAttribute('aria-pressed', 'false');
      // The selection bar and the notification never go past the screen (A-v079-04)
      await tile.tap();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const bar = (await page.locator('.selection-bar--floating').boundingBox())!;
      expect(bar.x + bar.width).toBeLessThanOrEqual(width);
    });
  });
}

// Remarks of Richard on 2.0.0-beta.7 (21/12/2026), on a phone
for (const width of [412, 360]) {
  test.describe(`Retours du 21/12 sur téléphone, ${width} px`, () => {
    test.beforeEach(({ page }) => {
      test.skip((page.viewportSize()?.width ?? 1000) > 600, 'Phone format only');
    });

    test(`E2E-B7-10 the photos offered to change a photo scroll under the finger (A-v200b7-01, ${width} px)`, async ({
      page,
    }) => {
      await laidOutAlbum(page, 'Défilement', 8, width);
      // A smaller screen, browser bars shown: the album's photos no longer fit in the panel
      await page.setViewportSize({ width, height: 700 });
      await page.getByTestId('page').nth(1).getByTestId('slot').first().tap();
      await page.getByRole('button', { name: 'Changer la photo' }).tap();
      const panel = page.locator('.panel--choosing');
      await expect(panel).toBeVisible();
      // A touch, not a drag: the hint says so on a phone
      await expect(panel).toContainText('Touchez une photo pour la mettre dans la case choisie.');
      // More photos than the panel shows: it must scroll
      expect(await panel.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(40);
      // A real finger swipe upwards, starting on a photo of the list
      const height = page.viewportSize()!.height;
      const boxes = await panel
        .locator('.panel-photo__button')
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
      const photo = boxes.find((b) => b.y + b.height / 2 < height - 10)!;
      const x = Math.round(photo.x + photo.width / 2);
      const from = Math.round(photo.y + photo.height / 2);
      expect(
        await page.evaluate(
          ([px, py]) => !!document.elementFromPoint(px!, py!)?.closest('.panel-photo__button'),
          [x, from],
        ),
      ).toBe(true);
      const cdp = await page.context().newCDPSession(page);
      const touch = (type: string, y: number) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
        });
      await touch('touchStart', from);
      for (let step = 1; step <= 10; step++) await touch('touchMove', from - step * 8);
      await touch('touchEnd', from - 80);
      await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
    });

    test(`E2E-B7-11 the cover title has a ✓ to validate it (A-v200b7-02, EV-81, ${width} px)`, async ({
      page,
    }) => {
      await laidOutAlbum(page, 'Couverture', 4, width);
      const title = page.getByRole('textbox', { name: "Titre de l'album" });
      await title.tap();
      await title.fill('Notre été');
      const done = page.getByTestId('title-done');
      await expect(done).toHaveAttribute('aria-label', 'Valider le titre');
      await expect(done).toBeVisible();
      await done.tap();
      await expect(title).not.toBeFocused();
      await expect(title).toHaveValue('Notre été');
      await expect(done).toHaveCount(0);
      await expect(page.getByTestId('title-pencil').first()).toBeVisible();
    });
  });
}
