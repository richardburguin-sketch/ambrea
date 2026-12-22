import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { answerSupabase, signedOut, signInByCode, type StoredFile } from './cloud-helpers';

// Lot 2.0.0-beta.13 (campagne TF-B13, D-90)

const extraWidth = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const [where, width, height] of [
  ['phone', 360, 740],
  ['computer', 1280, 800],
] as const) {
  test(`E2E-B13-02 « Mon compte » is a page: profile, saves, help; back leaves it (${where}, EV-120)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await signedOut(page);
    await answerSupabase(page, {
      albums: [] as unknown[],
      photos: [] as Record<string, unknown>[],
      files: new Map<string, StoredFile>(),
    });
    await page.goto('./');
    await signInByCode(page);
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
    await page.getByTestId('account-button').click();
    await expect(page).toHaveURL(/#\/account$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mon compte');
    for (const name of ['Mon profil', 'Sauvegardes', 'Aide'])
      await expect(page.getByRole('region', { name })).toBeVisible();
    const violations = (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? ''),
    );
    expect(violations).toEqual([]);
    if (process.env.SHOTS)
      await page.screenshot({ path: `${process.env.SHOTS}/b13-${where}.png`, fullPage: true });

    for (const language of ['Anglais', 'French']) {
      await page.getByRole('radio', { name: language, exact: true }).click();
      for (const size of ['100%', '150%']) {
        await page.evaluate((s) => (document.documentElement.style.fontSize = s), size);
        expect(await extraWidth(page), `${language} ${size}`).toBeLessThanOrEqual(0);
      }
      await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    }

    await page.goBack();
    await expect(page).toHaveURL(/#\/albums$/);
    // Straight from its address too
    await page.goto('./#/account');
    await page.reload();
    await expect(page.getByTestId('account-view')).toBeVisible();
  });
}
