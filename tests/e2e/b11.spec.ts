import { expect, test, type Page } from '@playwright/test';
import { answerSupabase, signedOut, signInByCode, USER, type StoredFile } from './cloud-helpers';

// 2.0.0-beta.11 : anomalies de la recette des beta.9 et beta.10, accueil allégé (EV-116)

interface Row {
  id: string;
  user_id: string;
  schema_version: number;
  updated_at: number;
  deleted: boolean;
  data: { id: string; title: string; updatedAt: number };
}
const service = () => ({
  albums: [] as Row[],
  photos: [] as Record<string, unknown>[],
  files: new Map<string, StoredFile>(),
});
type Service = ReturnType<typeof service>;
const online = (id: string, title: string, updatedAt: number, rowDate = updatedAt) => ({
  id,
  user_id: USER.id,
  schema_version: 2,
  updated_at: rowDate,
  deleted: false,
  data: {
    id,
    schemaVersion: 2,
    title,
    format: 'square-30',
    createdAt: updatedAt,
    updatedAt,
    items: [],
  },
});
const state = (kept: Service) => kept.albums.map((a) => [a.data.title, a.deleted]);

async function signedIn(page: Page, kept: Service) {
  await signedOut(page);
  await answerSupabase(page, kept);
  await page.goto('./');
  await signInByCode(page);
  await expect(page.getByTestId('cloud-status')).toHaveAttribute('data-state', 'saved');
}
/** A second tab of the same browser, on the same account */
async function secondTab(first: Page, kept: Service) {
  const second = await first.context().newPage();
  await answerSupabase(second, kept);
  await second.goto('./');
  await expect(second.getByTestId('cloud-status')).toHaveAttribute('data-state', 'saved');
  return second;
}
/** Coming back to a tab: one reading of the albums online, waited for */
async function back(page: Page) {
  const read = page.waitForResponse(
    (r) => r.url().includes('/rest/v1/albums') && r.request().method() === 'GET',
  );
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await read;
  await page.waitForTimeout(1500);
}
const openAlbums = (page: Page) =>
  page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
async function create(page: Page, title: string) {
  await openAlbums(page);
  await page.getByRole('button', { name: 'Créer un album' }).click();
  await page.getByLabel("Nom de l'album").fill(title);
  await page.keyboard.press('Enter');
  // The photos of the album come next (EV-130)
  await page.getByRole('button', { name: 'Annuler' }).click();
}

