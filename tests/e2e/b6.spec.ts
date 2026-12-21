import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { albumWithPhotos } from './editor-helpers';
import { answerSupabase, signedOut, signInByCode, USER, type StoredFile } from './cloud-helpers';
import { choosePhotos, fixturePhotos } from './helpers';

// Lot 2.0.0-beta.6 « finitions » (campagne TF-B6, docs/tests/campagne-TF-B6.md, D-66 à D-72)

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

const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
    ['serious', 'critical'].includes(v.impact ?? ''),
  );

test.describe('Lot « finitions » (2.0.0-beta.6)', () => {
  test('E2E-B6-01 the welcome page: new texts, and the free software in « Confidentialité » (TF-B6-01, 02)', async ({
    page,
  }) => {
    await signedOut(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      "Donnez à vos plus belles photos la place qu'elles méritent.",
    );
    await expect(page.getByText('Transformez vos photos en beaux albums imprimés')).toBeVisible();
    await expect(page.getByText(/PDF/)).toHaveCount(0);
    await expect(page.getByText('Partout avec vous')).toBeVisible();
    await page.getByTestId('welcome-privacy').click();
    const dialog = page.getByRole('dialog', { name: 'Confidentialité' });
    await expect(dialog.getByRole('heading', { name: 'Logiciels libres' })).toBeVisible();
    await expect(dialog).toContainText('libheif (licence LGPL 3.0)');
    await page.goBack();
    await page.getByRole('radio', { name: 'Anglais' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Give your best photos the place they deserve.',
    );
  });

  test('E2E-B6-02 a deleted album comes back from « Mon compte › Albums supprimés » (TF-B6-03)', async ({
    page,
  }) => {
    const online = service();
    await onDevice(page, online);
    await choosePhotos(page, fixturePhotos(2));
    await albumWithPhotos(page, 'Noël', 2);
    // Saved online first: only an album kept online can come back
    await expect.poll(() => online.albums.length, { timeout: 20_000 }).toBe(1);
    await page.getByRole('button', { name: "Supprimer l'album" }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
    await expect
      .poll(() => (online.albums[0] as { deleted?: boolean } | undefined)?.deleted, {
        timeout: 20_000,
      })
      .toBe(true);

    await page.getByTestId('account-button').click();
    await page.getByTestId('deleted-open').click();
    const dialog = page.getByRole('dialog', { name: 'Albums supprimés' });
    await expect(dialog.getByText('Noël')).toBeVisible();
    await expect(dialog).toContainText('2 photos');
    expect(await serious(page)).toEqual([]);
    await dialog.getByRole('button', { name: "Restaurer l'album Noël" }).click();
    await expect(dialog.getByTestId('deleted-restored')).toHaveText(
      '« Noël » est de retour dans vos albums.',
    );
    await expect(dialog.getByText('Aucun album supprimé.')).toBeVisible();
    expect((online.albums[0] as { deleted: boolean }).deleted).toBe(false);
    await page.goBack();
    await expect(page.getByRole('navigation').getByRole('button', { name: 'Noël' })).toBeVisible();
  });

  test('E2E-B6-03 once the PDF is ready, « Ouvrir le PDF » opens it; not for the JPG pages (TF-B6-05)', async ({
    page,
  }) => {
    await page.goto('./');
    await choosePhotos(page, fixturePhotos(4));
    await albumWithPhotos(page, 'Été', 4);
    await page.getByRole('button', { name: 'Mettre en page' }).click();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
    await page.getByRole('button', { name: 'Imprimer ou partager', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: "Exporter l'album" });
    await dialog.getByRole('radio', { name: /PDF à partager/ }).check();
    const downloading = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Exporter', exact: true }).click();
    await downloading;
    // Headless Chromium downloads a PDF instead of showing it: the opening itself is checked
    await page.evaluate(() => {
      const opened: string[][] = [];
      (window as unknown as { opened: string[][] }).opened = opened;
      window.open = ((url: string, target: string, features: string) => {
        opened.push([String(url), target, features]);
        return null;
      }) as typeof window.open;
    });
    await dialog.getByRole('button', { name: 'Ouvrir le PDF' }).click();
    const opened = await page.evaluate(() => (window as unknown as { opened: string[][] }).opened);
    expect(opened).toHaveLength(1);
    expect(opened[0]![0]).toMatch(/^blob:/);
    expect(opened[0]!.slice(1)).toEqual(['_blank', 'noopener']);
    await dialog.getByRole('button', { name: 'Fermer' }).click();

    await page.getByRole('button', { name: 'Imprimer ou partager', exact: true }).click();
    await dialog.getByRole('radio', { name: /Images JPG page par page/ }).check();
    const zip = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Exporter', exact: true }).click();
    await zip;
    await expect(dialog.getByText('Votre fichier est prêt.')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Ouvrir le PDF' })).toHaveCount(0);
  });

  test('E2E-B6-04 a capture joins the feedback, re-encoded as JPEG without metadata, in the account folder (TF-B6-06)', async ({
    page,
  }) => {
    const online = service();
    const sent = await onDevice(page, online);
    await page.getByTestId('account-button').click();
    await page.getByTestId('feedback-open').click();
    const dialog = page.getByRole('dialog', { name: 'Votre avis compte' });
    // A photo with its EXIF block, as a capture would be
    await dialog.getByTestId('feedback-capture').setInputFiles(fixturePhotos(1)[0]!);
    await expect(dialog.getByTestId('feedback-capture-ready')).toBeVisible();
    await dialog.getByLabel('Votre message').fill("Le bouton ne s'affiche pas");
    await dialog.getByRole('button', { name: 'Envoyer' }).click();
    await expect(dialog.getByRole('status').last()).toHaveText(
      'Merci ! Votre avis est bien arrivé.',
    );
    const path = sent.uploads.find((p) => p.startsWith('feedback-captures/'))!;
    expect(path).toMatch(new RegExp(`^feedback-captures/${USER.id}/[0-9a-f-]{36}\\.jpg$`));
    const jpeg = online.files.get(path)!.body;
    expect([jpeg[0], jpeg[1]]).toEqual([0xff, 0xd8]);
    expect(jpeg.includes(Buffer.from('Exif'))).toBe(false);
    expect(sent.feedback).toEqual([
      expect.objectContaining({
        capture_path: path.replace('feedback-captures/', ''),
        user_id: USER.id,
      }),
    ]);
  });

  test('E2E-B6-05 a file that is not an image is refused before anything is sent; accessible at 360 px (TF-B6-07, 08)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    const sent = await onDevice(page);
    await page.getByTestId('account-button').click();
    await page.getByTestId('feedback-open').click();
    const dialog = page.getByRole('dialog', { name: 'Votre avis compte' });
    await dialog.getByTestId('feedback-capture').setInputFiles({
      name: 'note.png',
      mimeType: 'image/png',
      buffer: Buffer.from('not an image at all'),
    });
    await expect(dialog.getByRole('alert')).toHaveText(
      "Ce fichier n'est pas une image. Choisissez une capture d'écran.",
    );
    await dialog.getByLabel('Votre message').fill('Test');
    await expect(dialog.getByRole('button', { name: 'Envoyer' })).toBeDisabled();
    expect(sent.uploads).toEqual([]);
    expect(await serious(page)).toEqual([]);
    await page.evaluate(() => (document.documentElement.style.fontSize = '150%'));
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(extra).toBeLessThanOrEqual(0);
  });
});
