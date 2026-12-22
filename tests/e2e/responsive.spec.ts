import { expect, test, type Page } from '@playwright/test';
import { albumWithPhotos } from './editor-helpers';
import { choosePhotos, fixturePhotos, loadFolder } from './helpers';

// EV-10: the main screens work on tablet (landscape, portrait) and phone formats
async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

test('RESP-01 home, library and albums fit the screen, navigation reachable', async ({
  page,
}, testInfo) => {
  // Four browser formats run side by side on two CPU cores: indexing takes longer
  test.setTimeout(120_000);
  await page.goto('./');
  await expect(page.getByRole('navigation')).toBeVisible();
  await noHorizontalScroll(page);
  await testInfo.attach('accueil', { body: await page.screenshot(), contentType: 'image/png' });

  await loadFolder(page, undefined, 100_000);
  await expect(page.locator('.tile__open').first()).toBeVisible();
  await noHorizontalScroll(page);
  await testInfo.attach('bibliotheque', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });

  await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
  await page.getByRole('button', { name: 'Créer un album' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await noHorizontalScroll(page);
  await page.getByLabel("Nom de l'album").fill('Sur tablette');
  await page.keyboard.press('Enter');
  // The photos of the album come first (EV-130)
  await page.getByRole('button', { name: 'Annuler' }).click();
  await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
  await expect(page.locator('.album-card')).toBeVisible();
  await noHorizontalScroll(page);
  await testInfo.attach('albums', { body: await page.screenshot(), contentType: 'image/png' });
});

test('RESP-02 the page editor fits tablets and phones', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await loadFolder(page, undefined, 100_000);
  await page.getByRole('button', { name: 'OK' }).click();
  await albumWithPhotos(page, 'Mobile', 5);
  await page.getByRole('button', { name: 'Mettre en page' }).click();
  await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
  if ((page.viewportSize()?.width ?? 1000) <= 600) {
    // D-22, EV-124: on a phone the cover, then the pages two by two
    await expect(page.getByTestId('page').first()).toBeVisible();
    expect(await page.getByTestId('pair').count()).toBeGreaterThanOrEqual(1);
  } else {
    await page.getByRole('button', { name: 'Double page suivante' }).click();
    await expect(page.getByTestId('page')).toHaveCount(2);
  }
  await noHorizontalScroll(page);
  await testInfo.attach('editeur', { body: await page.screenshot(), contentType: 'image/png' });
});

test('RESP-03 on small screens the photos get the room: the top folds away and comes back (A-J3-01)', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await loadFolder(page, undefined, 100_000);
  await page.getByRole('button', { name: 'OK' }).click();
  const viewport = page.viewportSize()!;
  const gallery = page.locator('.gallery');
  const appbar = page.locator('.appbar');
  const galleryTop = async () => (await gallery.boundingBox())!.y;

  if (viewport.width <= 600) {
    // Phone: the gallery starts in the top half of the screen and the version line is gone
    expect(await galleryTop()).toBeLessThan(viewport.height * 0.5);
    await expect(page.locator('.footer')).toBeHidden();
  }
  await testInfo.attach('bibliotheque-haut', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });

  // Large tablets in landscape keep the side navigation: nothing folds away there
  if (viewport.width > 900) return;
  // Scrolling down through the photos folds the bars away
  for (let i = 0; i < 4; i++) {
    await gallery.evaluate((el) => el.scrollBy(0, 150));
    await page.waitForTimeout(120);
  }
  await expect.poll(async () => (await appbar.boundingBox())?.height ?? 0).toBeLessThan(2);
  expect(await galleryTop()).toBeLessThan(80);
  // The page header is gone: a thin bar still says where we are (A-RM-02)
  await expect(page.getByTestId('context-bar')).toBeVisible();
  await expect(page.getByTestId('context-bar')).toContainText('Ma bibliothèque');
  await testInfo.attach('bibliotheque-defilement', {
    body: await page.screenshot(),
    contentType: 'image/png',
  });

  // Scrolling up brings them back
  await page.waitForTimeout(400);
  await gallery.evaluate((el) => el.scrollBy(0, -100));
  await expect.poll(async () => (await appbar.boundingBox())?.height ?? 0).toBeGreaterThan(30);
  await expect(
    page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }),
  ).toBeVisible();
});

