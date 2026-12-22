import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { answerSupabase, signedOut, signInByCode, type StoredFile } from './cloud-helpers';

// Lot 2.0.0-beta.20 « photos d'un dossier du téléphone » (campagne TF-B20, A-B19-01)

const service = () => ({
  albums: [] as unknown[],
  photos: [] as Record<string, unknown>[],
  files: new Map<string, StoredFile>(),
});
const cloud = (page: Page) => page.getByTestId('cloud-status');
const banner = (page: Page) => page.getByTestId('save-banner');
const cut = (route: { abort(): Promise<void> }) => route.abort();
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/b20-${name}.png` });
};

/**
 * A phone whose folder « DCIM » has three photos, and whose access to it can lapse, as Android
 * does after a reload: `access` is what the browser grants, `answer` what the person would say.
 */
async function phone(page: Page) {
  await page.addInitScript(() => {
    const proto = FileSystemDirectoryHandle.prototype as unknown as Record<string, unknown>;
    proto.queryPermission = async () => localStorage.getItem('test.access') ?? 'granted';
    proto.requestPermission = async () => {
      localStorage.setItem('test.asked', String(Number(localStorage.getItem('test.asked')) + 1));
      if (localStorage.getItem('test.answer') === 'granted')
        localStorage.setItem('test.access', 'granted');
      return localStorage.getItem('test.access') ?? 'granted';
    };
    (window as unknown as { showDirectoryPicker: unknown }).showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle('DCIM', { create: true });
  });
}
async function addFolder(page: Page) {
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const dcim = await root.getDirectoryHandle('DCIM', { create: true });
    for (const n of [1, 2, 3]) {
      const canvas = new OffscreenCanvas(400, 300);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = `rgb(${n * 60}, 120, 90)`;
      ctx.fillRect(0, 0, 400, 300);
      const file = await dcim.getFileHandle(`2026120${n}_101010.jpg`, { create: true });
      const out = await file.createWritable();
      await out.write(await canvas.convertToBlob({ type: 'image/jpeg' }));
      await out.close();
    }
  });
  await page.getByRole('button', { name: 'Ajouter un dossier' }).first().click();
  await expect(page.locator('.tile__open')).toHaveCount(3, { timeout: 30_000 });
  await page.getByRole('button', { name: 'OK' }).click();
}
const lapse = (page: Page, answer: 'granted' | 'denied') =>
  page.evaluate((value) => {
    localStorage.setItem('test.access', 'prompt');
    localStorage.setItem('test.answer', value);
  }, answer);

async function createAlbum(page: Page, title: string) {
  await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
  await page.getByRole('button', { name: 'Créer un album' }).click();
  await page.getByLabel("Nom de l'album").fill(title);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: new RegExp(`Ouvrir l'album ${title}`) }).click();
}
async function addAll(page: Page) {
  await page.getByRole('button', { name: 'Ajouter des photos' }).click();
  for (const i of [0, 1, 2]) await page.locator('.tile__open').nth(i).click();
  await page.getByRole('button', { name: 'Ajouter 3 photos' }).click();
  await expect(page.getByTestId('album-photo')).toHaveCount(3);
}
/** Copies waiting to be sent in the private storage of the browser */
const copies = (page: Page) =>
  page.evaluate(async () => {
    type Dir = FileSystemDirectoryHandle & { values(): AsyncIterable<FileSystemHandle> };
    const count = async (dir: Dir): Promise<number> => {
      let n = 0;
      for await (const entry of dir.values())
        n += entry.kind === 'file' ? 1 : await count(entry as Dir);
      return n;
    };
    try {
      return await count(
        (await (await navigator.storage.getDirectory()).getDirectoryHandle('ambrea-copies')) as Dir,
      );
    } catch {
      return 0;
    }
  });

async function start(page: Page, kept = service()) {
  await phone(page);
  await signedOut(page);
  const sent = await answerSupabase(page, kept);
  await page.goto('./');
  await signInByCode(page);
  return sent;
}

test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

test('E2E-B20-01 access to the folder lost after a reload: asked again when adding, and the photos leave (A-B19-01)', async ({
  page,
}) => {
  const kept = service();
  await start(page, kept);
  await addFolder(page);
  await createAlbum(page, 'DCIM');
  await lapse(page, 'granted');
  await page.reload();
  await addAll(page);
  await expect.poll(() => kept.photos.length, { timeout: 20_000 }).toBe(3);
  expect(await page.evaluate(() => localStorage.getItem('test.asked'))).toBe('1');
  await expect(cloud(page)).toHaveAttribute('data-state', 'saved', { timeout: 20_000 });
  await expect(banner(page)).toHaveCount(0);
});

