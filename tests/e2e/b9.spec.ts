import { expect, test, type Page } from '@playwright/test';
import { albumWithPhotos, openPages } from './editor-helpers';
import {
  answerSupabase,
  signedOut,
  signInByCode,
  USER,
  USER2,
  type StoredFile,
} from './cloud-helpers';
import { choosePhotos, fixturePhotos } from './helpers';

// Correctif 2.0.0-beta.9 (recette groupée B3-B8 du 21/12 : A-B-01 à A-B-04)

function service() {
  return {
    albums: [] as unknown[],
    photos: [] as Record<string, unknown>[],
    files: new Map<string, StoredFile>(),
  };
}

async function onDevice(page: Page, online = service()) {
  await signedOut(page);
  const sent = await answerSupabase(page, online);
  await page.goto('./');
  await signInByCode(page);
  return sent;
}

test.describe('Comptes cloisonnés (A-B-04)', () => {
  test('E2E-B9-01 a second account on the same device sees nothing of the first, and nothing of it is sent', async ({
    page,
  }) => {
    const online = service();
    await onDevice(page, online);
    await choosePhotos(page, fixturePhotos(2));
    await albumWithPhotos(page, 'Album de Marie', 2);
    await expect.poll(() => online.photos.length, { timeout: 20_000 }).toBe(2);
    expect(online.albums).toHaveLength(1);

    // Marie signs out, Paul signs in on the same device
    await page.getByTestId('account-button').click();
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    const sentToPaul = new Set<string>();
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().includes(USER2.id))
        sentToPaul.add(request.url());
    });
    await signInByCode(page, USER2.email);
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
    await expect(page.getByText('Album de Marie')).toHaveCount(0);
    await page.getByRole('navigation').getByRole('button', { name: 'Ma bibliothèque' }).click();
    await expect(page.locator('.tile__open')).toHaveCount(0);
    await page.waitForTimeout(3000);
    expect(online.photos).toHaveLength(2);
    expect(online.albums).toHaveLength(1);
    expect([...sentToPaul]).toEqual([]);
    expect([...online.files.keys()].every((path) => path.startsWith(`${USER.id}/`))).toBe(true);

    // Marie comes back: everything is still there
    await page.reload();
    await page.getByTestId('account-button').click();
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    await signInByCode(page);
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
    await expect(page.getByTestId('album-card').getByText('Album de Marie')).toBeVisible();
  });
});

test.describe('Nuage honnête (A-B-01)', () => {
  test('E2E-B9-02 the cloud says « to complete » while a photo of an album is not online, never « saved »', async ({
    page,
  }) => {
    const online = service();
    const lost = 'c'.repeat(64);
    // An album saved by another device whose photo was never sent, and is not on this one
    online.albums.push({
      id: 'album:lost',
      user_id: USER.id,
      schema_version: 2,
      updated_at: Date.now(),
      deleted: false,
      data: {
        id: 'album:lost',
        schemaVersion: 2,
        title: 'Test1263',
        format: 'square-30',
        createdAt: 1,
        updatedAt: Date.now(),
        items: [{ fingerprint: lost, photoId: 'x', addedAt: 1 }],
      },
    });
    await onDevice(page, online);
    const cloud = page.getByTestId('cloud-status');
    await expect(cloud).toHaveAttribute('data-state', 'incomplete', { timeout: 20_000 });
    await cloud.click();
    const dialog = page.getByRole('dialog', { name: 'Sauvegarde de vos albums' });
    await expect(dialog).toContainText("1 photo n'est pas encore en ligne");
    await expect(dialog.getByTestId('cloud-missing')).toContainText('introuvable sur cet appareil');
  });
});