test('RESP-04 the back button goes back one step and never leaves Ambrea by surprise (A-RM-01)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await loadFolder(page, undefined, 100_000);
  await page.getByRole('button', { name: 'OK' }).click();
  await albumWithPhotos(page, 'Retour', 3);
  const inAlbum = page.getByTestId('album-summary');

  // Editor → back → album
  await page.getByRole('button', { name: 'Mettre en page' }).click();
  await expect(page.getByRole('heading', { name: 'Faisons de cet album un livre' })).toBeVisible();
  await page.goBack();
  await expect(inAlbum).toBeVisible();

  // The large view and the dialogs close with back; the album stays on screen
  await page.locator('.album-photo__open').first().click();
  await expect(page.getByRole('dialog', { name: 'Photo en grand' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(inAlbum).toBeVisible();
  await page.getByRole('button', { name: 'Renommer' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(inAlbum).toBeVisible();

  // Album → back → the list of albums (not the choice of photos already done)
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Mes albums' })).toBeVisible();
  // List → back → library; library → back stays in Ambrea and says how to leave
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Ma bibliothèque' })).toBeVisible();
  await page.goBack();
  await expect(page.getByText('Touchez encore « Retour » pour quitter Ambrea.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Ma bibliothèque' })).toBeVisible();
});

test('RESP-05 the folder buttons hold on one line, in French and in English (A-RM-03)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await loadFolder(page, undefined, 100_000);
  await page.getByRole('button', { name: 'OK' }).click();
  const oneLine = async () => {
    const boxes = await page.locator('.library__source-buttons .button').evaluateAll((buttons) =>
      buttons.map((b) => {
        // Lines of text = distinct tops of the text's boxes
        const range = document.createRange();
        range.selectNodeContents(b);
        const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
        const box = b.getBoundingClientRect();
        return { middle: box.top + box.height / 2, lines: tops.size };
      }),
    );
    expect(boxes.length).toBe(2);
    // Side by side: same middle line
    expect(Math.abs(boxes[0]!.middle - boxes[1]!.middle)).toBeLessThan(4);
    for (const box of boxes) expect(box.lines).toBeLessThanOrEqual(1);
  };
  await oneLine();
  await page.getByRole('radio', { name: /English|Anglais/ }).click();
  await expect(page.getByRole('button', { name: 'Add a folder' })).toBeVisible();
  await oneLine();
});

test('RESP-06 after touching a tab of the navigation, scrolling still folds the top away (A-J35-03)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const viewport = page.viewportSize()!;
  test.skip(viewport.width > 900, 'Nothing folds away on large screens');
  await page.goto('./');
  await loadFolder(page, undefined, 100_000);
  await page.getByRole('button', { name: 'OK' }).click();
  // The way Richard came: a touch on « Mes albums », then on « Ma bibliothèque »
  const nav = page.getByRole('navigation', { name: 'Navigation principale' });
  await nav.getByRole('button', { name: 'Mes albums' }).tap();
  await nav.getByRole('button', { name: 'Ma bibliothèque' }).tap();
  const gallery = page.locator('.gallery');
  for (let i = 0; i < 4; i++) {
    await gallery.evaluate((el) => el.scrollBy(0, 150));
    await page.waitForTimeout(120);
  }
  await expect
    .poll(async () => (await page.locator('.appbar').boundingBox())?.height ?? 0)
    .toBeLessThan(2);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test('RESP-07 with the phone set to large text, the library is never wider than the screen (A-J35-03)', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await choosePhotos(page, fixturePhotos(6));
  for (const size of ['130%', '150%']) {
    await page.evaluate((s) => (document.documentElement.style.fontSize = s), size);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, size).toBeLessThanOrEqual(1);
  }
});
