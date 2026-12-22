import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AlbumsView } from '../../src/albums/AlbumsView';
import { AlbumView } from '../../src/albums/AlbumView';
import { resetAlbumsForTests, useAlbums } from '../../src/albums/store';
import { resetNavForTests, useNav } from '../../src/app/nav';
import i18n from '../../src/i18n';
import { LibraryView } from '../../src/library/LibraryView';
import { resetLibraryForTests, useLibrary } from '../../src/library/store';
import type { PhotoRecord } from '../../src/library/types';
import { getDb } from '../../src/storage/db';
import { Toast } from '../../src/ui/Toast';

const fp = (n: number) => n.toString(16).padStart(64, '0');

function makePhotos(count: number): PhotoRecord[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `s|IMG_${i}.jpg`,
    sourceId: 's',
    path: `IMG_${i}.jpg`,
    name: `IMG_${i}.jpg`,
    size: 1000,
    lastModified: 0,
    fingerprint: fp(i),
    takenAt: Date.UTC(2024, 11, 31) - i * 3600 * 1000,
    dateEstimated: false,
    dateSource: 'exif',
    width: 4000,
    height: 3000,
    orientation: 1,
    isPortrait: false,
    status: 'ok',
    favorite: false,
    indexedAt: 0,
  }));
}

async function seedLibrary(photos: PhotoRecord[]) {
  const db = await getDb();
  const tx = db.transaction('photos', 'readwrite');
  await Promise.all([...photos.map((p) => tx.store.put(p)), tx.done]);
  await act(() => useLibrary.getState().load());
}

const sizes = { clientWidth: 1024, clientHeight: 800 };
const originals = Object.fromEntries(
  Object.keys(sizes).map((k) => [k, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)]),
);
beforeAll(() => {
  for (const [key, value] of Object.entries(sizes)) {
    Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => value });
  }
});
afterAll(() => {
  for (const [key, descriptor] of Object.entries(originals)) {
    if (descriptor) Object.defineProperty(HTMLElement.prototype, key, descriptor);
  }
});
beforeEach(async () => {
  resetLibraryForTests();
  resetAlbumsForTests();
  resetNavForTests();
  await i18n.changeLanguage('fr');
});

