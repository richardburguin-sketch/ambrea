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
  onCancel,
  onImport,
}: {
  albumTitle: string;
  /** Every photo that can be added, whatever the period */
  photos: PhotoRecord[];
  period: Period;
  onPeriod(period: Period): void;
  /** Favourites of the period not chosen yet, and all of them */
  favorites: { left: number; total: number };
  onFavorites(): void;
  onCancel(): void;
  onImport(): void;
}) {
  const { t } = useTranslation();
  const [reopened, setReopened] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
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

  const importLink = (
    <button type="button" className="link-button" onClick={onImport}>
      {t('library.pick.import')}
    </button>
  );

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
            {t('library.pickBanner', { title: albumTitle })}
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
            <button
              type="button"
              className="button button--secondary pick__favorites"
              disabled={favorites.left === 0}
              onClick={onFavorites}
            >
              <span aria-hidden="true">♥</span> {t('library.pick.favorites')}
            </button>
            <p className="pick__note" aria-live="polite" data-testid="pick-favorites">
              {favorites.total === 0
                ? t('library.pick.noFavorite')
                : favorites.left === 0
                  ? t('library.pick.favoritesChosen', { count: favorites.total })
                  : t('library.pick.favoritesCount', { count: favorites.total })}
              {' · '}
              {importLink}
            </p>
          </>
        )}
        {months.length === 0 && <p className="pick__note">{importLink}</p>}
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
          <strong>{t('library.pick.change')}</strong>
        </button>
      )}
    </div>
  );
}
