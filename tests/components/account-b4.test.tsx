import { pages } from '../service';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SupabaseClient } from '@supabase/supabase-js';
import i18n from '../../src/i18n';
import { resetAccountForTests, useAccount } from '../../src/cloud/account';
import { setCloudForTests } from '../../src/cloud/client';
import { CloudStatus, shownState } from '../../src/cloud/CloudStatus';
import { failureOf, plausibleEmail, SignInDialog } from '../../src/cloud/SignInDialog';
import { resetAlbumsForTests, useAlbums } from '../../src/albums/store';

// Lot 2.0.0-beta.4 « compte » (campagne TF-B4, D-58, D-60)

afterEach(() => {
  setCloudForTests(null);
  resetAccountForTests();
  resetAlbumsForTests();
  localStorage.clear();
});
beforeEach(async () => {
  await i18n.changeLanguage('fr');
});

describe('Nuage de sauvegarde (EV-78, D-60)', () => {
  it('UT-B4-01 the cloud shows the save as it goes: offline, then saved, with an explanation', async () => {
    const user = userEvent.setup();
    // Just signed in, nothing sent yet: « saving », never « saved » too early (review of PR #48)
    expect(shownState('idle', null)).toBe('saving');
    expect(shownState('idle', 1)).toBe('saved');
    // UT-B5-04 (D-62, D-63): photos still to send read as saving; a full storage, as « to try again »
    expect(shownState('saved', 1, { left: 3, storage: 'ok' })).toBe('saving');
    expect(shownState('saved', 1, { left: 0, storage: 'full' })).toBe('error');
    expect(shownState('offline', 1, { left: 3, storage: 'ok' })).toBe('offline');
    const { container } = render(<CloudStatus />);
    // Signed out: no cloud
    expect(container).toBeEmptyDOMElement();

    act(() => useAccount.setState({ status: 'signedIn', sync: 'offline' }));
    const cloud = screen.getByTestId('cloud-status');
    expect(cloud).toHaveAccessibleName('Hors ligne');
    act(() => useAccount.setState({ sync: 'saving' }));
    expect(cloud).toHaveAccessibleName('Sauvegarde en cours');
    act(() =>
      useAccount.setState({
        sync: 'saved',
        lastSync: new Date(2026, 11, 21, 9, 5).getTime(),
        // A-B-01: « saved » once the photos of the albums are counted, none missing
        missing: { total: 0, access: [], unplugged: [], other: 0 },
      }),
    );
    expect(cloud).toHaveAccessibleName('Albums sauvegardés');

    await user.click(cloud);
    expect(screen.getByRole('dialog', { name: 'Sauvegarde de vos albums' })).toHaveTextContent(
      'Vos albums sont sauvegardés en ligne (dernière fois à 09:05).',
    );
  });
});

describe('Connexion par code (EV-75, D-58)', () => {
  it('UT-B4-02 an address, then the 6-digit code: signed in, and the albums start saving online', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    let pushed = 0;
    const user1 = { id: 'u1', email: 'marie@example.com', user_metadata: {} };
    const fake = {
      auth: {
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        getSession: async () => ({ data: { session: null } }),
        signInWithOtp: async ({ email }: { email: string }) => {
          calls.push(`otp:${email}`);
          return { error: null };
        },
        verifyOtp: async ({ token }: { token: string }) => {
          calls.push(`verify:${token}`);
          return token === '123456'
            ? { data: { session: { user: user1 } }, error: null }
            : { data: { session: null }, error: { status: 403, code: 'otp_expired' } };
        },
      },
      from: () => ({
        select: () => pages([]),
        upsert: async (rows: unknown[]) => {
          pushed += rows.length;
          return { error: null };
        },
      }),
    } as unknown as SupabaseClient;
    setCloudForTests(fake);
    await useAlbums.getState().create('Vacances');
    const onClose = vi.fn();
    render(<SignInDialog onClose={onClose} emailCode />);

    const send = screen.getByRole('button', { name: 'Recevoir un code par e-mail' });
    await user.type(screen.getByLabelText('Votre adresse e-mail'), 'marie@exemple');
    expect(send).toBeDisabled();
    await user.type(screen.getByLabelText('Votre adresse e-mail'), '.com ');
    await user.click(send);
    expect(calls).toEqual(['otp:marie@exemple.com']);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Saisissez le code à 6 chiffres envoyé à marie@exemple.com.',
    );

    const code = screen.getByLabelText('Code reçu par e-mail');
    await user.type(code, '654321');
    await user.click(screen.getByRole('button', { name: 'Valider' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Ce code n'est pas le bon");
    expect(useAccount.getState().status).toBe('off');

    await user.clear(code);
    await user.type(code, '123 456');
    await user.click(screen.getByRole('button', { name: 'Valider' }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(useAccount.getState()).toMatchObject({ status: 'signedIn', email: 'marie@example.com' });
    await vi.waitFor(() => expect(pushed).toBe(1));
  });

  it('UT-B4-04 (D-61) until Ambrea has its own e-mail service, the window offers Google only', () => {
    render(<SignInDialog onClose={() => {}} emailCode={false} />);
    expect(screen.getByRole('button', { name: 'Continuer avec Google' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Votre adresse e-mail')).not.toBeInTheDocument();
  });

  it('UT-B4-03 addresses and errors in words one can act on (D-59)', () => {
    expect(plausibleEmail(' marie@example.com ')).toBe(true);
    expect(plausibleEmail('marie@example')).toBe(false);
    expect(plausibleEmail('marie example.com')).toBe(false);
    expect(failureOf({ status: 429, code: 'over_email_send_rate_limit' }, 'choose')).toBe('rate');
    expect(failureOf({ status: 403, code: 'otp_expired' }, 'code')).toBe('invalidCode');
    expect(failureOf(new TypeError('Failed to fetch'), 'code')).toBe('failed');
    expect(failureOf({ status: 400 }, 'choose')).toBe('failed');
  });
});
