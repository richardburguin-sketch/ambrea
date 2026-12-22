import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FavoritesDialog } from '../../src/albums/AlbumDialogs';
import i18n from '../../src/i18n';
import { resetLibraryForTests, useLibrary } from '../../src/library/store';
import type { PhotoRecord } from '../../src/library/types';

const favorite = (n: number, dateEstimated: boolean): PhotoRecord =>
  ({
    id: `folder:1|${n}.jpg`,
    sourceId: 'folder:1',
    path: `${n}.jpg`,
    name: `${n}.jpg`,
    fingerprint: String(n).padStart(64, 'a'),
    takenAt: Date.UTC(2024, 6, n),
    dateEstimated,
    status: 'ok',
    favorite: true,
  }) as PhotoRecord;

beforeEach(async () => void (await i18n.changeLanguage('fr')));
afterEach(resetLibraryForTests);

describe('Mes coups de cœur par date (EV-51)', () => {
  it('CT-B14-02 favourites without a sure date are said, never « none yet » (review of PR #66)', () => {
    useLibrary.setState({ photos: [favorite(1, true)] });
    const { unmount } = render(<FavoritesDialog onChoose={() => {}} onClose={() => {}} />);
    expect(screen.getByTestId('favorites-undated')).toHaveTextContent('1 coup de cœur sans date');
    expect(screen.queryByText(/Vous n'avez pas encore/)).toBeNull();
    unmount();
    useLibrary.setState({ photos: [favorite(1, true), favorite(2, false)] });
    render(<FavoritesDialog onChoose={() => {}} onClose={() => {}} />);
    expect(screen.getByRole('button', { name: 'Choisir cette photo' })).toBeEnabled();
    expect(screen.getByTestId('favorites-undated')).toBeInTheDocument();
  });
});
