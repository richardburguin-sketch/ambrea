import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { CONTENT_SECURITY_POLICY } from '../../vite.config';
import { loadFolder } from './helpers';

async function albumsInDb(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ title: string; items: unknown[] }[]>((resolve) => {
        const open = indexedDB.open('albums-photo');
        open.onsuccess = () => {
          const request = open.result.transaction('albums').objectStore('albums').getAll();
          request.onsuccess = () => {
            resolve(request.result as { title: string; items: unknown[] }[]);
            open.result.close();
          };
        };
      }),
  );
}

async function createAlbum(page: Page, title: string) {
  await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
  await page.getByRole('button', { name: 'Créer un album' }).click();
  await page.getByLabel("Nom de l'album").fill(title);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('toast')).toHaveText('Enregistré.');
  // The photos of the album come next (EV-130)
  await page.getByRole('button', { name: 'Annuler' }).click();
}

test.describe('Albums (J2)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
  });

  test('E2E-J2-01 create an album, select photos in the library and add them', async ({ page }) => {
    await loadFolder(page);
    await page.getByRole('button', { name: 'OK' }).click();
    await createAlbum(page, 'Test Noël');
    await expect(
      page.getByRole('navigation').getByRole('button', { name: 'Test Noël' }),
    ).toBeVisible();

    await page.getByRole('navigation').getByRole('button', { name: 'Ma bibliothèque' }).click();
    const tiles = page.locator('.tile__open');
    for (const i of [0, 1, 2]) await tiles.nth(i).click();
    await expect(page.getByTestId('selected-count')).toHaveText('3 photos sélectionnées');
    await page.getByRole('button', { name: 'Ajouter à un album…' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Test Noël/ })
      .click();
    await expect(page.getByTestId('usage-badge')).toHaveCount(3);
    expect((await albumsInDb(page))[0]!.items).toHaveLength(3);

    // "Jamais utilisées" no longer shows them
    await page.getByRole('radio', { name: 'Jamais utilisées' }).click();
    await expect(page.getByTestId('usage-badge')).toHaveCount(0);
  });

  test('E2E-J2-02 albums survive a reload; the album opens with its own photos', async ({
    page,
  }) => {
    await loadFolder(page);
    await page.getByRole('button', { name: 'OK' }).click();
    await createAlbum(page, 'Test Vacances');
    await page.getByRole('button', { name: 'Ajouter des photos' }).click();
    await expect(
      page.getByText('Choisissez les photos à ajouter à « Test Vacances »'),
    ).toBeVisible();
    await page.locator('.tile__open').nth(4).click();
    await page.locator('.tile__open').nth(5).click();
    await page.getByRole('button', { name: 'Ajouter 2 photos' }).click();
    await expect(page.getByTestId('album-photo')).toHaveCount(2);

    await page.reload();
    await page.getByRole('navigation').getByRole('button', { name: 'Test Vacances' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Vacances');
    await expect(page.getByTestId('album-photo')).toHaveCount(2);
    await page.locator('.album-photo__open').first().click();
    await expect(page.getByTestId('photo-viewer')).toContainText('1 sur 2');
    await page.keyboard.press('Escape');

    // Rename then delete (with confirmation); the library is untouched
    await page.getByRole('button', { name: 'Renommer' }).click();
    await page.getByLabel("Nom de l'album").fill('Été 2026');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Été 2026');
    await page.getByRole('button', { name: "Supprimer l'album" }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
    await expect(page.getByTestId('albums-empty')).toBeVisible();
    expect(await albumsInDb(page)).toHaveLength(0);
  });

  test('E2E-J2-03 the CSP is in the built page and nothing is blocked or sent elsewhere', async ({
    page,
  }) => {
    const violations: string[] = [];
    page.on('console', (msg) => {
      if (/Content Security Policy|Refused to/.test(msg.text())) violations.push(msg.text());
    });
    const foreign: string[] = [];
    page.on('request', (request) => {
      if (
        !request.url().startsWith('http://localhost:4173/') &&
        !/^(blob|data):/.test(request.url())
      )
        foreign.push(request.url());
    });
    await page.reload();
    await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
      'content',
      CONTENT_SECURITY_POLICY,
    );
    await loadFolder(page);
    await createAlbum(page, 'CSP');
    expect(violations).toEqual([]);
    expect(foreign).toEqual([]);
  });

  test('A11Y-01 (J2): albums page, album page and dialogs have no serious violation', async ({
    page,
  }) => {
    await loadFolder(page);
    const check = async () => {
      const results = await new AxeBuilder({ page }).analyze();
      const blocking = results.violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact ?? ''),
      );
      expect(blocking.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    };
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
    await check();
    await page.getByRole('button', { name: 'Créer un album' }).click();
    await check();
    await page.getByLabel("Nom de l'album").fill('Accessible');
    await page.keyboard.press('Enter');
    await check();
    await page.getByRole('button', { name: 'Annuler' }).click();
    await check();
    await page.getByRole('button', { name: "Supprimer l'album" }).click();
    await check();
  });
});