describe('Albums', () => {
  // CT-J2-01
  it('creates an album from the empty state: Entrée validates, Échap cancels, blank refused', async () => {
    const user = userEvent.setup();
    render(
      <>
        <AlbumsView />
        <Toast />
      </>,
    );
    expect(screen.getByText('Aucun album pour l’instant'.replace('’', "'"))).toBeInTheDocument();
    const createButtons = screen.getAllByRole('button', { name: 'Créer un album' });
    expect(createButtons).toHaveLength(1); // one primary button per screen

    await user.click(createButtons[0]!);
    let dialog = screen.getByRole('dialog', { name: 'Nouvel album' });
    expect(within(dialog).getByRole('button', { name: 'Créer' })).toBeDisabled();
    await user.keyboard('Brouillon');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(useAlbums.getState().albums).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Créer un album' }));
    dialog = screen.getByRole('dialog', { name: 'Nouvel album' });
    expect(within(dialog).getByLabelText("Nom de l'album")).toHaveFocus();
    await user.keyboard('Test Noël{Enter}');
    await waitFor(() => expect(screen.getByTestId('album-card')).toHaveTextContent('Test Noël'));
    expect(await screen.findByTestId('toast')).toHaveTextContent('Enregistré.');
  });

  // CT-J2-02, D-18: a touch (click) selects; no "Sélectionner" mode any more
  it('selects photos in the library and adds them to an album, with the badge', async () => {
    const user = userEvent.setup();
    await seedLibrary(makePhotos(12));
    await act(() => useAlbums.getState().create('Test Noël'));
    render(<LibraryView />);

    const tiles = screen.getAllByTestId('photo-tile');
    await user.click(within(tiles[0]!).getByRole('button', { name: /IMG_0\.jpg/ }));
    // Keyboard: Space selects the focused photo
    within(tiles[1]!)
      .getByRole('button', { name: /IMG_1\.jpg/ })
      .focus();
    await user.keyboard(' ');
    expect(screen.getByTestId('selected-count')).toHaveTextContent('2 photos sélectionnées');
    const first = within(tiles[0]!).getByRole('button', { name: /IMG_0\.jpg.*Sélectionnée/ });
    expect(first).toHaveAttribute('aria-pressed', 'true');
    // A touch selects, it does not open the large view (D-18)
    expect(screen.queryByTestId('photo-viewer')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ajouter à un album…' }));
    const dialog = screen.getByRole('dialog', { name: 'Ajouter à un album' });
    await user.click(within(dialog).getByRole('button', { name: /Test Noël/ }));
    await waitFor(() => expect(useAlbums.getState().albums[0]!.items).toHaveLength(2));
    await waitFor(() => expect(screen.getAllByTestId('usage-badge')).toHaveLength(2));
    expect(screen.getAllByTestId('usage-badge')[0]).toHaveTextContent('dans 1 album');
    // The selection is over
    expect(screen.queryByTestId('selected-count')).not.toBeInTheDocument();
  });

  // CT-J2-03
  it('fills an album from the library ("Ajouter des photos") and deletes it after confirmation', async () => {
    const user = userEvent.setup();
    await seedLibrary(makePhotos(6));
    const album = (await act(() => useAlbums.getState().create('Test Vacances')))!;
    act(() => useNav.getState().startPicking(album.id));
    const { unmount } = render(<LibraryView />);
    expect(
      screen.getByText('Choisissez les photos à ajouter à « Test Vacances »'),
    ).toBeInTheDocument();
    const tiles = screen.getAllByTestId('photo-tile');
    await user.click(within(tiles[2]!).getByRole('button', { name: /IMG_2\.jpg/ }));
    await user.click(screen.getByRole('button', { name: 'Ajouter 1 photo' }));
    await waitFor(() => expect(useNav.getState().view).toEqual({ name: 'album', id: album.id }));
    expect(useAlbums.getState().albums[0]!.items.map((i) => i.fingerprint)).toEqual([fp(2)]);
    unmount();

    render(<AlbumView id={album.id} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Test Vacances');
    await user.click(screen.getByRole('button', { name: "Supprimer l'album" }));
    let dialog = screen.getByRole('dialog', {
      name: 'Supprimer l’album « Test Vacances » ?'.replace('’', "'"),
    });
    expect(dialog).toHaveTextContent('Vos photos ne seront pas touchées');
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    expect(useAlbums.getState().albums).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: "Supprimer l'album" }));
    dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));
    await waitFor(() => expect(useAlbums.getState().albums).toHaveLength(0));
    // The photos themselves are untouched
    expect(useLibrary.getState().photos).toHaveLength(6);
  });

  // Review of PR #6: fixes covered by tests
  it('CT-J2-04 "Ajouter des photos" with an empty library is never a dead end', async () => {
    const user = userEvent.setup();
    await act(() => useLibrary.getState().load());
    const album = (await act(() => useAlbums.getState().create('Vide')))!;
    act(() => useNav.getState().startPicking(album.id));
    render(<LibraryView />);
    expect(screen.getByText('Choisissez les photos à ajouter à « Vide »')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ajouter un dossier' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(useNav.getState().view).toEqual({ name: 'album', id: album.id });
  });

  it('CT-J2-05 a double Entrée creates one album only; a missing photo has a clear label', async () => {
    const user = userEvent.setup();
    render(<AlbumsView />);
    await user.click(screen.getByRole('button', { name: 'Créer un album' }));
    await user.keyboard('Doublon{Enter}{Enter}');
    await waitFor(() => expect(screen.getAllByTestId('album-card')).toHaveLength(1));
    expect(useAlbums.getState().albums).toHaveLength(1);

    // An album photo whose file is gone from the library
    const id = useAlbums.getState().albums[0]!.id;
    await act(() => useAlbums.getState().addPhotos(id, makePhotos(1)));
    await act(() => useLibrary.getState().load());
    render(<AlbumView id={id} />);
    expect(screen.getByText('Photo introuvable')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: "Retirer de l'album : photo introuvable" }),
    ).toBeInTheDocument();
  });

  // v0.4.1 (J2 campaign): native de-duplication and folder management
  it('CT-J2-06 identical copies are always shown once (native de-duplication, D-13)', async () => {
    const photos = makePhotos(4);
    const copies = photos.slice(0, 2).map((p) => ({ ...p, id: `t|${p.path}`, sourceId: 't' }));
    await seedLibrary([...photos, ...copies]);
    render(<LibraryView />);
    expect(screen.getByTestId('library-summary')).toHaveTextContent(
      '4 photos · 2 copies identiques masquées',
    );
    // No option to tick any more: it is a built-in behaviour
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('photo-tile')).toHaveLength(4);
  });

  it('CT-J2-07 "Gérer mes dossiers" removes a folder after confirmation, files untouched', async () => {
    const user = userEvent.setup();
    const db = await getDb();
    await db.put('sources', { id: 's', kind: 'file-input', label: 'Photos', createdAt: 0 });
    await db.put('sources', { id: 'r', kind: 'file-input', label: '\\', createdAt: 0 });
    const extra = makePhotos(3).map((p) => ({
      ...p,
      id: `r|${p.path}`,
      sourceId: 'r',
      fingerprint: `f${p.fingerprint!.slice(1)}`,
    }));
    await seedLibrary([...makePhotos(5), ...extra]);
    render(
      <>
        <LibraryView />
        <Toast />
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Mes dossiers' }));
    let dialog = screen.getByRole('dialog', { name: 'Mes dossiers de photos' });
    expect(dialog).toHaveTextContent('Racine d’un disque'.replace('’', "'"));
    await user.click(within(dialog).getByRole('button', { name: /Retirer le dossier Racine/ }));
    dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Les photos restent sur votre disque');
    // A-v041-02: the confirmation really opens, with the focus on "Annuler"
    expect(within(dialog).getByRole('button', { name: 'Annuler' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Annuler' }));
    expect(useLibrary.getState().photos).toHaveLength(8);
    // Back to the list, focus on the row of the folder that was chosen
    expect(
      within(screen.getByRole('dialog', { name: 'Mes dossiers de photos' })).getByRole('button', {
        name: /Retirer le dossier Racine/,
      }),
    ).toHaveFocus();
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Retirer le dossier Racine/ }),
    );
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Retirer' }));
    await waitFor(() => expect(useLibrary.getState().photos).toHaveLength(5));
    expect(await screen.findByTestId('toast')).toHaveTextContent('Dossier retiré');
  });
});