test.describe('Deux onglets ouverts (A-B10-02)', () => {
  test('E2E-B11-01 an album made in one tab stays, and shows in the other', async ({ page }) => {
    const kept = service();
    await signedIn(page, kept);
    const second = await secondTab(page, kept);
    await create(page, 'Album de Marie');
    await expect.poll(() => kept.albums.length).toBe(1);
    await back(second);
    await back(page);
    expect(state(kept)).toEqual([['Album de Marie', false]]);
    await openAlbums(second);
    await expect(second.getByTestId('album-card').getByText('Album de Marie')).toBeVisible();
  });

  test('E2E-B11-02 an album made on another device stays, whichever tab reads it first', async ({
    page,
  }) => {
    const kept = service();
    await signedIn(page, kept);
    const second = await secondTab(page, kept);
    kept.albums.push(online('album:phone', 'Fait au téléphone', Date.now()));
    await back(page);
    await back(second);
    await back(page);
    expect(state(kept)).toEqual([['Fait au téléphone', false]]);
  });

  test('E2E-B11-03 a real deletion still travels, leaves the other tab, and can be undone', async ({
    page,
  }) => {
    const kept = service();
    kept.albums.push(online('album:old', 'À supprimer', Date.now() - 60_000));
    await signedIn(page, kept);
    const second = await secondTab(page, kept);
    await openAlbums(page);
    await page.getByRole('button', { name: /Ouvrir l'album À supprimer/ }).click();
    await page.getByRole('button', { name: "Supprimer l'album" }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Supprimer', exact: true }).click();
    await expect.poll(() => state(kept)).toEqual([['À supprimer', true]]);
    await back(second);
    await openAlbums(second);
    await expect(second.getByText('À supprimer')).toHaveCount(0);
    expect(state(kept)).toEqual([['À supprimer', true]]);

    await second.getByTestId('account-button').click();
    await second.getByTestId('deleted-open').click();
    await second.getByRole('button', { name: "Restaurer l'album À supprimer" }).click();
    await expect.poll(() => state(kept)).toEqual([['À supprimer', false]]);
    await back(page);
    await back(second);
    expect(state(kept)).toEqual([['À supprimer', false]]);
  });
});

test('E2E-B11-04 a row dated after its album does not make Ambrea read without end (A-B10-04)', async ({
  page,
}) => {
  const kept = service();
  const t = Date.now() - 3600_000;
  kept.albums.push(online('album:dates', 'Restauré à la main', t, t + 60_000));
  await signedIn(page, kept);
  let reads = 0;
  page.on('request', (r) => {
    if (r.method() === 'GET' && r.url().includes('/rest/v1/albums')) reads++;
  });
  await page.waitForTimeout(8000);
  expect(reads).toBeLessThanOrEqual(1);
});

test.describe('Téléphone (360 px)', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });
  const wider = (page: Page) =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

  test('E2E-B11-05 « Mes albums » fits the screen with large text (A-B10-03)', async ({ page }) => {
    const kept = service();
    await signedIn(page, kept);
    await openAlbums(page);
    for (const scale of [100, 115, 130, 150]) {
      await page.evaluate((s) => (document.documentElement.style.fontSize = `${s}%`), scale);
      expect(await wider(page), `${scale} %`).toBeLessThanOrEqual(0);
      await expect(page.locator('.albums__shelves').getByText('Partagés avec moi')).toBeInViewport({
        ratio: 1,
      });
    }
  });

  test('E2E-B11-06 keyboard open, the feedback message stays in view above the buttons (A-B10-05)', async ({
    page,
  }) => {
    await signedIn(page, service());
    await page.getByTestId('account-button').tap();
    await page.getByTestId('feedback-open').tap();
    const dialog = page.getByRole('dialog', { name: 'Votre avis compte' });
    const message = dialog.getByLabel('Votre message');
    await message.tap();
    // What the keyboard of the S20 leaves to the page
    await page.setViewportSize({ width: 360, height: 370 });
    await page.waitForTimeout(300);
    const field = (await message.boundingBox())!;
    const buttons = (await dialog.getByRole('button', { name: 'Envoyer' }).boundingBox())!;
    const window = (await dialog.boundingBox())!;
    expect(field.y).toBeGreaterThanOrEqual(window.y);
    expect(field.y + field.height).toBeLessThanOrEqual(buttons.y);
    expect(field.height).toBeGreaterThanOrEqual(80);
  });

  test('E2E-B11-07 lighter welcome page, FR and EN (EV-116, D-87, D-88)', async ({ page }) => {
    await signedOut(page);
    await page.goto('./');
    await expect(
      page.getByText(
        'Toutes vos photos réunies et rangées au même endroit. Vos albums, eux, vous suivent sur tous vos appareils : téléphone, tablette, PC.',
      ),
    ).toBeVisible();
    await expect(page.getByText("Il ne vous reste qu'à raconter l'histoire.")).toBeVisible();
    await expect(page.getByText('traverser le temps avec vous')).toBeVisible();
    for (const gone of [/en sécurité/, /Votre premier album/, /Votre compte garde vos albums/])
      await expect(page.getByText(gone)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Se connecter' })).toHaveCount(1);
    await expect(page.getByTestId('welcome-privacy')).toBeVisible();
    expect(await wider(page)).toBeLessThanOrEqual(0);
    await page.getByRole('radio', { name: 'Anglais' }).click();
    await expect(page.getByText('All that is left is to tell the story.')).toBeVisible();
    expect(await wider(page)).toBeLessThanOrEqual(0);
  });
});
