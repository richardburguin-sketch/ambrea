import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../i18n';
import { favoriteFingerprints, useLibrary } from '../library/store';
import { useToast } from '../ui/toast';
import { BackupError, buildBackup, downloadBackup, MAX_BACKUP_BYTES, parseBackup } from './backup';
import { useAlbums } from './store';

/** « Enregistrer une copie » / « Restaurer une copie » (EV-08, harnais § 3). */
export function BackupControls() {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const show = useToast((s) => s.show);

  const exportBackup = () => {
    const { albums } = useAlbums.getState();
    downloadBackup(
      buildBackup(albums, favoriteFingerprints(), new Date(), useLibrary.getState().visibility),
      i18n.language,
    );
  };

  const importBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      // Checked before reading, so a huge file is never loaded into memory
      if (file.size > MAX_BACKUP_BYTES) throw new BackupError('too large');
      const backup = parseBackup(await file.text());
      await useAlbums.getState().restoreFromCopy(backup.albums);
      await useLibrary.getState().importFavorites(backup.favorites);
      await useLibrary.getState().importVisibility(backup.visibility ?? {});
      show('backup.imported', { albums: backup.albums.length, favorites: backup.favorites.length });
    } catch (error) {
      if (!(error instanceof BackupError)) console.error(error);
      show('backup.invalid');
    }
  };

  return (
    <div className="backup">
      <div className="backup__actions">
        <button type="button" className="button button--secondary" onClick={exportBackup}>
          {t('backup.export')}
        </button>
        <button
          type="button"
          className="button button--secondary"
          onClick={() => inputRef.current?.click()}
        >
          {t('backup.import')}
        </button>
      </div>
      <p className="backup__hint">{t('backup.hint')}</p>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        hidden
        data-testid="backup-input"
        onChange={(event) => {
          void importBackup(event.currentTarget.files?.[0]);
          event.currentTarget.value = '';
        }}
      />
    </div>
  );
}
