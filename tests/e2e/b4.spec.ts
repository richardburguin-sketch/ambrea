import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { albumWithPhotos, layoutInDb } from './editor-helpers';
import { choosePhotos, fixturePhotos } from './helpers';

// Lot 2.0.0-beta.4 « compte » (campagne TF-B4, docs/tests/campagne-TF-B4.md).
// Supabase is answered here: the real e-mail and Google pages go to Richard's recette.

const SUPABASE = 'https://jeshsumywzasvfqavuxd.supabase.co';
const USER = {
  id: '00000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'marie@example.com',
  user_metadata: {},
  app_metadata: { provider: 'email' },
  created_at: '2026-12-21T08:00:00Z',
};

/** A token the client can read (never checked here: Supabase is answered by the test) */
function fakeJwt(): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: USER.id, exp, role: 'authenticated' })}.sig`;
}

/** The online service, answered: codes, albums and feedback */
async function answerSupabase(page: Page, options: { otpStatus?: number } = {}) {
  const sent = { otp: [] as string[], verify: [] as string[], feedback: [] as unknown[] };
  await page.route(`${SUPABASE}/auth/v1/otp*`, async (route) => {
    sent.otp.push((route.request().postDataJSON() as { email: string }).email);
    if (options.otpStatus)
      await route.fulfill({
        status: options.otpStatus,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'over_email_send_rate_limit', msg: 'rate limit' }),
      });
    else await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await page.route(`${SUPABASE}/auth/v1/verify*`, async (route) => {
    const { token } = route.request().postDataJSON() as { token: string };
    sent.verify.push(token);
    if (token !== '123456')
      return route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'otp_expired', msg: 'Token has expired or is invalid' }),
      });
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        access_token: fakeJwt(),
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: 'refresh',
        user: USER,
      }),
    });
  });
  await page.route(`${SUPABASE}/rest/v1/albums*`, (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
      : route.fulfill({ status: 201, body: '' }),
  );
  await page.route(`${SUPABASE}/rest/v1/feedback*`, async (route) => {
    sent.feedback.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, body: '' });
  });
  return sent;
}

/** Signed out (the E2E build otherwise opens as if signed in, src/app/access.ts) */
async function signedOut(page: Page) {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('b4.started')) {
      localStorage.setItem('ambrea.e2e.signedOut', '1');
      sessionStorage.setItem('b4.started', '1');
    }
  });
}

/** From the welcome page: « Se connecter », the address, then the code */
async function signInByCode(page: Page) {
  await page.getByTestId('welcome-signin-top').click();
  const dialog = page.getByRole('dialog', { name: 'Se connecter' });
  await dialog.getByLabel('Votre adresse e-mail').fill('marie@example.com');
  await dialog.getByRole('button', { name: 'Recevoir un code par e-mail' }).click();
  await dialog.getByLabel('Code reçu par e-mail').fill('123456');
  await dialog.getByRole('button', { name: 'Valider' }).click();
  await expect(dialog).toHaveCount(0);
}

test.describe('Lot « compte » (2.0.0-beta.4)', () => {
  test('E2E-B4-01 « Se connecter » opens one window: Google or a code by e-mail; Back closes it (TF-B4-01, 02)', async ({
    page,
  }) => {
    await signedOut(page);
    let authorize = '';
    await page.route(`${SUPABASE}/auth/v1/authorize**`, async (route) => {
      authorize = route.request().url();
      await route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Google</p>' });
    });
    await page.goto('./');
    await expect(page.getByTestId('welcome-signin-top')).toHaveText('Se connecter');
    await page.getByTestId('welcome-signin-bottom').click();
    const dialog = page.getByRole('dialog', { name: 'Se connecter' });
    await expect(dialog.getByRole('button', { name: 'Continuer avec Google' })).toBeVisible();
    await expect(
      dialog.getByRole('button', { name: 'Recevoir un code par e-mail' }),
    ).toBeDisabled();
    await page.goBack();
    await expect(dialog).toHaveCount(0);

    await page.getByTestId('welcome-signin-top').click();
    await dialog.getByRole('button', { name: 'Continuer avec Google' }).click();
    await expect(page.getByText('Google', { exact: true })).toBeVisible();
    const url = new URL(authorize);
    expect(url.searchParams.get('provider')).toBe('google');
    expect(url.searchParams.get('redirect_to')).toBe('http://localhost:4173/ambrea/');
  });

  test('E2E-B4-02 a code by e-mail: a wrong code says so, the right one opens Ambrea (TF-B4-03, 04)', async ({
    page,
  }) => {
    await signedOut(page);
    const sent = await answerSupabase(page);
    await page.goto('./');
    await page.getByTestId('welcome-signin-top').click();
    const dialog = page.getByRole('dialog', { name: 'Se connecter' });
    await dialog.getByLabel('Votre adresse e-mail').fill(' Marie@Example.com ');
    await dialog.getByRole('button', { name: 'Recevoir un code par e-mail' }).click();
    await expect(dialog.getByRole('status')).toHaveText(
      'Saisissez le code à 6 chiffres envoyé à Marie@Example.com.',
    );
    expect(sent.otp).toEqual(['Marie@Example.com']);

    const code = dialog.getByLabel('Code reçu par e-mail');
    await expect(code).toBeFocused();
    await code.fill('654321');
    await dialog.getByRole('button', { name: 'Valider' }).click();
    await expect(dialog.getByRole('alert')).toContainText("Ce code n'est pas le bon");
    await code.fill('123 456');
    await dialog.getByRole('button', { name: 'Valider' }).click();
    await expect(dialog).toHaveCount(0);
    expect(sent.verify).toEqual(['654321', '123456']);
    // Signed in; with no photo yet, the start screen offers to choose some (EV-76)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Votre premier album vous attend.',
    );
    await expect(page.getByRole('button', { name: 'Choisir des photos' }).first()).toBeVisible();
    await expect(page.getByTestId('account-button')).toHaveAccessibleName(
      'Mon compte (marie@example.com)',
    );
  });

  test('E2E-B4-03 a badly written address keeps the button off; too many requests say what to do (TF-B4-05)', async ({
    page,
  }) => {
    await signedOut(page);
    await answerSupabase(page, { otpStatus: 429 });
    await page.goto('./');
    await page.getByTestId('welcome-signin-top').click();
    const dialog = page.getByRole('dialog', { name: 'Se connecter' });
    const send = dialog.getByRole('button', { name: 'Recevoir un code par e-mail' });
    await dialog.getByLabel('Votre adresse e-mail').fill('marie@example');
    await expect(send).toBeDisabled();
    await dialog.getByLabel('Votre adresse e-mail').fill('marie@example.com');
    await send.click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Trop de demandes pour le moment. Réessayez dans quelques minutes, ou continuez avec Google.',
    );
  });

  test('E2E-B4-04 once photos are in, Ambrea opens on the library, with no « Accueil » (TF-B4-06)', async ({
    page,
  }) => {
    await page.goto('./');
    await choosePhotos(page, fixturePhotos(2));
    const nav = page.getByRole('navigation', { name: 'Navigation principale' });
    await expect(nav.getByRole('button', { name: 'Accueil' })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Ma bibliothèque' })).toBeVisible();
    await page.goto('./#/home');
    await expect(page.getByRole('heading', { level: 1, name: 'Ma bibliothèque' })).toBeVisible();
  });

  test('E2E-B4-05 signed in, a cloud left of the account button tells how the save stands (TF-B4-07)', async ({
    page,
  }) => {
    await signedOut(page);
    await answerSupabase(page);
    await page.goto('./');
    await signInByCode(page);
    const cloud = page.getByTestId('cloud-status');
    await expect(cloud).toHaveAttribute('data-state', 'saved');
    await expect(cloud).toHaveAccessibleName('Albums sauvegardés');
    // Left of the account button
    const cloudBox = (await cloud.boundingBox())!;
    const accountBox = (await page.getByTestId('account-button').boundingBox())!;
    expect(cloudBox.x + cloudBox.width).toBeLessThanOrEqual(accountBox.x);
    await cloud.click();
    const dialog = page.getByRole('dialog', { name: 'Sauvegarde de vos albums' });
    await expect(dialog).toContainText('Vos albums sont sauvegardés en ligne');
    await page.goBack();
    await expect(dialog).toHaveCount(0);
  });

  test('E2E-B4-06 « Mon compte » keeps the copy of the albums, and no « Mettre à jour maintenant » (TF-B4-09)', async ({
    page,
  }) => {
    await page.goto('./');
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
    await expect(page.getByRole('button', { name: /sauvegarde|copie/i })).toHaveCount(0);
    await page.getByTestId('account-button').click();
    const dialog = page.getByTestId('account-dialog');
    await expect(dialog.getByRole('button', { name: 'Mettre à jour maintenant' })).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Remettre une copie' })).toBeVisible();
    const downloading = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Télécharger une copie de mes albums' }).click();
    const copy = JSON.parse(await readFile((await (await downloading).path())!, 'utf8')) as {
      app: string;
    };
    expect(copy.app).toBe('ambrea');
  });

  test('E2E-B4-07 ✓ confirms a caption while it is written; « Entrée » too (TF-B4-10)', async ({
    page,
  }) => {
    await page.goto('./');
    await choosePhotos(page, fixturePhotos(4));
    await albumWithPhotos(page, 'Plage', 4);
    await page.getByRole('button', { name: 'Mettre en page' }).click();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
    await page.getByRole('button', { name: 'Double page suivante' }).click();
    await page.getByRole('button', { name: 'Changer de modèle (page 2)' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Une photo et sa légende/ })
      .click();
    await page.getByRole('button', { name: 'Ajouter une légende à la page 2' }).click();
    const caption = page.getByRole('textbox', { name: 'Légende' }).first();
    await caption.fill('Le sable');
    // For touch only (hidden from the keyboard and the screen reader, which use « Entrée »)
    const done = page.getByTestId('caption-done');
    await expect(done).toHaveAttribute('aria-label', 'Valider la légende');
    await expect(done).toBeVisible();
    await done.click();
    await expect(caption).not.toBeFocused();
    await expect(done).toHaveCount(0);
    await expect(caption).toHaveValue('Le sable');
    await expect
      .poll(async () => (await layoutInDb(page, 'Plage'))?.pages[1]?.texts)
      .toContain('Le sable');

    await caption.click();
    await caption.press('End');
    await caption.pressSequentially(' chaud');
    await caption.press('Enter');
    await expect(caption).not.toBeFocused();
    await expect
      .poll(async () => (await layoutInDb(page, 'Plage'))?.pages[1]?.texts)
      .toContain('Le sable chaud');
    await expect(caption).toHaveValue('Le sable chaud');
  });

  test('E2E-B4-08 signed in, the feedback is one form: an optional mark and a comment, no first name (TF-B4-11)', async ({
    page,
  }) => {
    await signedOut(page);
    const sent = await answerSupabase(page);
    await page.goto('./');
    await signInByCode(page);
    await page.getByTestId('account-button').click();
    await page.getByTestId('feedback-open').click();
    const dialog = page.getByRole('dialog', { name: 'Votre avis compte' });
    await expect(dialog.getByText(/mission de test/i)).toHaveCount(0);
    await expect(dialog.getByLabel('Votre prénom (facultatif)')).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Envoyer' })).toBeDisabled();
    await dialog.getByRole('radio', { name: '5 étoiles' }).check();
    await dialog.getByLabel('Votre message').fill('La connexion par code est simple');
    await dialog.getByRole('button', { name: 'Envoyer' }).click();
    await expect(dialog.getByRole('status')).toHaveText('Merci ! Votre avis est bien arrivé.');
    expect(sent.feedback).toEqual([
      expect.objectContaining({
        mode: 'free',
        rating: 5,
        first_name: null,
        message: 'La connexion par code est simple',
        user_id: USER.id,
      }),
    ]);
  });

  test('E2E-B4-09 accessible, and nothing wider than a 360 px phone with large text (TF-B4-12)', async ({
    page,
  }) => {
    await signedOut(page);
    await answerSupabase(page);
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('./');
    await page.getByTestId('welcome-signin-top').click();
    const serious = async () =>
      (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
        ['serious', 'critical'].includes(v.impact ?? ''),
      );
    expect(await serious()).toEqual([]);
    await page.getByRole('button', { name: 'Fermer' }).click();
    await signInByCode(page);
    for (const scale of ['130%', '150%']) {
      await page.evaluate((s) => (document.documentElement.style.fontSize = s), scale);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(extra, scale).toBeLessThanOrEqual(0);
      await expect(page.getByTestId('cloud-status')).toBeInViewport();
    }
    await page.getByTestId('cloud-status').click();
    expect(await serious()).toEqual([]);
    await page.getByRole('button', { name: 'Fermer' }).click();
    await page.getByTestId('account-button').click();
    await page.getByTestId('feedback-open').click();
    expect(await serious()).toEqual([]);
  });
});
