import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { answerSupabase, signedOut, signInByCode, type StoredFile } from './cloud-helpers';
import { albumWithPhotos, layoutInDb, openExport, openPages } from './editor-helpers';
import { choosePhotos, fixturePhotos } from './helpers';

// Lot 2.0.0-beta.16 « export en pas à pas » (campagne TF-B16, D-97, D-98)

const extraWidth = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
    ['serious', 'critical'].includes(v.impact ?? ''),
  );
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/b16-${name}.png` });
};
const fits = async (page: Page, what: string) => {
  for (const size of ['100%', '130%', '150%']) {
    await page.evaluate((s) => (document.documentElement.style.fontSize = s), size);
    expect(await extraWidth(page), `${what} ${size}`).toBeLessThanOrEqual(0);
    const inside = await page.getByRole('dialog').evaluate((d) => d.scrollWidth - d.clientWidth);
    expect(inside, `${what} ${size}, inside`).toBeLessThanOrEqual(0);
  }
  await page.evaluate(() => (document.documentElement.style.fontSize = ''));
};

async function laidOut(page: Page, title: string, photos: number) {
  await page.goto('./');
  await choosePhotos(page, fixturePhotos(photos));
  await albumWithPhotos(page, title, photos);
  await page.getByRole('button', { name: 'Mettre en page' }).click();
  await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
  await expect(page.getByTestId('page').first()).toBeVisible();
}

test.describe('Téléphone (360 px)', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  test('E2E-B16-01 check, choose, file: only the places concerned, one step back at a time, the layout untouched (D-97, D-98)', async ({
    page,
  }) => {
    await laidOut(page, 'Été', 6);
    await openPages(page, 2);
    await page.getByRole('button', { name: 'Ajouter 2 pages après la page 3' }).tap();
    const before = await layoutInDb(page, 'Été');
    const dialog = page.getByTestId('export-dialog');
    const steps = dialog.getByTestId('export-steps');

    await page.getByRole('button', { name: 'Imprimer ou partager', exact: true }).tap();
    await expect(steps).toHaveAccessibleName('Étape 1 sur 3');
    await expect(dialog.getByRole('heading', { level: 2 })).toHaveText(/à vérifier$/);
    await expect(dialog.getByText('Page 4 : page vide')).toBeVisible();
    await expect(dialog.getByText('Page 5 : page vide')).toBeVisible();
    // The photo itself is shown, not only its page
    await expect(
      dialog
        .getByRole('listitem')
        .filter({ hasText: 'photo peut-être floue' })
        .locator('img')
        .first(),
    ).toBeVisible();
    expect(await serious(page)).toEqual([]);
    await fits(page, 'check');
    await shot(page, '1');

    await dialog.getByRole('button', { name: 'Continuer' }).tap();
    await expect(steps).toHaveAccessibleName('Étape 2 sur 3');
    await expect(dialog).toHaveAccessibleName('Que voulez-vous faire ?');
    expect(await serious(page)).toEqual([]);
    await fits(page, 'choose');
    await shot(page, '2');

    // Back, by the phone then by the screen: one step at a time
    await page.goBack();
    await expect(steps).toHaveAccessibleName('Étape 1 sur 3');
    await dialog.getByRole('button', { name: 'Continuer' }).tap();
    await dialog.getByRole('button', { name: 'Retour', exact: true }).tap();
    await expect(steps).toHaveAccessibleName('Étape 1 sur 3');
    await dialog.getByRole('button', { name: 'Continuer' }).tap();

    const downloading = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Créer le fichier' }).tap();
    expect((await downloading).suggestedFilename()).toBe(
      'Été - Saal Digital - pages intérieures.pdf',
    );
    await expect(steps).toHaveAccessibleName('Étape 3 sur 3');
    await expect(dialog).toHaveAccessibleName('Votre fichier est prêt.');
    await expect(dialog).toContainText('Allez sur le site de Saal Digital.');
    await expect(
      dialog.getByRole('button', { name: 'Télécharger la couverture (JPG)' }),
    ).toBeVisible();
    expect(await serious(page)).toEqual([]);
    await fits(page, 'done');
    await shot(page, '3');

    // The phone's back three times in a row: choice, check, layout, never out of Ambrea
    await page.goBack();
    await expect(steps).toHaveAccessibleName('Étape 2 sur 3');
    await page.goBack();
    await expect(steps).toHaveAccessibleName('Étape 1 sur 3');
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/#\/editor\//);
    expect(await layoutInDb(page, 'Été')).toEqual(before);
    await expect(page.getByRole('button', { name: 'Annuler la dernière action' })).toBeEnabled();

    // From a place to check straight to its page
    await page.getByRole('button', { name: 'Imprimer ou partager', exact: true }).tap();
    await dialog.getByRole('button', { name: 'Voir la page 5' }).tap();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('[data-page-index="4"]')).toBeInViewport();
  });

  test('E2E-B16-04 the month is read in full, even with large text (A-B15-01)', async ({
    page,
  }) => {
    await page.goto('./');
    await choosePhotos(page, fixturePhotos(3));
    await page.locator('.tile__open').first().tap();
    await page.getByRole('button', { name: /Coup de cœur/ }).tap();
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).tap();
    await page.getByRole('button', { name: 'Créer un album' }).tap();
    await page.getByLabel("Nom de l'album").fill('Été');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: /Ouvrir l'album Été/ }).tap();
    await page.getByRole('button', { name: 'Ajouter des photos' }).tap();
    // Since EV-123, the months are a list: the longest one is read in full in its box
    const month = page.getByLabel('Du mois de');
    for (const size of ['100%', '130%']) {
      await page.evaluate((s) => (document.documentElement.style.fontSize = s), size);
      const room = await month.evaluate((input) => {
        const style = getComputedStyle(input);
        const pen = document.createElement('canvas').getContext('2d')!;
        pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const inner =
          input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        return inner - pen.measureText('sept. 2026').width;
      });
      // Plus the arrow of the browser
      expect(room, size).toBeGreaterThanOrEqual(18);
    }
    await shot(page, 'mois');
  });
});

test('E2E-B16-02 nothing to check: straight to the choice, in two steps; the family PDF ends without the printer steps', async ({
  page,
}) => {
  await laidOut(page, 'Net', 2);
  await page.getByRole('button', { name: 'Imprimer ou partager', exact: true }).click();
  const dialog = page.getByTestId('export-dialog');
  // The small test photos may be blurry in print: only the count of steps is conditional
  const checks = await dialog.getByTestId('export-warnings').count();
  await expect(dialog.getByTestId('export-steps')).toHaveAccessibleName(
    checks ? 'Étape 1 sur 3' : 'Étape 1 sur 2',
  );
  await dialog.press('Escape');
  await openExport(page);
  await dialog.getByRole('radio', { name: /Un PDF pour la famille/ }).check();
  const downloading = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Créer le fichier' }).click();
  expect((await downloading).suggestedFilename()).toBe('Net - à partager.pdf');
  await expect(dialog.getByRole('button', { name: 'Ouvrir le PDF' })).toBeVisible();
  await expect(dialog.getByText('Et maintenant ?')).toHaveCount(0);
  await shot(page, 'pc-fin');
  await dialog.getByRole('button', { name: 'Terminer' }).click();
  await expect(dialog).toHaveCount(0);
});

test('E2E-B16-03 deleted albums: all back at once, or all erased after a confirmation; how long they are kept is said (EV-122)', async ({
  page,
}) => {
  const gone = (id: string, title: string) => ({
    id: `album:${id}`,
    data: {
      id: `album:${id}`,
      schemaVersion: 2,
      title,
      format: 'square-30',
      createdAt: 1,
      updatedAt: 1000,
      items: [],
    },
    schema_version: 2,
    updated_at: 2000,
    deleted: true,
    erased: false,
  });
  const online = {
    albums: [gone('a', 'Noël'), gone('b', 'Pâques')] as unknown[],
    photos: [] as Record<string, unknown>[],
    files: new Map<string, StoredFile>(),
  };
  type Row = { id: string; deleted: boolean; erased?: boolean };
  await signedOut(page);
  await answerSupabase(page, online);
  await page.goto('./');
  await signInByCode(page);
  await page.getByTestId('account-button').click();
  await page.getByTestId('deleted-open').click();
  const dialog = page.getByRole('dialog', { name: 'Albums supprimés' });
  await expect(dialog).toContainText('gardé 30 jours');
  // E2E-B19-02: the button is clear of the first album (A-B18-04)
  const all = (await dialog.getByRole('button', { name: 'Tout restaurer (2)' }).boundingBox())!;
  const first = (await dialog.locator('.deleted__item').first().boundingBox())!;
  expect(first.y - (all.y + all.height)).toBeGreaterThanOrEqual(12);
  // 2000 ms after 1970 by the clock of the row, 30 days later
  await expect(dialog.getByTestId('deleted-until').first()).toHaveText(
    'Supprimé définitivement le 31 janvier 1970',
  );
  await dialog.getByRole('button', { name: 'Tout supprimer définitivement' }).click();
  const confirm = page.getByTestId('erase-all-confirm');
  await expect(confirm).toContainText("C'est irréversible");
  await confirm.getByRole('button', { name: 'Annuler' }).click();
  expect((online.albums as Row[]).some((a) => a.erased)).toBe(false);

  await dialog.getByRole('button', { name: 'Tout restaurer (2)' }).click();
  await expect(dialog.getByTestId('deleted-all-done')).toHaveText('2 albums sont de retour.');
  expect((online.albums as Row[]).every((a) => !a.deleted)).toBe(true);
  await dialog.getByRole('button', { name: 'Fermer' }).click();

  // Deleted again, then erased for good, together
  await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
  for (const title of ['Noël', 'Pâques']) {
    await page.getByRole('button', { name: new RegExp(`Ouvrir l'album ${title}`) }).click();
    await page.getByRole('button', { name: "Supprimer l'album" }).click();
    await expect(page.getByRole('dialog')).toContainText('30 jours pour le restaurer');
    await page.getByRole('dialog').getByRole('button', { name: 'Supprimer', exact: true }).click();
  }
  await expect.poll(() => (online.albums as Row[]).every((a) => a.deleted)).toBe(true);
  await page.getByTestId('account-button').click();
  await page.getByTestId('deleted-open').click();
  await dialog.getByRole('button', { name: 'Tout supprimer définitivement' }).click();
  await confirm.getByRole('button', { name: 'Tout supprimer définitivement' }).click();
  await expect(dialog.getByTestId('deleted-all-done')).toHaveText(
    '2 albums sont supprimés définitivement.',
  );
  expect((online.albums as Row[]).every((a) => a.erased)).toBe(true);
  await expect(dialog.getByText('Aucun album supprimé.')).toBeVisible();
});
