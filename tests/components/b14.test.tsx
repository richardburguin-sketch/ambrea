import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useAlbums } from '../../src/albums/store';
import { useNav } from '../../src/app/nav';
import i18n from '../../src/i18n';
import { LibraryView } from '../../src/library/LibraryView';
import { resetLibraryForTests, useLibrary } from '../../src/library/store';
import type { PhotoRecord } from '../../src/library/types';

const photo = (n: number, extra: Partial<PhotoRecord>): PhotoRecord =>
  ({
    id: `folder:1|${n}.jpg`,
    sourceId: 'folder:1',
    path: `${n}.jpg`,
    name: `${n}.jpg`,
    size: 1,
    lastModified: 1,
    fingerprint: String(n).padStart(64, 'a'),
    takenAt: Date.UTC(2024, 6, n),
    dateEstimated: false,
    width: 4000,
    height: 3000,
    orientation: 1,
    status: 'ok',
    favorite: false,
    ...extra,
  }) as PhotoRecord;

beforeEach(async () => void (await i18n.changeLanguage('fr')));
afterEach(() => {
  resetLibraryForTests();
  useNav.setState({ pickFor: null });
  useAlbums.setState({ albums: [] });
});

describe('Mes coups de cœur sur la période (EV-51, EV-123)', () => {
  it('CT-B14-02 favourites without a sure date count too, in the month where they are shown (review of PR #66)', async () => {
    const user = userEvent.setup();
    const album = (await act(() => useAlbums.getState().create('Été')))!;
    useLibrary.setState({
      photos: [
        photo(1, { favorite: true, dateEstimated: true }),
        photo(2, { favorite: true }),
        photo(3, {}),
        photo(4, { favorite: true, takenAt: Date.UTC(2023, 0, 4) }),
      ],
    });
    act(() => useNav.getState().startPicking(album.id));
    render(<LibraryView />);
    await user.selectOptions(screen.getByLabelText('Du mois de'), '2024-07');
    expect(screen.getByTestId('pick-favorites')).toHaveTextContent('2 coups de cœur');
    await user.click(
      screen.getByRole('button', { name: 'Ajouter mes coups de cœur sur la période' }),
    );
    expect(screen.getByRole('button', { name: 'Ajouter 2 photos' })).toBeEnabled();
    expect(screen.getByTestId('pick-favorites')).toHaveTextContent('2 coups de cœur choisis');
    // Back to the whole library: what is chosen stays chosen
    await user.selectOptions(screen.getByLabelText('Du mois de'), '2023-01');
    expect(screen.getByRole('button', { name: 'Ajouter 2 photos' })).toBeEnabled();
  });
});
