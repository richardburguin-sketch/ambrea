import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { albumWithPhotos } from './editor-helpers';
import { answerSupabase, signedOut, signInByCode, USER, type StoredFile } from './cloud-helpers';
import { choosePhotos, fixturePhotos } from './helpers';

// Lot 2.0.0-beta.5 « stockage » (campagne TF-B5, docs/tests/campagne-TF-B5.md, D-54, D-62 à D-65).
// Two devices are two browser contexts sharing the same answered service.

/** The service, shared by the devices of one test */
function sharedService() {
  return {
    albums: [] as unknown[],
    photos: [] as Record<string, unknown>[],
    files: new Map<string, StoredFile>(),
  };
}

async function onDevice(page: Page, service: ReturnType<typeof sharedService>) {
  await signedOut(page);
  const sent = await answerSupabase(page, service);
  await page.goto('./');
  await signInByCode(page);
  return sent;
}

test.describe('Lot « stockage » (2.0.0-beta.5)', () => {
  test('E2E-B5-01 a photo put in an album goes to the storage, original and thumbnail, then its row (TF-B5-02)', async ({
    page,
  }) => {
    const service = sharedService();
    const sent = await onDevice(page, service);
    await choosePhotos(page, fixturePhotos(3));
    await albumWithPhotos(page, 'Vacances', 2);
    await expect.poll(() => service.photos.length, { timeout: 20_000 }).toBe(2);
    const fps = service.photos.map((row) => row.fingerprint as string).sort();
    expect(sent.uploads.sort()).toEqual(
      fps.flatMap((fp) => [`${USER.id}/${fp}`, `${USER.id}/${fp}.thumb`]).sort(),
    );
    // The original as it is, not a reduced copy
    const original = service.files.get(`${USER.id}/${fps[0]}`)!;
    expect(original.body.length).toBe(service.photos.find((r) => r.fingerprint === fps[0])!.size);
    await expect(page.getByTestId('cloud-status')).toHaveAttribute('data-state', 'saved');
  });

  test('E2E-B5-02 on another device, the album is whole: its photos come from the storage (TF-B5-03)', async ({
    page,
    browser,
  }) => {
    const service = sharedService();
    await onDevice(page, service);
    await choosePhotos(page, fixturePhotos(2));
    await albumWithPhotos(page, 'Vacances', 2);
    await expect.poll(() => service.photos.length, { timeout: 20_000 }).toBe(2);
    await expect.poll(() => service.albums.length).toBe(1);

    // The other device: nothing in its library
    const other = await browser.newContext();
    const phone = await other.newPage();
    await onDevice(phone, service);
    await phone.getByRole('navigation').getByRole('button', { name: 'Vacances' }).click();
    const tiles = phone.getByTestId('album-photo');
    await expect(tiles).toHaveCount(2);
    await expect(phone.getByText('Photo introuvable')).toHaveCount(0);
    await expect
      .poll(() =>
        tiles
          .locator('img')
          .evaluateAll((imgs) => imgs.every((img) => (img as HTMLImageElement).naturalWidth > 0)),
      )
      .toBe(true);
    // In the library, under the photos of the albums; the large view reads the original
    await phone.getByRole('navigation').getByRole('button', { name: 'Ma bibliothèque' }).click();
    await expect(phone.locator('.tile__open')).toHaveCount(2);
    await phone.locator('.tile__open').first().dblclick();
    await expect
      .poll(() =>
        phone
          .locator('.viewer img')
          .evaluateAll((imgs) => imgs.some((img) => (img as HTMLImageElement).naturalWidth > 400)),
      )
      .toBe(true);
    await other.close();
  });

  test('E2E-B5-03 out of every album, the copy goes; a deleted album kept online keeps its photos (TF-B5-04, D-64)', async ({
    page,
  }) => {
    const service = sharedService();
    const sent = await onDevice(page, service);
    await choosePhotos(page, fixturePhotos(3));
    await albumWithPhotos(page, 'Été', 2);
    await expect.poll(() => service.photos.length, { timeout: 20_000 }).toBe(2);
    const first = await page.getByTestId('album-photo').first().getAttribute('data-fingerprint');
    await page
      .getByTestId('album-photo')
      .first()
      .getByRole('button', { name: /Retirer .* de l'album/ })
      .click();
    await expect.poll(() => service.photos.length, { timeout: 20_000 }).toBe(1);
    expect(sent.removed.sort()).toEqual(
      [`${USER.id}/${first}`, `${USER.id}/${first}.thumb`].sort(),
    );

    // Deleting the album: it stays online, and so does its photo
    // From the album itself, as the people do it
    await page.getByRole('button', { name: "Supprimer l'album" }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
    await expect
      .poll(() => (service.albums[0] as { deleted: boolean } | undefined)?.deleted, {
        timeout: 20_000,
      })
      .toBe(true);
    await page.waitForTimeout(2000);
    expect(service.photos).toHaveLength(1);
  });

  test('E2E-B5-04 « Mon compte » shows the room used, and warns from 80 % (TF-B5-06, D-62)', async ({
    page,
  }) => {
    const big = 'b'.repeat(64);
    const service = sharedService();
    // A photo of 900 MB in an album deleted but kept online: it stays (D-64), and fills the room
    service.albums.push({
      id: 'album:kept',
      user_id: USER.id,
      schema_version: 2,
      updated_at: 1,
      deleted: true,
      data: {
        id: 'album:kept',
        schemaVersion: 2,
        title: 'Ancien',
        format: 'square-30',
        createdAt: 1,
        updatedAt: 1,
        items: [{ fingerprint: big, photoId: 'x', addedAt: 1 }],
      },
    });
    service.photos.push({
      fingerprint: big,
      size: 900 * 1024 ** 2,
      name: 'grande.jpg',
      mime: 'image/jpeg',
      width: 4000,
      height: 3000,
      orientation: 1,
      taken_at: 1,
      date_estimated: false,
    });
    await onDevice(page, service);
    await page.getByTestId('account-button').click();
    const gauge = page.getByTestId('storage-gauge');
    await expect(gauge).toContainText('Photos de vos albums : 900 Mo utilisés sur 1 024 Mo.');
    await expect(gauge.getByRole('alert')).toContainText("L'espace est presque plein");
  });

  test('E2E-B5-05 the welcome page says what is kept, and « Confidentialité » tells everything (TF-B5-07)', async ({
    page,
  }) => {
    await signedOut(page);
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'Vos souvenirs, en sécurité' })).toBeVisible();
    await expect(
      page.getByText(
        'Les photos de vos albums sont gardées chez Ambrea, en Europe, dans un espace privé',
      ),
    ).toBeVisible();
    await page.getByTestId('welcome-privacy').click();
    const dialog = page.getByRole('dialog', { name: 'Confidentialité' });
    await expect(dialog.getByRole('heading', { level: 3 })).toHaveCount(8);
    await expect(dialog).toContainText("en fichier d'origine avec une miniature");
    await page.goBack();
    await page.getByRole('radio', { name: 'Anglais' }).click();
    await page.getByTestId('welcome-privacy').click();
    await expect(page.getByRole('dialog', { name: 'Privacy' })).toContainText('hosted in Europe');
    expect(requests.filter((url) => !url.startsWith('http://localhost'))).toEqual([]);
  });

  test('E2E-B5-06 accessible, and nothing wider than a 360 px phone with large text (TF-B5-09)', async ({
    page,
  }) => {
    const service = sharedService();
    await page.setViewportSize({ width: 360, height: 780 });
    await onDevice(page, service);
    const serious = async () =>
      (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact ?? ''),
      );
    await page.getByTestId('account-button').click();
    await expect(page.getByTestId('storage-gauge')).toBeVisible();
    expect(await serious()).toEqual([]);
    await page.getByTestId('privacy-open').click();
    expect(await serious()).toEqual([]);
    await page.evaluate(() => (document.documentElement.style.fontSize = '150%'));
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(extra).toBeLessThanOrEqual(0);
  });
});
