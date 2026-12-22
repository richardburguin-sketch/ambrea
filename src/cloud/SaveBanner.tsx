import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Album } from '../albums/types';
import { ensureReadAccess } from '../export/access';
import { CLOUD_SOURCE_ID, useLibrary } from '../library/store';
import type { PhotoRecord } from '../library/types';
import { keepUntilSent, useAccount } from './account';

/** Photos of an album not online after the last round: those of this device, and the others */
export function waitingOf(
  album: Pick<Album, 'items'>,
  notOnline: ReadonlySet<string> | null,
  photos: PhotoRecord[],
): { here: PhotoRecord[]; elsewhere: number } {
  if (!notOnline || notOnline.size === 0) return { here: [], elsewhere: 0 };
  const mine = new Map<string, PhotoRecord>();
  for (const p of photos)
    if (p.status === 'ok' && p.fingerprint && p.sourceId !== CLOUD_SOURCE_ID)
      if (!mine.has(p.fingerprint)) mine.set(p.fingerprint, p);
  const here: PhotoRecord[] = [];
  let elsewhere = 0;
  for (const { fingerprint } of album.items) {
    if (!notOnline.has(fingerprint)) continue;
    const photo = mine.get(fingerprint);
    if (photo) here.push(photo);
    else elsewhere++;
  }
  return { here, elsewhere };
}

/**
 * At the top of an album: its photos are not all saved, and what to do about it (D-104). The
 * cloud of the top bar alone was too discreet when something is expected from the person.
 */
export function SaveBanner({ album }: { album: Album }) {
  const { t } = useTranslation();
  const signedIn = useAccount((s) => s.status === 'signedIn');
  const offline = useAccount((s) => s.sync === 'offline');
  const left = useAccount((s) => s.photosLeft);
  const notOnline = useAccount((s) => s.notOnline);
  const photos = useLibrary((s) => s.photos);
  const [busy, setBusy] = useState(false);
  if (!signedIn || offline) return null;
  const { here, elsewhere } = waitingOf(album, notOnline, photos);
  if (here.length === 0 && elsewhere === 0) return null;

  const finish = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await ensureReadAccess(here.map((p) => p.sourceId));
      void keepUntilSent(here);
      await useAccount.getState().syncNow();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="save-banner" role="status" data-testid="save-banner">
      {here.length > 0 &&
        (left > 0 ? (
          <p>{t('saveBanner.sending', { count: here.length })}</p>
        ) : (
          <>
            <p>{t('saveBanner.here', { count: here.length })}</p>
            <button
              type="button"
              className="button"
              aria-disabled={busy || undefined}
              onClick={() => void finish()}
            >
              {t('saveBanner.finish')}
            </button>
          </>
        ))}
      {elsewhere > 0 && <p>{t('saveBanner.elsewhere', { count: elsewhere })}</p>}
    </div>
  );
}
