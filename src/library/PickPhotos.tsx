import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { currentLanguage } from '../i18n';
import { monthOf, type Period } from './period';
import type { PhotoRecord } from './types';

/**
 * Top of « Ajouter des photos » (EV-123, D-101): cancel, the period by months on one line, the
 * favourites of that period. While going down through the photos it shrinks to one line that
 * recalls the period; « Modifier » opens it again.
 */
export function PickPhotosBar({
  albumTitle,
  photos,
  period,
  onPeriod,
  favorites,
  onFavorites,
  onRemoveFavorites,
  onCancel,
}: {
  albumTitle: string;
  /** Every photo that can be added, whatever the period */
  photos: PhotoRecord[];
  period: Period;
  onPeriod(period: Period): void;
  /** Favourites of the period not chosen yet, and all of them */
  favorites: { left: number; total: number };
  onFavorites(): void;
  /** « Retirer »: the favourites of the period leave what is chosen */
  onRemoveFavorites(): void;
  onCancel(): void;
}) {
  const { t } = useTranslation();
  const [reopened, setReopened] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const heartsRef = useRef<HTMLButtonElement>(null);
  /** One button takes the place of the other: the keyboard stays there */
  const focusHearts = () => requestAnimationFrame(() => heartsRef.current?.focus());
  // Going on through the photos shrinks it again
  useEffect(() => {
    if (!reopened) return;
    const since = performance.now();
    const onScroll = () => {
      // Not the move that opening it causes
      if (performance.now() - since > 500) setReopened(false);
    };
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => window.removeEventListener('scroll', onScroll, { capture: true });
  }, [reopened]);
  // Only the months that hold photos: no empty choice, nothing to type
  const months = useMemo(
    () => [...new Set(photos.map((p) => monthOf(p.takenAt)))].sort(),
    [photos],
  );
  const name = (month: string) =>
    new Intl.DateTimeFormat(currentLanguage(), {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${month}-01T00:00:00Z`));

  return (
    <div
      ref={barRef}
      className={`pick${reopened ? ' pick--open' : ''}`}
      role="region"
      aria-label={t('library.pickBanner', { title: albumTitle })}
      data-testid="pick-bar"
    >
      <div className="pick__full">
        <div className="pick__head">
          <button type="button" className="button button--quiet" onClick={onCancel}>
            {t('library.cancel')}
          </button>
          <h1 className="pick__title" tabIndex={-1} data-focus-fallback>
            <span className="visually-hidden">
              {t('library.pickBanner', { title: albumTitle })}
            </span>
            <span className="pick__album" aria-hidden="true">
              {albumTitle}
            </span>
          </h1>
        </div>
        {months.length > 0 && (
          <>
            <div className="pick__period" role="group" aria-label={t('library.pick.period')}>
              {(['from', 'to'] as const).map((end) => (
                <label key={end}>
                  <span>{t(`library.pick.${end}`)}</span>
                  <select
                    className="field__input"
                    aria-label={t(`library.pick.${end}Label`)}
                    value={period[end]}
                    onChange={(event) => onPeriod({ ...period, [end]: event.target.value })}
                  >
                    {months.map((month) => (
                      <option key={month} value={month}>
                        {name(month)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {/* On one line, and never greyed out once touched: it says what is done (EV-129) */}
            <div className="pick__hearts" aria-live="polite" data-testid="pick-favorites">
              {favorites.total === 0 ? (
                <p className="pick__note">{t('library.pick.noFavorite')}</p>
              ) : favorites.left > 0 ? (
                <button
                  ref={heartsRef}
                  type="button"
                  className="button pick__favorites"
                  onClick={() => {
                    onFavorites();
                    focusHearts();
                  }}
                >
                  <span aria-hidden="true">♥</span>{' '}
                  {t('library.pick.favorites', { number: favorites.total })}
                </button>
              ) : (
                <div className="pick__chosen">
                  <span>
                    <span className="pick__check" aria-hidden="true">
                      ✓
                    </span>{' '}
                    {t('library.pick.favoritesChosen', { count: favorites.total })}
                  </span>
                  <button
                    ref={heartsRef}
                    type="button"
                    className="button button--quiet"
                    aria-label={t('library.pick.removeLabel')}
                    onClick={() => {
                      onRemoveFavorites();
                      focusHearts();
                    }}
                  >
                    {t('library.pick.remove')}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
      {months.length > 0 && (
        <button
          type="button"
          className="pick__line"
          onClick={() => {
            setReopened(true);
            // This line goes away: the keyboard goes on from the first month
            requestAnimationFrame(() =>
              barRef.current?.querySelector('select')?.focus({ preventScroll: true }),
            );
          }}
          data-testid="pick-line"
        >
          <span>{t('library.pick.line', { from: name(period.from), to: name(period.to) })}</span>
          <span aria-hidden="true">·</span>
          <strong>{t('library.pick.change')}</strong>
        </button>
      )}
    </div>
  );
}
