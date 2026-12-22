import { expect, test, type Page } from '@playwright/test';
import { answerSupabase, signedOut, signInByCode, type StoredFile } from './cloud-helpers';
import { albumWithPhotos } from './editor-helpers';
import { choosePhotos, fixturePhotos } from './helpers';

// Lot 2.0.0-beta.15 « solidité de la sauvegarde » (campagne TF-B15)

const service = () => ({
  albums: [] as unknown[],
  photos: [] as Record<string, unknown>[],
  files: new Map<string, StoredFile>(),
});
const cloud = (page: Page) => page.getByTestId('cloud-status');

test('E2E-B15-01 two tabs open: each photo is sent once, by one of them, and both end « saved » (EV-73)', async ({
  page,
}) => {
  const kept = service();
  await signedOut(page);
  const first = await answerSupabase(page, kept);
  await page.goto('./');
  await signInByCode(page);
  await choosePhotos(page, fixturePhotos(6));

  // The album is made without network, so that nothing leaves before the two tabs are there
  const cut = (route: { abort(): Promise<void> }) => route.abort();
  await page.route('**/rest/v1/**', cut);
  await albumWithPhotos(page, 'Vacances', 6);
  await page.waitForTimeout(2000);
  expect(kept.files.size).toBe(0);
  await page.unroute('**/rest/v1/**', cut);
  const second = await page.context().newPage();
  const other = await answerSupabase(second, kept);
  await Promise.all([page.reload(), second.goto('./')]);

  await expect(cloud(page)).toHaveAttribute('data-state', 'saved', { timeout: 30_000 });
  await expect(cloud(second)).toHaveAttribute('data-state', 'saved', { timeout: 30_000 });
  const uploads = [...first.uploads, ...other.uploads];
  expect(kept.photos).toHaveLength(6);
  expect(new Set(uploads).size).toBe(12); // originals and thumbnails
  expect(uploads).toHaveLength(12);
});

test('E2E-B15-02 « Réessayer » with the keyboard, then no network: the focus stays in the window (A-B12-03)', async ({
  page,
}) => {
  const kept = service();
  await signedOut(page);
  await answerSupabase(page, kept);
  await page.goto('./');
  await signInByCode(page);
  // A folder of the browser itself, emptied afterwards like an unplugged drive
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const lab = await root.getDirectoryHandle('Lab', { create: true });
    const canvas = new OffscreenCanvas(400, 300);
    canvas.getContext('2d')!.fillRect(0, 0, 200, 300);
    const out = await (await lab.getFileHandle('a.jpg', { create: true })).createWritable();
    await out.write(await canvas.convertToBlob({ type: 'image/jpeg' }));
    await out.close();
    (window as unknown as { showDirectoryPicker: unknown }).showDirectoryPicker = async () => lab;
  });
  await page.getByRole('button', { name: 'Ajouter un dossier' }).first().click();
  await expect(page.locator('.tile__open')).toHaveCount(1, { timeout: 30_000 });
  await page.getByRole('button', { name: 'OK' }).click();
  await page.evaluate(async () =>
    (await navigator.storage.getDirectory()).removeEntry('Lab', { recursive: true }),
  );
  await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
  await page.getByRole('button', { name: 'Créer un album' }).click();
  await page.getByLabel("Nom de l'album").fill('Lab');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /Ouvrir l'album Lab/ }).click();
  await page.getByRole('button', { name: 'Ajouter des photos' }).click();
  await page.locator('.tile__open').click();
  await page.getByRole('button', { name: 'Ajouter 1 photo' }).click();
  await expect(cloud(page)).toHaveAttribute('data-state', 'incomplete', { timeout: 20_000 });
  await cloud(page).click();
  const dialog = page.getByRole('dialog', { name: 'Sauvegarde de vos albums' });
  await dialog.getByRole('button', { name: 'Réessayer' }).focus();
  await page.context().setOffline(true);
  await page.route('**/rest/v1/**', (route) => route.abort('internetdisconnected'));
  await page.keyboard.press('Enter');
  await expect(cloud(page)).toHaveAttribute('data-state', 'offline', { timeout: 20_000 });
  await expect(dialog.getByRole('button', { name: 'Fermer' })).toBeFocused();
});
