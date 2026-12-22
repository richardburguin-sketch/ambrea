import { afterEach, describe, expect, it } from 'vitest';
import { useAlbums } from '../../src/albums/store';
import { emptyPage } from '../../src/editor/layout';
import { getDb } from '../../src/storage/db';

// Lot 2.0.0-beta.14 (campagne TF-B14)

afterEach(() => useAlbums.setState({ albums: [] }));

describe('Format du livre (EV-50, D-30)', () => {
  it('UT-B14-01 changes the format only: the pages are kept, the album is saved and newer; the same format writes nothing', async () => {
    const { create, setLayout, setFormat } = useAlbums.getState();
    const { id } = (await create('Été'))!;
    const layout = { pages: [emptyPage('cover'), emptyPage('grid-4'), emptyPage('two-side')] };
    await setLayout(id, layout);
    const before = useAlbums.getState().albums[0]!;
    expect(before.format).toBe('square-30');
    await setFormat(id, 'landscape-28');
    const stored = (await (await getDb()).get('albums', id))!;
    expect(stored).toMatchObject({ format: 'landscape-28', layout, title: 'Été' });
    expect(stored.updatedAt).toBeGreaterThan(before.updatedAt);
    await setFormat(id, 'landscape-28');
    expect((await (await getDb()).get('albums', id))!.updatedAt).toBe(stored.updatedAt);
  });
});
