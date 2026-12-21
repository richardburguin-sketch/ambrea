import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { currentLanguage } from '../i18n';
import { Dialog } from '../ui/Dialog';
import { useAccount } from './account';
import { BackupControls } from '../albums/BackupControls';
import { DeletedAlbumsDialog } from './DeletedAlbumsDialog';
import { FeedbackDialog } from './FeedbackDialog';
import { STORAGE_LIMIT, STORAGE_WARNING } from './photos';
import { SignInDialog } from './SignInDialog';
import { PrivacyDialog } from '../app/PrivacyDialog';

/**
 * « Mon compte » in the app bar (MVP, EV-54): sign in with Google to keep the albums online, see
 * where the online save stands, give feedback (EV-53). Ambrea keeps working without an account.
 */
export function AccountMenu() {
  const { t } = useTranslation();
  const status = useAccount((s) => s.status);
  const name = useAccount((s) => s.name);
  const email = useAccount((s) => s.email);
  const sync = useAccount((s) => s.sync);
  const lastSync = useAccount((s) => s.lastSync);
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const usedBytes = useAccount((s) => s.usedBytes);
  const storage = useAccount((s) => s.storage);
  const share = usedBytes === null ? 0 : usedBytes / STORAGE_LIMIT;
  const megabytes = (bytes: number) =>
    new Intl.NumberFormat(currentLanguage(), { maximumFractionDigits: 0 }).format(
      bytes / 1024 ** 2,
    );
  const signedIn = status === 'signedIn';
  const initial = (name ?? email ?? '?').trim().charAt(0).toUpperCase();
  const time = lastSync
    ? new Intl.DateTimeFormat(currentLanguage(), { timeStyle: 'short' }).format(lastSync)
    : '';

  return (
    <>
      <button
        type="button"
        className={signedIn ? 'account__button account__button--in' : 'account__button'}
        aria-haspopup="dialog"
        aria-label={
          signedIn ? t('account.openSignedIn', { name: name ?? email }) : t('account.open')
        }
        data-testid="account-button"
        onClick={() => setOpen(true)}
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
      {open && (
        <Dialog
          title={t(signedIn ? 'account.titleSignedIn' : 'account.title')}
          onClose={() => setOpen(false)}
          testId="account-dialog"
          actions={
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setOpen(false)}
            >
              {t('account.close')}
            </button>
          }
        >
          {signedIn ? (
            <>
              <p>
                <strong>{name ?? email}</strong>
                {name && email && <span className="field__help"> {email}</span>}
              </p>
              <p role="status" data-testid="sync-status">
                {t(`account.sync.${sync}`, { time })}
              </p>
              <p className="field__help">{t('account.photosStay')}</p>
              {/* D-62: the room taken by the photos of the albums, and a warning from 80 % */}
              {usedBytes !== null && (
                <div className="account__storage" data-testid="storage-gauge">
                  <p>
                    {t('account.storage.used', {
                      used: megabytes(usedBytes),
                      total: megabytes(STORAGE_LIMIT),
                    })}
                  </p>
                  <meter
                    className="account__meter"
                    min={0}
                    max={1}
                    low={STORAGE_WARNING}
                    high={0.95}
                    optimum={0}
                    value={Math.min(1, share)}
                    aria-label={t('account.storage.label')}
                  />
                  {(share >= STORAGE_WARNING || storage === 'full') && (
                    <p className="export__warn" role="alert">
                      {t(storage === 'full' ? 'account.storage.full' : 'account.storage.almost')}
                    </p>
                  )}
                </div>
              )}
              <p className="field__help">{t('account.promise')}</p>
              <div className="account__actions">
                {/* EV-72, D-70: bring back an album deleted but kept online */}
                <button
                  type="button"
                  className="button button--secondary"
                  data-testid="deleted-open"
                  onClick={() => {
                    setOpen(false);
                    setDeleted(true);
                  }}
                >
                  {t('deleted.open')}
                </button>
                <button
                  type="button"
                  className="button button--quiet"
                  onClick={() => void useAccount.getState().signOut()}
                >
                  {t('account.signOut')}
                </button>
              </div>
            </>
          ) : (
            <>
              <p>{t('account.why')}</p>
              <p className="field__help">{t('account.photosStay')}</p>
              <p className="field__help">{t('account.promise')}</p>
              <button
                type="button"
                className="button"
                disabled={status === 'loading'}
                onClick={() => {
                  setOpen(false);
                  setSigningIn(true);
                }}
              >
                {t('signIn.title')}
              </button>
            </>
          )}
          <hr className="account__rule" />
          {/* EV-79: the manual copy, kept as the promise that albums never disappear (EV-57) */}
          <BackupControls />
          <hr className="account__rule" />
          <button
            type="button"
            className="button button--quiet"
            data-testid="privacy-open"
            onClick={() => {
              setOpen(false);
              setPrivacy(true);
            }}
          >
            {t('privacy.open')}
          </button>
          <button
            type="button"
            className="button button--quiet"
            data-testid="feedback-open"
            onClick={() => {
              setOpen(false);
              setFeedback(true);
            }}
          >
            {t('feedback.open')}
          </button>
        </Dialog>
      )}
      {feedback && <FeedbackDialog onClose={() => setFeedback(false)} />}
      {signingIn && <SignInDialog onClose={() => setSigningIn(false)} />}
      {privacy && <PrivacyDialog onClose={() => setPrivacy(false)} />}
      {deleted && <DeletedAlbumsDialog onClose={() => setDeleted(false)} />}
    </>
  );
}
