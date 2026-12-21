import { expect, test } from '@playwright/test';
import { albumWithPhotos } from './editor-helpers';
import { answerSupabase, signedOut, signInByCode, USER, type StoredFile } from './cloud-helpers';
import { choosePhotos, fixturePhotos } from './helpers';

// 2.0.0-beta.7 « Supprimer définitivement » (campagne TF-B7, D-73, EV-97)

test('E2E-B7-01 a deleted album is erased for good after a confirmation; its photos leave the storage, those of another album stay (TF-B7-01, 02)', async ({
  page,
}) => {
  const online = {
    albums: [] as unknown[],
    photos: [] as Record<string, unknown>[],
    files: new Map<string, StoredFile>(),
  };
  await signedOut(page);
  const sent = await answerSupabase(page, online);
  await page.goto('./');
  await signInByCode(page);
  await choosePhotos(page, fixturePhotos(3));
  // « Garder » uses the first two photos; « Test » the first three
  await albumWithPhotos(page, 'Garder', 2);
  await albumWithPhotos(page, 'Test', 3);
  await expect.poll(() => online.photos.length, { timeout: 20_000 }).toBe(3);
  const fps = await page
    .getByTestId('album-photo')
    .evaluateAll((items) => items.map((item) => item.getAttribute('data-fingerprint')!));
  const only = fps.find((fp) => fp !== fps[0] && fp !== fps[1])!;
  const shared = fps.filter((fp) => fp !== only).sort();
  await page.getByRole('button', { name: "Supprimer l'album" }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect
    .poll(() => online.albums.filter((a) => (a as { deleted: boolean }).deleted).length, {
      timeout: 20_000,
    })
    .toBe(1);

  await page.getByTestId('account-button').click();
  await page.getByTestId('deleted-open').click();
  const dialog = page.getByRole('dialog', { name: 'Albums supprimés' });
  await dialog.getByRole('button', { name: "Supprimer définitivement l'album Test" }).click();
  const confirm = page.getByRole('dialog', { name: 'Supprimer définitivement « Test » ?' });
  await expect(confirm).toContainText("C'est irréversible");
  await confirm.getByRole('button', { name: 'Annuler' }).click();
  expect(online.albums).toHaveLength(2);

  await dialog.getByRole('button', { name: "Supprimer définitivement l'album Test" }).click();
  await confirm.getByRole('button', { name: 'Supprimer définitivement' }).click();
  await expect(dialog.getByTestId('deleted-erased')).toContainText(
    '« Test » est supprimé définitivement.',
  );
  await expect(dialog.getByText('Aucun album supprimé.')).toBeVisible();
  // Online, only an empty trace stays, so the other devices remove it too (review of PR #54)
  const trace = online.albums.find((a) => (a as { erased?: boolean }).erased) as {
    data: unknown;
    deleted: boolean;
  };
  expect(trace).toMatchObject({ deleted: true, data: {} });
  // The photo of « Test » only leaves the storage; those « Garder » uses stay
  await expect
    .poll(() => online.photos.map((p) => p.fingerprint as string).sort(), { timeout: 20_000 })
    .toEqual(shared);
  expect(sent.removed.sort()).toEqual([`${USER.id}/${only}`, `${USER.id}/${only}.thumb`].sort());
});
