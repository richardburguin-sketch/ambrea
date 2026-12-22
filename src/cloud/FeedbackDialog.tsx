import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '../ui/Dialog';
import { APP_VERSION } from '../app/version';
import { useAccount } from './account';
import { CaptureError, prepareCapture, type CaptureProblem } from './capture';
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
export function feedbackRow(
  input: FeedbackInput,
  userId: string | null,
  capturePath: string | null = null,
) {
  return {
    // EV-84, D-72: the capture joined, in the account's folder of a private bucket. The column
    // only exists once migration 20261221110000 is applied: a plain feedback never names it, so
    // it is received whatever the state of the database (A-B-02)
    ...(userId && capturePath ? { capture_path: capturePath } : {}),
    mode: input.mode,
    first_name: input.firstName.trim().slice(0, 60) || null,
    rating: input.rating,
    message: input.message.trim().slice(0, FEEDBACK_MAX),
    app_version: APP_VERSION,
    screen: input.screen.slice(0, 200),
    user_id: userId,
  };
}

/**
 * « Donner mon avis » (EV-53, D-38, EV-83): one form, an optional mark in stars and a comment.
 * Signed in, the account says who wrote it: no first name asked. Sent straight to Ambrea.
 */
export function FeedbackDialog({ onClose, screen }: { onClose(): void; screen?: string }) {
  const { t } = useTranslation();
  const id = useId();
  const signedIn = useAccount((s) => s.status === 'signedIn');
  const [firstName, setFirstName] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'edit' | 'sending' | 'sent' | 'error' | 'captureLimit'>(
    'edit',
  );
  // EV-84, D-72: an optional screen capture, re-encoded here before anything is sent
  const [capture, setCapture] = useState<{ blob: Blob; name: string } | null>(null);
  const [captureProblem, setCaptureProblem] = useState<CaptureProblem | null>(null);
  // Same name for every attempt of the same capture: a retry never makes a second copy
  const capturePathRef = useRef<string | null>(null);
  const chooseCapture = async (file: File | undefined) => {
    setCaptureProblem(null);
    setCapture(null);
    capturePathRef.current = null;
    if (!file) return;
    try {
      setCapture({ blob: await prepareCapture(file), name: file.name });
    } catch (error) {
      setCaptureProblem(error instanceof CaptureError ? error.problem : 'notImage');
    }
  };
  const valid = message.trim().length > 0;

  const send = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!valid || state === 'sending') return;
    setState('sending');
    try {
      const client = await cloud();
      const { data } = await client.auth.getSession();
      const userId =
        useAccount.getState().status === 'signedIn' ? (data.session?.user.id ?? null) : null;
      let capturePath: string | null = null;
      if (capture) {
        // A capture belongs to an account: without one (session expired), nothing leaves
        if (!userId) throw new Error('capture without account');
        capturePath = capturePathRef.current ?? `${userId}/${crypto.randomUUID()}.jpg`;
        capturePathRef.current = capturePath;
        const { error: uploadError } = await client.storage
          .from('feedback-captures')
          .upload(capturePath, capture.blob, { contentType: 'image/jpeg', upsert: false });
        const { status, statusCode } = (uploadError ?? {}) as {
          status?: number;
          statusCode?: string;
        };
        // Already sent by a previous attempt: the feedback goes with it
        const already = status === 409 || statusCode === '409' || statusCode === 'Duplicate';
        if (uploadError && !already) {
          // Refused by the rule « 10 a day » (row-level security answers 400 or 403)
          if (status === 403 || statusCode === '403' || /security/i.test(uploadError.message)) {
            setState('captureLimit');
            return;
          }
          throw uploadError;
        }
      }
      const { error } = await client.from('feedback').insert(
        feedbackRow(
          {
            mode: 'free',
            firstName: signedIn ? '' : firstName,
            rating,
            message,
            screen: screen ?? location.hash,
          },
          userId,
          capturePath,
        ),
      );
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
              disabled={!valid || state === 'sending' || captureProblem !== null}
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
          {/* EV-117: the capture first, then the words about it */}
          {signedIn && (
            <div className="field">
              <label className="field__label" htmlFor={`${id}-capture`}>
                {t('feedback.captureLabel')}
              </label>
              <input
                id={`${id}-capture`}
                type="file"
                accept="image/*"
                data-testid="feedback-capture"
                onChange={(event) => void chooseCapture(event.currentTarget.files?.[0])}
              />
              <span className="field__help">{t('feedback.captureHelp')}</span>
              {capture && (
                <span role="status" data-testid="feedback-capture-ready">
                  {t('feedback.captureReady', { name: capture.name })}
                </span>
              )}
              {captureProblem && (
                <span className="export__warn" role="alert">
                  {t(`feedback.captureProblems.${captureProblem}`)}
                </span>
              )}
            </div>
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
          {!signedIn && (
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
          )}
          <p className="field__help">{t('feedback.privacy')}</p>
          {state === 'captureLimit' && (
            <p className="export__warn" role="alert">
              {t('feedback.captureLimit')}
            </p>
          )}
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
