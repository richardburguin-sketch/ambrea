import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '../ui/Dialog';
import { useAccount } from './account';

type Step = 'choose' | 'code';

/**
 * Sign-in by e-mail code (D-58), not published yet (D-61): Supabase's own e-mails carry a link
 * only and cannot be changed without an e-mail service of Ambrea's (with the domain, EV-74).
 * Built and tested (E2E build: `VITE_EMAIL_CODE=1`), shown once that service is in place.
 */
export const EMAIL_CODE = import.meta.env.VITE_EMAIL_CODE === '1';
type Failure = 'rate' | 'invalidCode' | 'failed' | 'google' | null;

/** A plausible address: something@something.something, no space */
export function plausibleEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** What went wrong, in words the person can act on (D-58, D-59) */
export function failureOf(error: unknown, step: Step): Exclude<Failure, null | 'google'> {
  const { status, code } = (error ?? {}) as { status?: number; code?: string };
  if (status === 429 || code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit')
    return 'rate';
  if (
    step === 'code' &&
    (code === 'otp_expired' || code === 'otp_disabled' || status === 400 || status === 403)
  )
    return 'invalidCode';
  return 'failed';
}

/**
 * « Se connecter » (EV-75, D-55, D-58): one window for every way in. Google, or a 6-digit code
 * sent by e-mail and typed here; the code works whatever device or browser reads the e-mail.
 */
export function SignInDialog({
  onClose,
  emailCode = EMAIL_CODE,
}: {
  onClose(): void;
  emailCode?: boolean;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [step, setStep] = useState<Step>('choose');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure>(null);
  // Back from the code step: the focus goes to the address, not to the page
  const [back, setBack] = useState(false);
  const digits = code.replace(/\D/g, '');

  const google = async () => {
    if (busy) return;
    setFailure(null);
    setBusy(true);
    try {
      await useAccount.getState().signIn();
    } catch (error) {
      console.error('Ambrea: sign in', error);
      setFailure('google');
      setBusy(false);
    }
  };

  const sendCode = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (busy || !plausibleEmail(email)) return;
    setFailure(null);
    setBusy(true);
    try {
      await useAccount.getState().sendEmailCode(email);
      setCode('');
      setStep('code');
    } catch (error) {
      console.error('Ambrea: e-mail code', error);
      setFailure(failureOf(error, 'choose'));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (busy || digits.length !== 6) return;
    setFailure(null);
    setBusy(true);
    try {
      await useAccount.getState().verifyEmailCode(email, digits);
      onClose();
    } catch (error) {
      console.error('Ambrea: e-mail code check', error);
      setFailure(failureOf(error, 'code'));
      setBusy(false);
    }
  };

  const alert = failure && (
    <p className="export__warn" role="alert" data-testid="signin-error">
      {t(failure === 'google' ? 'account.signInFailed' : `signIn.errors.${failure}`)}
    </p>
  );

  return (
    <Dialog
      title={t('signIn.title')}
      onClose={onClose}
      testId="signin-dialog"
      actions={
        <button type="button" className="button button--secondary" onClick={onClose}>
          {t('signIn.close')}
        </button>
      }
    >
      {step === 'choose' ? (
        <div className="signin">
          <p>{t('signIn.lead')}</p>
          <button
            type="button"
            className="button button--large signin__google"
            aria-disabled={busy || undefined}
            onClick={() => void google()}
            data-testid="signin-google"
          >
            {/* Google's own file, never recoloured or resized out of shape (EV-126) */}
            <img
              src={`${import.meta.env.BASE_URL}google-g.png`}
              alt=""
              width={22}
              height={22}
              draggable={false}
            />
            {t('account.signIn')}
          </button>
          {emailCode && (
            <>
              <p className="signin__or" aria-hidden="true">
                {t('signIn.or')}
              </p>
              <form className="signin__form" onSubmit={(event) => void sendCode(event)}>
                <label className="field">
                  <span className="field__label">{t('signIn.emailLabel')}</span>
                  <input
                    id={`${id}-email`}
                    className="field__input"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={254}
                    autoFocus={back}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
                <button
                  type="submit"
                  className="button button--secondary"
                  disabled={busy || !plausibleEmail(email)}
                >
                  {t(busy ? 'signIn.sending' : 'signIn.sendCode')}
                </button>
              </form>
            </>
          )}
          {alert}
        </div>
      ) : (
        <form className="signin signin__form" onSubmit={(event) => void verify(event)}>
          <p role="status">{t('signIn.codeLead', { email: email.trim() })}</p>
          <label className="field">
            <span className="field__label">{t('signIn.codeLabel')}</span>
            <input
              className="field__input signin__code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]*"
              maxLength={7}
              // The code arrives in another app: the field waits, focused, for it
              autoFocus
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </label>
          <p className="field__help">{t('signIn.spam')}</p>
          <button type="submit" className="button" disabled={busy || digits.length !== 6}>
            {t(busy ? 'signIn.verifying' : 'signIn.verify')}
          </button>
          {alert}
          <div className="signin__again">
            <button
              type="button"
              className="link-button"
              onClick={() => void sendCode()}
              disabled={busy}
            >
              {t('signIn.resend')}
            </button>
            <button
              type="button"
              className="link-button"
              onClick={() => {
                setFailure(null);
                setBack(true);
                setStep('choose');
              }}
            >
              {t('signIn.otherEmail')}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
