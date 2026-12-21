import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { currentLanguage } from '../i18n';
import { Dialog } from '../ui/Dialog';
import { useAccount, type SyncState } from './account';

type Shown = 'saved' | 'saving' | 'offline' | 'error';

/**
 * The state the cloud shows: « idle » reads as saved only once something was saved; photos still
 * to send (D-63) read as saving; a full storage (D-62) as « to try again ».
 */
export function shownState(
  sync: SyncState,
  lastSync: number | null,
  photos: { left: number; storage: 'ok' | 'full' | 'error' } = { left: 0, storage: 'ok' },
): Shown {
  if (sync === 'offline' || sync === 'error') return sync;
  if (sync === 'saving' || photos.left > 0) return 'saving';
  if (photos.storage !== 'ok') return 'error';
  if (sync === 'idle') return lastSync ? 'saved' : 'saving';
  return sync;
}

/**
 * The save, at a glance (EV-78, D-60): a small cloud left of the account button, signed in only.
 * Saved, saving, offline (or to try again); a touch tells what it means and when it last saved.
 * It replaces « Mettre à jour maintenant » (EV-77): the save is automatic.
 */
export function CloudStatus() {
  const { t } = useTranslation();
  const signedIn = useAccount((s) => s.status === 'signedIn');
  const sync = useAccount((s) => s.sync);
  const lastSync = useAccount((s) => s.lastSync);
  const left = useAccount((s) => s.photosLeft);
  const storage = useAccount((s) => s.storage);
  const [open, setOpen] = useState(false);
  if (!signedIn) return null;
  const state = shownState(sync, lastSync, { left, storage });
  const time = lastSync
    ? new Intl.DateTimeFormat(currentLanguage(), { timeStyle: 'short' }).format(lastSync)
    : '';
  const explain =
    state === 'saving' && left > 0
      ? t('cloud.explain.photos', { count: left })
      : state === 'error' && storage === 'full'
        ? t('cloud.explain.full')
        : state === 'saved' && !time
          ? t('cloud.explain.savedNoTime')
          : t(`cloud.explain.${state}`, { time });

  return (
    <>
      <button
        type="button"
        className={`cloud cloud--${state}`}
        aria-label={t(`cloud.label.${state}`)}
        aria-haspopup="dialog"
        data-testid="cloud-status"
        data-state={state}
        onClick={() => setOpen(true)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path
            d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {state === 'saved' && (
            <path
              d="M9.5 13.2l2 2 3.5-3.8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {state === 'saving' && (
            <path
              className="cloud__arrow"
              d="M12 16v-5m-2.2 2.2L12 11l2.2 2.2"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {(state === 'offline' || state === 'error') && (
            <path d="M4 4l16 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          )}
        </svg>
      </button>
      {open && (
        <Dialog
          title={t('cloud.title')}
          onClose={() => setOpen(false)}
          testId="cloud-dialog"
          actions={
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setOpen(false)}
            >
              {t('cloud.close')}
            </button>
          }
        >
          <p role="status">{explain}</p>
        </Dialog>
      )}
    </>
  );
}
