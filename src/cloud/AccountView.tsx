import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackupControls } from '../albums/BackupControls';
import { useNav } from '../app/nav';
import { PrivacyDialog } from '../app/PrivacyDialog';
import { currentLanguage } from '../i18n';
import { useAccount } from './account';
import { DeletedAlbumsDialog } from './DeletedAlbumsDialog';
import { FeedbackDialog } from './FeedbackDialog';
import { STORAGE_LIMIT, STORAGE_WARNING } from './photos';
import { SignInDialog } from './SignInDialog';

type Window = 'signIn' | 'deleted' | 'feedback' | 'privacy';

/**
 * « Mon compte », a page of its own (EV-120, D-90): who is signed in, the saves (online, copy on
 * this device, deleted albums), and help (feedback EV-53, privacy EV-88).
 */
export function AccountView() {
  const { t } = useTranslation();
  const signedIn = useAccount((s) => s.status === 'signedIn');
  const loading = useAccount((s) => s.status === 'loading');
  const name = useAccount((s) => s.name);
  const email = useAccount((s) => s.email);
  const sync = useAccount((s) => s.sync);
  const lastSync = useAccount((s) => s.lastSync);
  const usedBytes = useAccount((s) => s.usedBytes);
  const storage = useAccount((s) => s.storage);
  // The screen the person comes from: it goes with their feedback
  const cameFrom = useNav((s) => s.cameFrom);
  const [open, setOpen] = useState<Window | null>(null);
  const close = () => setOpen(null);
  const signOut = async () => {
    await useAccount.getState().signOut();
    // The next person to sign in lands on the photos, not on this page
    useNav.getState().go({ name: 'library' });
  };
  const share = usedBytes === null ? 0 : usedBytes / STORAGE_LIMIT;
  const megabytes = (bytes: number) =>
    new Intl.NumberFormat(currentLanguage(), { maximumFractionDigits: 0 }).format(
      bytes / 1024 ** 2,
    );
  const time = lastSync
    ? new Intl.DateTimeFormat(currentLanguage(), { timeStyle: 'short' }).format(lastSync)
    : '';

  return (
    <main className="account" data-testid="account-view">
      <h1>{t('account.titleSignedIn')}</h1>

      <section className="account__card" aria-labelledby="account-profile">
        <h2 id="account-profile">{t(signedIn ? 'account.profile' : 'account.title')}</h2>
        {signedIn ? (
          <div className="account__who">
            <p>
              <strong>{name ?? email}</strong>
              {name && email && <span className="account__help">{email}</span>}
            </p>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => void signOut()}
            >
              {t('account.signOut')}
            </button>
          </div>
        ) : (
          <>
            <p>{t('account.why')}</p>
            <p className="account__help">{t('account.photosStay')}</p>
            <p className="account__help">{t('account.promise')}</p>
            <button
              type="button"
              className="button account__start"
              disabled={loading}
              onClick={() => setOpen('signIn')}
            >
              {t('signIn.title')}
            </button>
          </>
        )}
      </section>

      <section className="account__card" aria-labelledby="account-saves">
        <h2 id="account-saves">{t('account.saves')}</h2>
        {signedIn && (
          <p role="status" data-testid="sync-status">
            {t(`account.sync.${sync}`, { time })}
          </p>
        )}
        {/* D-62: the room taken by the photos of the albums, and a warning from 80 % */}
        {signedIn && usedBytes !== null && (
          <div className="account__storage" data-testid="storage-gauge">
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
            <p className="account__help">
              {t('account.storage.used', {
                used: megabytes(usedBytes),
                total: megabytes(STORAGE_LIMIT),
              })}
            </p>
            {(share >= STORAGE_WARNING || storage === 'full') && (
              <p className="export__warn" role="alert">
                {t(storage === 'full' ? 'account.storage.full' : 'account.storage.almost')}
              </p>
            )}
          </div>
        )}
        {/* EV-79: the manual copy, kept as the promise that albums never disappear (EV-57) */}
        <BackupControls />
        {/* EV-72, D-70: bring back an album deleted but kept online */}
        {signedIn && (
          <button
            type="button"
            className="account__link"
            data-testid="deleted-open"
            onClick={() => setOpen('deleted')}
          >
            {t('deleted.open')}
          </button>
        )}
      </section>

      <section className="account__card" aria-labelledby="account-help">
        <h2 id="account-help">{t('account.help')}</h2>
        <div className="account__links">
          <button
            type="button"
            className="account__link"
            data-testid="feedback-open"
            onClick={() => setOpen('feedback')}
          >
            {t('feedback.open')}
          </button>
          <button
            type="button"
            className="account__link"
            data-testid="privacy-open"
            onClick={() => setOpen('privacy')}
          >
            {t('privacy.open')}
          </button>
        </div>
      </section>

      {open === 'signIn' && <SignInDialog onClose={close} />}
      {open === 'deleted' && <DeletedAlbumsDialog onClose={close} />}
      {open === 'feedback' && <FeedbackDialog onClose={close} screen={cameFrom ?? undefined} />}
      {open === 'privacy' && <PrivacyDialog onClose={close} />}
    </main>
  );
}
