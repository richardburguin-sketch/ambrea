import { useTranslation } from 'react-i18next';
import { Dialog } from '../ui/Dialog';

// « software »: the free software Ambrea relies on, and their licences (EV-94, D-68)
const SECTIONS = [
  'account',
  'albums',
  'photos',
  'feedback',
  'where',
  'delete',
  'software',
  'beta',
] as const;

/**
 * « Confidentialité » (EV-88, D-54): what Ambrea keeps, where, who can see it, and how to delete
 * it. Reachable from the welcome page (nothing is sent to read it) and from « Mon compte ».
 */
export function PrivacyDialog({ onClose }: { onClose(): void }) {
  const { t } = useTranslation();
  return (
    <Dialog
      title={t('privacy.title')}
      onClose={onClose}
      testId="privacy-dialog"
      actions={
        <button type="button" className="button button--secondary" onClick={onClose}>
          {t('privacy.close')}
        </button>
      }
    >
      <div className="privacy">
        <p>{t('privacy.intro')}</p>
        {SECTIONS.map((section) => (
          <section key={section} aria-labelledby={`privacy-${section}`}>
            <h3 id={`privacy-${section}`}>{t(`privacy.${section}.title`)}</h3>
            <p>{t(`privacy.${section}.text`)}</p>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
