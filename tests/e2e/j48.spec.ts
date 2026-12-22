import { expect, test } from '@playwright/test';
import { albumWithPhotos, openExport } from './editor-helpers';
import { loadFolder } from './helpers';

// Campaign TF-J4.8 (docs/tests/campagne-TF-J4.8.md): 0.9 « Simplicité », the `[auto]` cases.

test.describe('Simplicité (J4.8)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
    await loadFolder(page);
    await page.getByRole('button', { name: 'OK' }).click();
  });

  test('E2E-J48-01 export by intention: the book first, the printer folded away (TF-J48-01, EV-21)', async ({
    page,
  }) => {
    await albumWithPhotos(page, 'Intention', 4);
    await page.getByRole('button', { name: 'Mettre en page' }).click();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
    await openExport(page);
    const radios = page.getByRole('dialog').getByRole('radio');
    await expect(radios.nth(0)).toHaveAccessibleName(/Un livre imprimé/);
    await expect(radios.nth(1)).toHaveAccessibleName(/Un PDF pour la famille/);
    await expect(radios.nth(0)).toBeChecked();
    await expect(page.getByLabel('Imprimeur', { exact: true })).toBeHidden();
    await page.getByTestId('export-printer-summary').click();
    await expect(page.getByLabel('Imprimeur', { exact: true })).toBeVisible();
    // The PDF to share always carries « Made with Ambrea » (EV-52, D-32): no box to untick
    await radios.nth(1).check();
    await expect(page.getByTestId('share-colophon')).toContainText('Made with Ambrea');
    await expect(page.getByRole('checkbox', { name: /Made with Ambrea/ })).toHaveCount(0);
  });

  test('E2E-J48-02 proofreading before export: a photo twice and a blank page, each with its page (TF-J48-02, EV-55, EV-37)', async ({
    page,
  }) => {
    await albumWithPhotos(page, 'Relecture', 4);
    await page.getByRole('button', { name: 'Mettre en page' }).click();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
    // Two blank pages after the cover
    await page.getByRole('button', { name: 'Ajouter une double page' }).click();
    await page.getByRole('button', { name: 'Imprimer ou partager', exact: true }).click();
    const warnings = page.getByTestId('export-warnings');
    await expect(warnings).toContainText(/Page \d+ : page vide/);
    const goTo = warnings.getByRole('button', { name: /Voir la page \d+/ });
    await expect(goTo.first()).toBeVisible();
    await goTo.last().click();
    await expect(page.getByTestId('export-dialog')).toHaveCount(0);
  });

  test('E2E-J48-03 the address of a deleted album leads to the list and says why (TF-J48-03, EV-36)', async ({
    page,
  }) => {
    await page.goto('./#/editor/album:nexistepas');
    // The list of albums, and why
    await expect(page.getByTestId('toast')).toHaveText("Cet album n'existe plus");
    await expect(page.getByRole('heading', { level: 1, name: 'Mes albums' })).toBeVisible();
  });
});
