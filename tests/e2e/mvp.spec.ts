import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// MVP (2.0): compte Google, sauvegarde en ligne, avis (campagne TF-MVP, docs/tests/campagne-TF-MVP.md).
// The Google sign-in itself cannot run here (Google pages): it goes to Richard's recette.

test.describe('MVP – compte et avis', () => {
  test('E2E-MVP-01 Ambrea sends nothing online until asked; « Mon compte » explains why sign in (TF-MVP-01, 02)', async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    await page.goto('./');
    await page.getByRole('button', { name: 'Mes albums' }).first().click();
    expect(requests.filter((url) => url.includes('supabase'))).toEqual([]);
    await page.getByTestId('account-button').click();
    // A page since EV-120 (D-90)
    const dialog = page.getByRole('region', { name: 'Vos albums, sur tous vos appareils' });
    // EV-88: the photos of the albums are kept online, the others stay on the devices (D-54)
    await expect(dialog).toContainText('Les autres photos restent sur vos appareils');
    // One « Se connecter » for Google and the e-mail code (EV-75)
    await expect(dialog.getByRole('button', { name: 'Se connecter' })).toBeVisible();
    // Back leaves the page (A-RM-01)
    await page.goBack();
    await expect(dialog).toHaveCount(0);
  });

  test('E2E-MVP-02 feedback without an account: free opinion, optional first name (TF-MVP-03, EV-53)', async ({
    page,
  }) => {
    let sent: Record<string, unknown> | null = null;
    await page.route(
      'https://jeshsumywzasvfqavuxd.supabase.co/rest/v1/feedback*',
      async (route) => {
        sent = route.request().postDataJSON() as Record<string, unknown>;
        await route.fulfill({ status: 201, body: '' });
      },
    );
    await page.goto('./');
    await page.getByTestId('account-button').click();
    await page.getByTestId('feedback-open').click();
    const dialog = page.getByRole('dialog', { name: 'Votre avis compte' });
    const send = dialog.getByRole('button', { name: 'Envoyer' });
    await expect(send).toBeDisabled();
    await dialog.getByLabel('Votre message').fill('Très simple à utiliser');
    await dialog.getByLabel('Votre prénom (facultatif)').fill('Stéphanie');
    await send.click();
    await expect(dialog.getByRole('status')).toHaveText("Merci d'avoir partagé votre avis !");
    expect(sent).toMatchObject({
      mode: 'free',
      first_name: 'Stéphanie',
      message: 'Très simple à utiliser',
      user_id: null,
    });
  });

  test('E2E-MVP-03 one form with an optional mark (EV-83); a failed sending says so (TF-MVP-04)', async ({
    page,
  }) => {
    await page.route('https://jeshsumywzasvfqavuxd.supabase.co/rest/v1/feedback*', (route) =>
      route.fulfill({ status: 500, body: '{}' }),
    );
    await page.goto('./');
    await page.getByTestId('account-button').click();
    await page.getByTestId('feedback-open').click();
    const dialog = page.getByRole('dialog', { name: 'Votre avis compte' });
    await expect(dialog.getByRole('radio', { name: /mission de test/i })).toHaveCount(0);
    await dialog.getByRole('radio', { name: '4 étoiles' }).check();
    await expect(dialog.getByRole('button', { name: 'Envoyer' })).toBeDisabled();
    await dialog.getByLabel('Votre message').fill('Mission 1 réussie');
    await dialog.getByRole('button', { name: 'Envoyer' }).click();
    await expect(dialog.getByRole('alert')).toContainText("L'envoi n'a pas abouti");
  });

  test('E2E-MVP-04 (A-v200b1-01): at 360 px with large text, the account button does not push the page wider', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('./');
    for (const scale of ['130%', '150%']) {
      await page.evaluate((s) => (document.documentElement.style.fontSize = s), scale);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(extra, scale).toBeLessThanOrEqual(0);
    }
    const button = page.getByTestId('account-button');
    await expect(button).toBeVisible();
    await expect(button).toHaveAccessibleName(/connecter/i);
  });

  test.describe('Accueil et accès (D-53, campagne TF-ACC)', () => {
    test.beforeEach(async ({ page }) => {
      // Signed out: the E2E build opens as if signed in, unless this is set (src/app/access.ts)
      await page.addInitScript(() => localStorage.setItem('ambrea.e2e.signedOut', '1'));
    });

    test('E2E-ACC-01 signed out, only the welcome page shows, and nothing is sent online (TF-ACC-01, 02)', async ({
      page,
    }) => {
      const requests: string[] = [];
      page.on('request', (request) => requests.push(request.url()));
      await page.goto('./');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        "Donnez à vos plus belles photos la place qu'elles méritent.",
      );
      await expect(page.getByText('Every moment, forever.')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Se connecter' })).toHaveCount(1);
      // No way to the library, the albums or the feedback without an account
      await expect(page.getByRole('navigation')).toHaveCount(0);
      await expect(page.getByTestId('account-button')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Choisir des photos' })).toHaveCount(0);
      // An old address of an album leads to the welcome page too
      await page.goto('./#/albums');
      await expect(page.getByRole('heading', { level: 1 })).toContainText(
        'Donnez à vos plus belles photos',
      );
      expect(requests.filter((url) => !url.startsWith('http://localhost'))).toEqual([]);
    });

    test('E2E-ACC-02 the welcome page is accessible, in French and in English (TF-ACC-03)', async ({
      page,
    }) => {
      await page.goto('./');
      for (const lang of ['fr', 'en']) {
        const results = await new AxeBuilder({ page }).analyze();
        const blocking = results.violations.filter((v) =>
          ['serious', 'critical'].includes(v.impact ?? ''),
        );
        expect(
          blocking.map((v) => `${v.id}: ${v.help}`),
          lang,
        ).toEqual([]);
        if (lang === 'fr') await page.getByRole('radio', { name: 'Anglais' }).click();
      }
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Give your best photos the place they deserve.',
      );
      await expect(page.getByRole('button', { name: 'Sign in' }).first()).toBeVisible();
    });

    test('E2E-ACC-03 on a 360 px phone with large text, the welcome page fits the screen (TF-ACC-04)', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 780 });
      await page.goto('./');
      // The button is on the first screen of the phone
      await expect(page.getByTestId('welcome-signin-top')).toBeInViewport();
      for (const scale of ['100%', '150%']) {
        await page.evaluate((s) => (document.documentElement.style.fontSize = s), scale);
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(extra, scale).toBeLessThanOrEqual(0);
      }
    });

    test('E2E-ACC-04 « Se connecter », then « Continuer avec Google », leads to the Google sign-in, then back to Ambrea (TF-ACC-05)', async ({
      page,
    }) => {
      let authorize = '';
      await page.route(
        'https://jeshsumywzasvfqavuxd.supabase.co/auth/v1/authorize**',
        async (route) => {
          authorize = route.request().url();
          await route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Google</p>' });
        },
      );
      await page.goto('./');
      await page.getByTestId('welcome-signin-top').click();
      // EV-75: « Se connecter » opens one window, Google is one of its ways in
      await page.getByTestId('signin-google').click();
      await expect(page.getByText('Google', { exact: true })).toBeVisible();
      const url = new URL(authorize);
      expect(url.searchParams.get('provider')).toBe('google');
      expect(url.searchParams.get('redirect_to')).toBe('http://localhost:4173/ambrea/');
    });
  });
});
