import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAccount } from '../cloud/account';
import { SignInDialog } from '../cloud/SignInDialog';
import { PrivacyDialog } from './PrivacyDialog';
import { AmbreaSymbol } from '../ui/brand/Logo';

/** The three reasons to use Ambrea (brand values: preserve, pass on, simplicity) */
const REASONS = ['gather', 'tell', 'pass'] as const;
const FAMILY = ['phone', 'simple', 'together'] as const;

/**
 * Welcome page (D-53, 2.0.0-beta.2): the first page of Ambrea, there to say why it exists and make
 * people want to try it. Everything else needs an account (Google or e-mail code, EV-75). Nothing is sent online here.
 */
export function Welcome() {
  const { t } = useTranslation();
  const restoring = useAccount((s) => s.status === 'loading');
  // « Se connecter » opens one window for Google and the e-mail code (EV-75, D-58)
  const [signingIn, setSigningIn] = useState(false);
  const [privacy, setPrivacy] = useState(false);

  if (restoring) {
    return (
      <main className="welcome welcome--restoring">
        <AmbreaSymbol size={72} />
        <p role="status">{t('welcome.restoring')}</p>
      </main>
    );
  }

  return (
    <main className="welcome">
      <section className="welcome__hero" aria-labelledby="welcome-title">
        <AmbreaSymbol size={104} />
        <p className="welcome__tagline">{t('brand.tagline')}</p>
        <h1 id="welcome-title">{t('welcome.title')}</h1>
        <p className="welcome__lead">{t('welcome.lead')}</p>
        <div className="welcome__cta">
          <button
            type="button"
            className="button button--large welcome__google"
            onClick={() => setSigningIn(true)}
            data-testid="welcome-signin-top"
          >
            {t('welcome.signIn')}
          </button>
        </div>
      </section>

      <section className="welcome__section" aria-labelledby="welcome-why">
        <h2 id="welcome-why">{t('welcome.why.title')}</h2>
        <ul className="welcome__cards">
          {REASONS.map((reason, index) => (
            <li key={reason} className="welcome__card">
              <span className="welcome__number" aria-hidden="true">
                {index + 1}
              </span>
              <h3>{t(`welcome.why.${reason}.title`)}</h3>
              <p>{t(`welcome.why.${reason}.text`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="welcome__section" aria-labelledby="welcome-family">
        <h2 id="welcome-family">{t('welcome.family.title')}</h2>
        <ul className="welcome__family">
          {FAMILY.map((item) => (
            <li key={item}>
              <strong>{t(`welcome.family.${item}.title`)}</strong>
              <span>{t(`welcome.family.${item}.text`)}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* EV-88, D-88: what is kept, where, and for whom; read without any account or sending */}
      <footer className="welcome__end">
        <button
          type="button"
          className="link-button"
          data-testid="welcome-privacy"
          onClick={() => setPrivacy(true)}
        >
          {t('privacy.open')}
        </button>
      </footer>
      {signingIn && <SignInDialog onClose={() => setSigningIn(false)} />}
      {privacy && <PrivacyDialog onClose={() => setPrivacy(false)} />}
    </main>
  );
}
