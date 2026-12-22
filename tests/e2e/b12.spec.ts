import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { albumWithPhotos } from './editor-helpers';
import { answerSupabase, signedOut, signInByCode, type StoredFile } from './cloud-helpers';
import { fixturePhotos } from './helpers';

// 2.0.0-beta.12 : suites de la fiche B11 (campagne TF-B12)

const service = () => ({
  albums: [] as { id: string; deleted: boolean; data: { title: string } }[],
  photos: [] as Record<string, unknown>[],
  files: new Map<string, StoredFile>(),
});
async function signedIn(page: Page, kept = service()) {
  await signedOut(page);
  await answerSupabase(page, kept);
  await page.goto('./');
  await signInByCode(page);
  return kept;
}

/** A « drive » of the browser itself, that can be unplugged: the picker gives a real folder */
async function plug(page: Page, files: string[]) {
  const photos = files.map((f) => ({ name: f.split('/').pop()!, data: readFileSync(f, 'base64') }));
  await page.evaluate(async (list) => {
    const root = await navigator.storage.getDirectory();
    const lab = await root.getDirectoryHandle('Lab', { create: true });
    for (const { name, data } of list) {
      const out = await (await lab.getFileHandle(name, { create: true })).createWritable();
      await out.write(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
      await out.close();
    }
    (window as unknown as { showDirectoryPicker: unknown }).showDirectoryPicker = async () => lab;
  }, photos);
}
const unplug = (page: Page) =>
  page.evaluate(async () =>
    (await navigator.storage.getDirectory()).removeEntry('Lab', { recursive: true }),
  );

test('E2E-B12-01 drive unplugged: the cloud names the folder and says what to do; plugged in, « Réessayer » sends the photos (A-B11-02)', async ({
  page,
}) => {
  const kept = await signedIn(page);
  await plug(page, fixturePhotos(2));
  await page.getByRole('button', { name: 'Ajouter un dossier' }).first().click();
  await expect(page.locator('.tile__open')).toHaveCount(2, { timeout: 30_000 });
  await page.getByRole('button', { name: 'OK' }).click();
  await unplug(page);
  await albumWithPhotos(page, 'Vacances', 2);
  const cloud = page.getByTestId('cloud-status');
  await expect(cloud).toHaveAttribute('data-state', 'incomplete', { timeout: 20_000 });
  await cloud.click();
  const dialog = page.getByRole('dialog', { name: 'Sauvegarde de vos albums' });
  await expect(dialog.getByTestId('cloud-unplugged')).toContainText(
    "Le dossier Lab n'est pas accessible",
  );
  await expect(dialog).toContainText('2 photos à envoyer');
  await expect(dialog).not.toContainText('introuvables');
  // Still unplugged: said again, nothing lost
  const tried = page.waitForResponse((r) => r.url().includes('/rest/v1/album_photos'));
  await dialog.getByRole('button', { name: 'Réessayer' }).click();
  // This try is over before the drive is plugged in: otherwise it would send the photos itself
  await tried;
  await page.waitForTimeout(1000);
  await expect(cloud).toHaveAttribute('data-state', 'incomplete');
  await expect(dialog.getByTestId('cloud-unplugged')).toBeVisible();
  // The keyboard stays in the window
  await expect(dialog.getByRole('button', { name: 'Réessayer' })).toBeFocused();
  expect(kept.photos).toHaveLength(0);

  await plug(page, fixturePhotos(2));
  await dialog.getByRole('button', { name: 'Réessayer' }).click();
  await expect(cloud).toHaveAttribute('data-state', 'saved', { timeout: 20_000 });
  expect(kept.photos).toHaveLength(2);
  await expect(dialog.getByRole('button', { name: 'Fermer' })).toBeFocused();
});

test('E2E-B12-02 « Remettre une copie » brings a deleted album back for good (A-B11-01)', async ({
  page,
}) => {
  const kept = await signedIn(page);
  await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
  await page.getByRole('button', { name: 'Créer un album' }).click();
  await page.getByLabel("Nom de l'album").fill('Noël');
  await page.keyboard.press('Enter');
  await expect.poll(() => kept.albums.length).toBe(1);
  await page.getByTestId('account-button').click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger une copie de mes albums' }).click();
  const copy = await (await download).path();
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('button', { name: /Ouvrir l'album Noël/ }).click();
  await page.getByRole('button', { name: "Supprimer l'album" }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect.poll(() => kept.albums[0]!.deleted).toBe(true);

  await page.getByTestId('account-button').click();
  await page.getByTestId('backup-input').setInputFiles({
    name: 'copie.json',
    mimeType: 'application/json',
    buffer: readFileSync(copy),
  });
  await expect.poll(() => kept.albums[0]!.deleted).toBe(false);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForTimeout(2500);
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
  await expect(page.getByTestId('album-card').getByText('Noël')).toBeVisible();
  expect(kept.albums.map((a) => a.deleted)).toEqual([false]);
});

test.describe('Téléphone (360 px)', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  test('E2E-B12-03 feedback: the capture before the message, and the new thanks, FR and EN (EV-117, EV-118)', async ({
    page,
  }) => {
    await signedIn(page);
    for (const [language, send, thanks] of [
      ['Français', 'Envoyer', "Merci d'avoir partagé votre avis !"],
      ['Anglais', 'Send', 'Thank you for sharing your feedback!'],
    ] as const) {
      await page.getByRole('radio', { name: language }).click();
      await page.getByTestId('account-button').tap();
      await page.getByTestId('feedback-open').tap();
      const dialog = page.getByTestId('feedback-dialog');
      const message = dialog.locator('textarea');
      const capture = (await dialog.getByTestId('feedback-capture').boundingBox())!;
      expect(capture.y).toBeLessThan((await message.boundingBox())!.y);
      await message.fill('Test');
      await dialog.getByRole('button', { name: send }).tap();
      await expect(dialog.getByRole('status')).toHaveText(thanks);
      await dialog.getByRole('button').last().tap();
    }
  });

  test('E2E-B12-04 welcome page without « Simple, vraiment » (EV-119)', async ({ page }) => {
    await signedOut(page);
    await page.goto('./');
    await expect(page.getByText('Partout avec vous')).toBeVisible();
    await expect(page.getByText('Un livre qui dure')).toBeVisible();
    await expect(page.locator('.welcome__family li')).toHaveCount(2);
    await expect(page.getByText('Simple, vraiment')).toHaveCount(0);
  });
});
