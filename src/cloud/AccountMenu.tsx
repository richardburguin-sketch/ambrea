import { useTranslation } from 'react-i18next';
import { useNav } from '../app/nav';
import { useAccount } from './account';

/** The account button of the app bar: opens the page « Mon compte » (EV-120, D-90) */
export function AccountMenu() {
  const { t } = useTranslation();
  const signedIn = useAccount((s) => s.status === 'signedIn');
  const name = useAccount((s) => s.name);
  const email = useAccount((s) => s.email);
  const here = useNav((s) => s.view?.name === 'account');
  const initial = (name ?? email ?? '?').trim().charAt(0).toUpperCase();

  return (
    <button
      type="button"
      className={signedIn ? 'account__button account__button--in' : 'account__button'}
      aria-current={here ? 'page' : undefined}
      aria-label={signedIn ? t('account.openSignedIn', { name: name ?? email }) : t('account.open')}
      data-testid="account-button"
      onClick={() => useNav.getState().go({ name: 'account' })}
    >
      {signedIn ? (
        <span aria-hidden="true">{initial}</span>
      ) : (
        <>
          {/* On a phone with large text, only the person shape stays (S20 check, A-v200b1-01) */}
          <svg className="account__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
            <path
              d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <span className="account__label">{t('account.short')}</span>
        </>
      )}
    </button>
  );
}
