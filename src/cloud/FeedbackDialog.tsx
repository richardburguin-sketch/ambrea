import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '../ui/Dialog';
import { APP_VERSION } from '../app/version';
import { useAccount } from './account';
import { cloud } from './client';

export type FeedbackMode = 'mission' | 'free';

export interface FeedbackInput {
  mode: FeedbackMode;
  firstName: string;
  rating: number | null;
  message: string;
  screen: string;
}

export const FEEDBACK_MAX = 4000;

/** The row sent to the `feedback` table (EV-53, D-38): no account needed, no photo, no address */
export function feedbackRow(input: FeedbackInput, userId: string | null) {
  return {
    mode: input.mode,
    first_name: input.firstName.trim().slice(0, 60) || null,
    rating: input.mode === 'mission' ? input.rating : null,
    message: input.message.trim().slice(0, FEEDBACK_MAX),
    app_version: APP_VERSION,
    screen: input.screen.slice(0, 200),
    user_id: userId,
  };
}

/**
 * « Donner mon avis » (EV-53, D-38): a test mission with a mark, or a free opinion; the first
 * name is optional. Sent straight to Ambrea, nothing by e-mail.
 */
export function FeedbackDialog({ onClose }: { onClose(): void }) {
  const { t } = useTranslation();
  const id = useId();
  const [mode, setMode] = useState<FeedbackMode>('free');
  const [firstName, setFirstName] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'edit' | 'sending' | 'sent' | 'error'>('edit');
  const valid = message.trim().length > 0 && (mode === 'free' || rating !== null);

  const send = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!valid || state === 'sending') return;
    setState('sending');
    try {
      const client = await cloud();
      const { data } = await client.auth.getSession();
      const userId =
        useAccount.getState().status === 'signedIn' ? (data.session?.user.id ?? null) : null;
      const { error } = await client
        .from('feedback')
        .insert(feedbackRow({ mode, firstName, rating, message, screen: location.hash }, userId));
      if (error) throw error;
      setState('sent');
    } catch (error) {
      console.error('Ambrea: feedback', error);
      setState('error');
    }
  };

  return (
    <Dialog
      title={t('feedback.title')}
      onClose={onClose}
      testId="feedback-dialog"
      actions={
        state === 'sent' ? (
          <button type="button" className="button" onClick={onClose}>
            {t('feedback.close')}
          </button>
        ) : (
          <>
            <button type="button" className="button button--secondary" onClick={onClose}>
              {t('feedback.cancel')}
            </button>
            <button
              type="submit"
              form={`${id}-form`}
              className="button"
              disabled={!valid || state === 'sending'}
            >
              {t(state === 'sending' ? 'feedback.sending' : 'feedback.send')}
            </button>
          </>
        )
      }
    >
      {state === 'sent' ? (
        <p role="status">{t('feedback.thanks')}</p>
      ) : (
        <form id={`${id}-form`} className="feedback" onSubmit={(event) => void send(event)}>
          <fieldset className="export__kinds">
            <legend className="field__label">{t('feedback.modeLabel')}</legend>
            {(['free', 'mission'] as const).map((m) => (
              <label key={m} className="export__kind">
                <input
                  type="radio"
                  name={`${id}-mode`}
                  checked={mode === m}
                  onChange={() => setMode(m)}
                />
                <span>
                  <strong>{t(`feedback.modes.${m}.title`)}</strong>
                  <span className="field__help">{t(`feedback.modes.${m}.help`)}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {mode === 'mission' && (
            <fieldset className="feedback__rating">
              <legend className="field__label">{t('feedback.ratingLabel')}</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="feedback__star">
                  <input
                    type="radio"
                    name={`${id}-rating`}
                    checked={rating === n}
                    onChange={() => setRating(n)}
                  />
                  <span>{t('feedback.rating', { count: n })}</span>
                </label>
              ))}
            </fieldset>
          )}
          <label className="field">
            <span className="field__label">{t('feedback.messageLabel')}</span>
            <textarea
              className="field__input feedback__message"
              rows={5}
              maxLength={FEEDBACK_MAX}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">{t('feedback.firstNameLabel')}</span>
            <input
              className="field__input"
              maxLength={60}
              autoComplete="given-name"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
            />
          </label>
          <p className="field__help">{t('feedback.privacy')}</p>
          {state === 'error' && (
            <p className="export__warn" role="alert">
              {t('feedback.error')}
            </p>
          )}
        </form>
      )}
    </Dialog>
  );
}