test('E2E-B20-02 added without network, then the access is lost: the waiting copies leave, and are deleted (D-103)', async ({
  page,
}) => {
  const kept = service();
  await start(page, kept);
  await addFolder(page);
  await page.route('**/rest/v1/**', cut);
  await createAlbum(page, 'Train');
  await addAll(page);
  await expect.poll(() => copies(page)).toBe(3);
  await lapse(page, 'denied');
  await page.unroute('**/rest/v1/**', cut);
  await page.reload();
  await expect.poll(() => kept.photos.length, { timeout: 30_000 }).toBe(3);
  await expect.poll(() => copies(page), { timeout: 20_000 }).toBe(0);
  expect(new Set(kept.photos.map((p) => p.name))).toEqual(
    new Set(['20261201_101010.jpg', '20261202_101010.jpg', '20261203_101010.jpg']),
  );
  // The photos of the folder itself are untouched
  expect(
    await page.evaluate(async () => {
      const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('DCIM');
      let n = 0;
      for await (const file of (dir as unknown as { values(): AsyncIterable<unknown> }).values())
        if (file) n++;
      return n;
    }),
  ).toBe(3);
});

test('E2E-B20-05 Ambrea opened without network and the session asleep: the photos added are copied too (review)', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const kept = service();
  await start(page, kept);
  await addFolder(page);
  await createAlbum(page, 'Avion');
  await expect.poll(() => kept.albums.length).toBe(1);
  const session = (left: number) =>
    page.evaluate((seconds) => {
      const key = Object.keys(localStorage).find((k) => k.endsWith('-auth-token'))!;
      const value = JSON.parse(localStorage.getItem(key)!) as Record<string, unknown>;
      value.expires_at = Math.floor(Date.now() / 1000) + seconds;
      localStorage.setItem(key, JSON.stringify(value));
    }, left);
  await page.route(/\/(rest|auth)\/v1\//, cut);
  await session(-3600);
  await page.reload();
  await addAll(page);
  await expect.poll(() => copies(page), { timeout: 15_000 }).toBe(3);
  // The network is back, the folder is out of reach
  await lapse(page, 'denied');
  await session(3600);
  await page.unroute(/\/(rest|auth)\/v1\//, cut);
  await page.reload();
  await expect.poll(() => kept.photos.length, { timeout: 30_000 }).toBe(3);
});

test('E2E-B20-03 access refused: the album says it, and « Terminer la sauvegarde » finishes the job (D-104)', async ({
  page,
}) => {
  const kept = service();
  await start(page, kept);
  await addFolder(page);
  await createAlbum(page, 'Refus');
  await lapse(page, 'denied');
  await page.reload();
  await addAll(page);
  await expect(banner(page)).toContainText(
    '3 photos de cet album ne sont pas encore sauvegardées',
    { timeout: 20_000 },
  );
  await shot(page, 'bandeau');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual([]);
  for (const size of ['100%', '150%']) {
    await page.evaluate((s) => (document.documentElement.style.fontSize = s), size);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
  }
  expect(kept.photos).toHaveLength(0);
  await page.evaluate(() => localStorage.setItem('test.answer', 'granted'));
  await banner(page).getByRole('button', { name: 'Terminer la sauvegarde' }).click();
  await expect.poll(() => kept.photos.length, { timeout: 20_000 }).toBe(3);
  await expect(banner(page)).toHaveCount(0, { timeout: 20_000 });
});

test('E2E-B20-04 on another device, the album says where its photos are, and so does the export (D-104)', async ({
  page,
}) => {
  const kept = service();
  const lost = 'c'.repeat(64);
  const slot = { fingerprint: lost, crop: { zoom: 1, x: 0.5, y: 0.5 } };
  kept.albums.push({
    id: 'album:0000-aaaa',
    schema_version: 2,
    updated_at: Date.now(),
    deleted: false,
    data: {
      id: 'album:0000-aaaa',
      schemaVersion: 2,
      title: 'Ailleurs',
      format: 'square-30',
      createdAt: 1,
      updatedAt: Date.now(),
      items: [{ fingerprint: lost, photoId: 'x', addedAt: 1 }],
      layout: {
        pages: [
          { id: 'page:a', template: 'cover', slots: [slot], texts: [null] },
          { id: 'page:b', template: 'single-full', slots: [slot], texts: [''] },
          { id: 'page:c', template: 'single-full', slots: [slot], texts: [''] },
        ],
      },
    },
  });
  await start(page, kept);
  await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
  await page.getByRole('button', { name: /Ouvrir l'album Ailleurs/ }).click();
  await expect(banner(page)).toContainText("est encore sur l'appareil où vous l'avez ajoutée", {
    timeout: 20_000,
  });
  await expect(banner(page).getByRole('button')).toHaveCount(0);
  await expect(page.getByTestId('album-photo')).toContainText('Sur votre autre appareil');
  await shot(page, 'ailleurs');
  await page.getByRole('button', { name: 'Mettre en page' }).click();
  await page.getByRole('button', { name: 'Imprimer ou partager', exact: true }).click();
  await expect(page.getByTestId('export-warnings')).toContainText(
    'Page 1 : photo absente de cet appareil',
  );
});