test.describe('Éditeur et avis sur téléphone (A-B-02)', () => {
  test.use({ viewport: { width: 412, height: 915 }, hasTouch: true });

  async function editor(page: Page, online = service()) {
    const sent = await onDevice(page, online);
    await choosePhotos(page, fixturePhotos(6));
    await albumWithPhotos(page, 'Éditeur', 6);
    await page.getByRole('button', { name: 'Mettre en page' }).click();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
    return sent;
  }

  test('E2E-B9-03 in the editor the top bar stays reachable, and the photo panel never covers a window', async ({
    page,
  }) => {
    await editor(page);
    // Scrolling down the book used to fold the top bar away
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(100);
    }
    await expect(page.getByTestId('account-button')).toBeInViewport();

    // The panel « choose a photo for this box » is open…
    await openPages(page, 2);
    await page.getByTestId('page').nth(1).getByTestId('slot').first().tap();
    await page.getByRole('button', { name: 'Changer la photo' }).tap();
    await expect(page.locator('.panel--choosing')).toBeVisible();
    // …a window opens above it (the cloud, « Mon compte » being a page since EV-120)…
    await page.getByTestId('cloud-status').tap();
    const cloud = page.getByRole('dialog', { name: 'Sauvegarde de vos albums' });
    const close = (await cloud.getByRole('button', { name: 'Fermer' }).boundingBox())!;
    expect(
      await page.evaluate(
        ([x, y]) => document.elementFromPoint(x!, y!)?.closest('[role="dialog"]') != null,
        [close.x + close.width / 2, close.y + close.height / 2],
      ),
    ).toBe(true);
    await cloud.getByRole('button', { name: 'Fermer' }).tap();
    // …and « Mon compte » (a page since EV-120) takes its place, with « Donner mon avis » reachable
    await page.getByTestId('account-button').tap();
    const dialog = page.getByTestId('account-view');
    await expect(dialog).toBeVisible();
    // The page, not the panel, is what the finger meets
    const box = (await dialog.getByRole('heading', { name: 'Mon compte' }).boundingBox())!;
    const hit = await page.evaluate(
      ([x, y]) =>
        document.elementFromPoint(x!, y!)?.closest('[data-testid="account-view"]') != null,
      [box.x + box.width / 2, box.y + box.height / 2],
    );
    expect(hit).toBe(true);
    // « Donner mon avis » can be reached by scrolling, and opens the form
    await dialog.getByTestId('feedback-open').scrollIntoViewIfNeeded();
    await dialog.getByTestId('feedback-open').tap();
    await expect(page.getByRole('dialog', { name: 'Votre avis compte' })).toBeVisible();
  });

  test('E2E-B9-04 a feedback sent from the editor reaches the service, with and without a capture', async ({
    page,
  }) => {
    const sent = await editor(page);
    await page.getByTestId('account-button').tap();
    await page.getByTestId('feedback-open').tap();
    const dialog = page.getByRole('dialog', { name: 'Votre avis compte' });
    await dialog.getByLabel('Votre message').fill('Sans capture');
    await dialog.getByRole('button', { name: 'Envoyer' }).tap();
    await expect(dialog.getByRole('status')).toHaveText("Merci d'avoir partagé votre avis !");
    expect(sent.feedback).toHaveLength(1);
    // E2E-B13-03: the screen the person comes from, not « Mon compte »
    expect((sent.feedback[0] as { screen: string }).screen).toMatch(/^#\/editor\//);
    // A plain feedback has no column that only a later migration adds (A-B-02)
    expect(Object.keys(sent.feedback[0] as object)).not.toContain('capture_path');
    await dialog.getByRole('button', { name: 'Fermer' }).tap();

    await page.getByTestId('account-button').tap();
    await page.getByTestId('feedback-open').tap();
    const second = page.getByRole('dialog', { name: 'Votre avis compte' });
    await second.getByTestId('feedback-capture').setInputFiles(fixturePhotos(1)[0]!);
    await expect(second.getByTestId('feedback-capture-ready')).toBeVisible();
    await second.getByLabel('Votre message').fill('Avec capture');
    await second.getByRole('button', { name: 'Envoyer' }).tap();
    await expect(second.getByRole('status')).toHaveText("Merci d'avoir partagé votre avis !");
    expect(sent.feedback).toHaveLength(2);
    expect(sent.feedback[1]).toEqual(
      expect.objectContaining({ message: 'Avec capture', user_id: USER.id }),
    );
    expect((sent.feedback[1] as { capture_path: string }).capture_path).toMatch(
      new RegExp(`^${USER.id}/[0-9a-f-]{36}\\.jpg$`),
    );
  });
});

test.describe('Titres longs (A-B-03)', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  test('E2E-B9-05 a long title without spaces does not widen « Albums supprimés »', async ({
    page,
  }) => {
    const online = service();
    const title = 'Test1263'.padEnd(80, '4');
    online.albums.push({
      id: 'album:long',
      user_id: USER.id,
      schema_version: 2,
      updated_at: Date.now(),
      deleted: true,
      data: {
        id: 'album:long',
        schemaVersion: 2,
        title,
        format: 'square-30',
        createdAt: 1,
        updatedAt: 1,
        items: [],
      },
    });
    await onDevice(page, online);
    await page.getByTestId('account-button').tap();
    await page.getByTestId('deleted-open').tap();
    const dialog = page.getByRole('dialog', { name: 'Albums supprimés' });
    await expect(dialog.getByText(title)).toBeVisible();
    const overflow = await dialog.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
});

test.describe('Mémoire de synchronisation par base (A-B9-01)', () => {
  test('E2E-B10-01 an account back on a brand new database gets its albums again, nothing is deleted online', async ({
    page,
  }) => {
    const online = service();
    // B (USER) syncs an album from this browser
    await onDevice(page, online);
    await choosePhotos(page, fixturePhotos(2));
    await albumWithPhotos(page, 'Album de B', 2);
    await expect.poll(() => online.albums.length, { timeout: 20_000 }).toBe(1);

    // A (USER2) signs in on the same browser
    await page.getByTestId('account-button').click();
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    await signInByCode(page, USER2.email);
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
    await expect(page.getByText('Album de B')).toHaveCount(0);

    // B's database is gone here (the memory is kept): brand new database
    await page.getByTestId('account-button').click();
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    await expect(page.getByTestId('welcome-signin-top')).toBeVisible();
    // A plain file of the same site: no connection of the app is open, the deletion goes through
    await page.goto('./favicon.svg');
    await page.evaluate(async () => {
      for (const { name } of await indexedDB.databases()) {
        if (!name || !name.startsWith('albums-photo')) continue;
        await new Promise<void>((resolve, reject) => {
          const request = indexedDB.deleteDatabase(name);
          request.onsuccess = () => resolve();
          request.onerror = () => reject(request.error);
        });
      }
    });
    await page.goto('./');
    await signInByCode(page);
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
    await expect(page.getByTestId('album-card').getByText('Album de B')).toBeVisible({
      timeout: 20_000,
    });
    expect(online.albums).toHaveLength(1);
    expect((online.albums[0] as { deleted: boolean }).deleted).toBe(false);
  });
});
