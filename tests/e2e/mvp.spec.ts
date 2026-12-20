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
    const dialog = page.getByRole('dialog', { name: 'Vos albums, sur tous vos appareils' });
    await expect(dialog).toContainText('Vos photos restent sur vos appareils');
    await expect(dialog.getByRole('button', { name: 'Continuer avec Google' })).toBeVisible();
    // Back closes the window (A-RM-01)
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
    await expect(dialog.getByRole('status')).toHaveText('Merci ! Votre avis est bien arrivé.');
    expect(sent).toMatchObject({
      mode: 'free',
      first_name: 'Stéphanie',
      message: 'Très simple à utiliser',
      user_id: null,
    });
  });

  test('E2E-MVP-03 a test mission needs a mark; a failed sending says so (TF-MVP-04)', async ({
    page,
  }) => {
    await page.route('https://jeshsumywzasvfqavuxd.supabase.co/rest/v1/feedback*', (route) =>
      route.fulfill({ status: 500, body: '{}' }),
    );
    await page.goto('./');
    await page.getByTestId('account-button').click();
    await page.getByTestId('feedback-open').click();
    const dialog = page.getByRole('dialog', { name: 'Votre avis compte' });
    await dialog.getByRole('radio', { name: /Une mission de test/ }).check();
    await dialog.getByLabel('Votre message').fill('Mission 1 réussie');
    await expect(dialog.getByRole('button', { name: 'Envoyer' })).toBeDisabled();
    await dialog.getByRole('radio', { name: '4 étoiles' }).check();
    await dialog.getByRole('button', { name: 'Envoyer' }).click();
    await expect(dialog.getByRole('alert')).toContainText("L'envoi n'a pas abouti");
  });
});
