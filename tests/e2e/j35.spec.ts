import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { readFile } from 'node:fs/promises';
import { albumWithPhotos, layoutInDb, openExport, openPages } from './editor-helpers';
import path from 'node:path';
import { choosePhotos, fixturePhotos, FIXTURES_DIR, readManifest } from './helpers';

// Campaign TF-J3.5 (docs/tests/campagne-TF-J3.5.md): the `[auto]` cases, phone first (D-17).
// Runs on the phone format (412 × 915) and on the PC.

async function copiesInOpfs(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    let count = 0;
    const walk = async (dir: FileSystemDirectoryHandle) => {
      for await (const entry of (
        dir as unknown as { values(): AsyncIterable<FileSystemHandle> }
      ).values()) {
        if (entry.kind === 'file') count++;
        else await walk(entry as FileSystemDirectoryHandle);
      }
    };
    await walk(root);
    return count;
  });
}

test.describe('Photos du téléphone (D-21, EV-23, EV-24)', () => {
  test('E2E-J35-01 the home screen and the library start with « Choisir des photos » (TF-J35-02)', async ({
    page,
  }) => {
    await page.goto('./');
    const home = page.locator('.home__buttons .button');
    await expect(home).toHaveText(['Choisir des photos', 'Ajouter un dossier']);
    // The amber button is the first one
    await expect(home.first()).not.toHaveClass(/button--secondary/);
    await page.getByRole('navigation').getByRole('button', { name: 'Ma bibliothèque' }).click();
    await expect(page.locator('.library__source-buttons .button')).toHaveText([
      'Choisir des photos',
      'Ajouter un dossier',
    ]);
  });

  test('E2E-J35-02 chosen photos are copied, full quality after a reload, exported, then removed (TF-J35-03 to 06)', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    await page.goto('./');
    await page.getByRole('button', { name: 'Choisir des photos' }).click();
    // TF-J35-03: an estimate before the analysis, then the photos in the library
    await page.getByTestId('photos-input').setInputFiles(fixturePhotos(12));
    await expect(page.getByTestId('indexing-estimate')).toContainText(/environ/);
    await page
      .getByRole('status')
      .filter({ hasText: 'Terminé : 12 nouvelles photos ajoutées.' })
      .waitFor({ timeout: 60_000 });
    await page.getByRole('button', { name: 'OK' }).click();
    await expect(page.getByTestId('library-summary')).toContainText('12 photos');
    expect(await copiesInOpfs(page)).toBe(12);

    // The same photos chosen again: nothing copied twice
    await choosePhotos(page, fixturePhotos(3));
    expect(await copiesInOpfs(page)).toBe(12);

    // TF-J35-04: after a reload, the original in full quality, and the space taken
    await page.reload();
    await page.locator('.tile__open').first().dblclick();
    await expect(page.locator('.viewer__img')).toHaveAttribute('data-quality', 'original');
    await expect(page.getByText(/Aperçu réduit/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Fermer' }).click();
    await page.getByRole('button', { name: 'Mes dossiers' }).click();
    const dialog = page.getByTestId('folders-dialog');
    await expect(dialog).toContainText('Photos du téléphone');
    await expect(dialog.getByTestId('folder-meta')).toContainText(
      /12 photos · .* gardés dans Ambrea/,
    );
    await dialog.getByRole('button', { name: 'Fermer' }).click();

    // TF-J35-05: a print PDF of these photos after the reload, at full resolution, no question asked
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
    await page.getByRole('button', { name: 'Créer un album' }).click();
    await page.getByLabel("Nom de l'album").fill('Téléphone');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: /Ouvrir l'album Téléphone/ }).click();
    await page.getByRole('button', { name: 'Ajouter des photos' }).click();
    for (let i = 0; i < 4; i++) await page.locator('.tile__open').nth(i).click();
    await page.getByRole('button', { name: 'Ajouter 4 photos' }).click();
    await page.getByRole('button', { name: 'Mettre en page' }).click();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
    await openExport(page);
    await page.getByTestId('export-printer-summary').click();
    await page.getByLabel('Imprimeur', { exact: true }).selectOption('generic');
    const downloading = page.waitForEvent('download');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Créer le fichier', exact: true })
      .click();
    const download = await downloading;
    await expect(page.getByText('Votre fichier est prêt.')).toBeVisible();
    // Read from Ambrea's copies, not from a reduced preview
    await expect(page.getByText(/introuvable|aperçu réduit/)).toHaveCount(0);
    const pdf = await PDFDocument.load(await readFile((await download.path())!), {
      updateMetadata: false,
    });
    expect(pdf.getPageCount()).toBeGreaterThan(0);
    await page.getByRole('dialog').getByRole('button', { name: 'Terminer' }).click();

    // TF-J35-06: removing the source deletes the copies; the album keeps its places
    await page.getByRole('navigation').getByRole('button', { name: 'Ma bibliothèque' }).click();
    await page.getByRole('button', { name: 'Mes dossiers' }).click();
    await page.getByRole('button', { name: 'Retirer le dossier Photos du téléphone' }).click();
    await expect(page.getByTestId('remove-folder-dialog')).toContainText(
      'Les photos de votre téléphone ne sont pas touchées',
    );
    await page.getByRole('button', { name: 'Retirer', exact: true }).click();
    await expect(page.getByTestId('toast')).toContainText('espace libéré');
    await expect.poll(() => copiesInOpfs(page)).toBe(0);
    await page.getByTestId('folders-dialog').getByRole('button', { name: 'Fermer' }).click();
    await expect(page.locator('.tile__open')).toHaveCount(0);
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
    await page.getByRole('button', { name: /Ouvrir l'album Téléphone/ }).click();
    await expect(page.getByText('Photo introuvable').first()).toBeVisible();

    // TF-J35-22: nothing left the application
    const origin = new URL(page.url()).origin;
    expect(
      requests.filter(
        (url) => !url.startsWith(origin) && !url.startsWith('blob:') && !url.startsWith('data:'),
      ),
    ).toEqual([]);
  });
});

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1000) <= 600;

/** An album of `count` photos chosen on the phone, laid out automatically */
async function laidOutAlbum(page: Page, title: string, count: number) {
  await page.goto('./');
  await choosePhotos(page, fixturePhotos(count));
  await albumWithPhotos(page, title, count);
  await page.getByRole('button', { name: 'Mettre en page' }).click();
  await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
}

test.describe('Éditeur sur téléphone (D-22, A-RM-05 à 08)', () => {
  test('E2E-J35-03 phone: the cover then the pages one under the other, numbered (TF-J35-14)', async ({
    page,
  }) => {
    test.skip(!isPhone(page), 'Phone format only');
    await laidOutAlbum(page, 'Liste', 8);
    // By two since EV-124: the cover, then each pair like the open book
    const pages = page.locator('[data-testid="page"], [data-testid="pair"]');
    const total = await pages.count();
    expect(total).toBeGreaterThan(2);
    const boxes = await pages.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y + window.scrollY, w: r.width };
      }),
    );
    for (let i = 1; i < boxes.length; i++) {
      expect(boxes[i]!.y).toBeGreaterThan(boxes[i - 1]!.y);
      expect(Math.abs(boxes[i]!.x - boxes[0]!.x)).toBeLessThan(2);
    }
    await expect(page.getByTestId('pair').first()).toContainText('Pages 2 et 3');
    await openPages(page, 2);
    await expect(page.getByTestId('page-number')).toHaveText(['Couverture', 'Page 2', 'Page 3']);
    await expect(page.getByRole('button', { name: 'Double page suivante' })).toBeHidden();
    await expect(page.getByRole('navigation', { name: 'Doubles pages du livre' })).toHaveCount(0);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('E2E-J35-04 tablet and PC: a double page with its fold, and every page at a glance (TF-J35-15)', async ({
    page,
  }) => {
    test.skip(isPhone(page), 'Tablet and PC formats');
    await laidOutAlbum(page, 'Livre', 8);
    await page.getByRole('button', { name: 'Double page suivante' }).click();
    await page.getByRole('button', { name: 'Double page suivante' }).click();
    await expect(page.getByTestId('spread-position')).toHaveText(/^Pages 4–5 sur \d+$/);
    await expect(page.locator('.spread__page--left')).toHaveCount(1);
    await expect(page.locator('.spread__page--right')).toHaveCount(1);
    await expect(page.getByTestId('page-number')).toHaveText(['Page 4', 'Page 5']);
    // The contact sheet shows every spread without scrolling sideways
    const strip = page.locator('.strip__list');
    expect(await strip.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    const right = await strip.evaluate((el) => el.getBoundingClientRect().right);
    const edges = await page
      .locator('.strip__item')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().right));
    for (const edge of edges) expect(edge).toBeLessThanOrEqual(right + 1);
  });

  test('E2E-J35-05 touching the cover title opens it, with a pencil (TF-J35-16)', async ({
    page,
  }) => {
    await laidOutAlbum(page, 'Été', 4);
    if (!isPhone(page)) await expect(page.getByTestId('spread-position')).toHaveText('Couverture');
    await expect(page.getByTestId('title-pencil').first()).toBeVisible();
    const title = page.getByRole('textbox', { name: "Titre de l'album" });
    await title.click();
    await expect(title).toBeFocused();
    await title.fill('Notre été');
    await page.keyboard.press('Tab');
    await expect(title).toHaveValue('Notre été');
  });

  test('E2E-J35-06 phone toolbar on one line, « … » menu, back closes it first (TF-J35-17, 18)', async ({
    page,
  }) => {
    test.skip(!isPhone(page), 'Phone format only');
    await laidOutAlbum(page, 'Menu', 4);
    const toolbar = page.getByRole('group', { name: 'Actions de mise en page' });
    const tops = await toolbar
      .locator(':scope > .button, :scope > .more-menu > .button')
      .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(tops.length).toBe(4);
    expect(new Set(tops).size).toBe(1);
    await expect(toolbar.getByRole('button', { name: 'Imprimer ou partager' })).toBeVisible();

    const before = await page.getByTestId('pair').count();
    await page.getByRole('button', { name: "Plus d'actions" }).click();
    const menu = page.getByRole('menu', { name: "Plus d'actions" });
    await expect(menu.getByRole('menuitem')).toHaveText([
      'Ajouter des pages',
      'Replacer automatiquement',
    ]);
    await menu.getByRole('menuitem', { name: 'Ajouter des pages' }).click();
    // The new pair is the one open, under those already there
    await expect(page.getByTestId('pair')).toHaveCount(before);
    await expect(page.getByTestId('page')).toHaveCount(3);

    // Back: closes the menu, then leaves the editor for the album (A-RM-01 not regressed)
    await page.getByRole('button', { name: "Plus d'actions" }).click();
    await expect(menu).toBeVisible();
    await page.goBack();
    await expect(menu).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: /Mise en page/ })).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId('album-summary')).toBeVisible();
  });
});

const SCREENSHOTS = [
  'Screenshot_20240512-101010.png',
  '20240601_120000.png',
  'PANO_20240701_100000.jpg',
].map((name) => path.join(FIXTURES_DIR, '..', 'screenshots', name));

test.describe('Masquer (D-23, EV-22)', () => {
  test('E2E-J35-07 screen captures are hidden; photos hidden by hand come back; kept after reload and in the backup (TF-J35-08, 09)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.goto('./');
    await choosePhotos(page, [...fixturePhotos(6), ...SCREENSHOTS]);
    const tiles = page.locator('.tile__open');
    // TF-J35-08: the 2 captures are not in the gallery; the panorama (real photo) is
    await expect(tiles).toHaveCount(7);
    const summary = page.getByTestId('library-summary');
    await expect(summary).toContainText('7 photos');
    await expect(page.getByTestId('hidden-summary')).toHaveText(/2 captures masquées · Afficher/);

    // TF-J35-09: hide two photos by hand
    await tiles.nth(0).click();
    await tiles.nth(1).click();
    await page.getByRole('button', { name: 'Masquer', exact: true }).click();
    await expect(page.getByTestId('toast')).toContainText('2 photos masquées');
    await expect(tiles).toHaveCount(5);
    await expect(page.getByTestId('hidden-summary')).toContainText(
      '2 captures masquées · 2 photos masquées',
    );

    await page.getByRole('radio', { name: 'Photos masquées' }).click();
    await expect(tiles).toHaveCount(4);
    await tiles.nth(0).click();
    await page.getByRole('button', { name: 'Réafficher' }).click();
    await expect(tiles).toHaveCount(3);
    await page.getByRole('radio', { name: 'Toutes' }).click();
    await expect(tiles).toHaveCount(6);

    // Kept after a reload; nothing changed among Ambrea's copies
    await page.reload();
    await expect(page.locator('.tile__open')).toHaveCount(6);
    await page.getByRole('radio', { name: 'Photos masquées' }).click();
    await expect(page.locator('.tile__open')).toHaveCount(3);
    expect(await copiesInOpfs(page)).toBe(9);

    // And in the backup
    // EV-79: the copy of the albums now lives in « Mon compte »
    await page.getByTestId('account-button').click();
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Enregistrer une copie' }).click();
    const backup = JSON.parse(await readFile((await (await downloading).path())!, 'utf8')) as {
      visibility: Record<string, boolean>;
    };
    const values = Object.values(backup.visibility);
    expect(values.filter((v) => v)).toHaveLength(1);
    expect(values.filter((v) => !v)).toHaveLength(1);
  });
});

/** Synthetic photos of 2024, two taken in July – August and six at other times of the year */
function summerAndOthers(): { files: string[]; summer: string[] } {
  const all = readManifest().filter((e) => e.file.startsWith('2024/') && e.takenAt);
  const month = (e: { takenAt?: string | null }) => new Date(e.takenAt!).getUTCMonth();
  const summer = all.filter((e) => month(e) === 6 || month(e) === 7).slice(0, 2);
  const others = all.filter((e) => month(e) < 5 || month(e) > 8).slice(0, 6);
  const file = (e: { file: string }) => path.join(FIXTURES_DIR, e.file);
  return {
    files: [...summer, ...others].map(file),
    summer: summer.map((e) => path.basename(e.file)),
  };
}

async function favoriteFingerprints(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const open = indexedDB.open('albums-photo');
        open.onsuccess = () => {
          const request = open.result
            .transaction('favorites')
            .objectStore('favorites')
            .getAllKeys();
          request.onsuccess = () => {
            resolve(request.result as string[]);
            open.result.close();
          };
        };
      }),
  );
}

test.describe('Coups de cœur (D-19, EV-25)', () => {
  test('E2E-J35-08 heart in the large view and the selection; album of the summer favourites; full pages and cover (TF-J35-11 to 13)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { files, summer } = summerAndOthers();
    await page.goto('./');
    await choosePhotos(page, files);
    // TF-J35-11: no heart on the thumbnails
    await expect(page.locator('.tile__fav')).toHaveCount(0);
    const tile = (name: string) => page.locator(`.tile__open[aria-label^="${name}"]`);

    // In the large view
    // Entrée enlarges (a double-click low on the screen would land on the selection bar)
    await tile(summer[0]!).focus();
    await page.keyboard.press('Enter');
    const viewer = page.getByRole('dialog', { name: 'Photo en grand' });
    await viewer.getByRole('button', { name: /Coup de cœur/ }).click();
    await expect(viewer.getByRole('button', { name: /Coup de cœur/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await viewer.getByRole('button', { name: 'Fermer' }).click();

    // Three more from the selection bar: one of the summer, two from other months
    await tile(summer[1]!).click();
    const labels = await page
      .locator('.tile__open')
      .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''));
    const outside = labels.filter((l) => !summer.some((s) => l.startsWith(s))).slice(0, 2);
    for (const label of outside)
      await page.getByRole('button', { name: label, exact: true }).click();
    await page.getByRole('button', { name: /Coup de cœur/ }).click();
    await expect(page.getByTestId('toast')).toContainText('3 photos ajoutées à vos coups de cœur');
    await page.getByRole('radio', { name: 'Coups de cœur' }).click();
    await expect(page.locator('.tile__open')).toHaveCount(4);

    // TF-J35-12: an album « Été » with the favourites of July – August only
    await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
    await page.getByRole('button', { name: 'Créer un album' }).click();
    await page.getByLabel("Nom de l'album").fill('Été');
    await page.getByRole('button', { name: 'Créer', exact: true }).click();
    // D-31: the favourites of a period are now offered in « Ajouter des photos »
    await page.getByRole('button', { name: /Ouvrir l'album Été/ }).click();
    await page.getByRole('button', { name: 'Ajouter des photos' }).click();
    await page.getByLabel('Du mois de').selectOption('2024-07');
    // Only the months that hold photos are offered: the last one up to August
    const last = (
      await page
        .getByLabel('Au mois de')
        .locator('option')
        .evaluateAll((els) => els.map((el) => (el as HTMLOptionElement).value))
    )
      .filter((month) => month <= '2024-08')
      .pop()!;
    await page.getByLabel('Au mois de').selectOption(last);
    await expect(page.getByTestId('pick-favorites')).toContainText(
      '2 coups de cœur sur cette période',
    );
    await page.getByRole('button', { name: 'Ajouter mes coups de cœur sur la période' }).click();
    await page.getByRole('button', { name: 'Ajouter 2 photos' }).click();
    await expect(page.getByTestId('album-photo')).toHaveCount(2);
    for (const name of summer)
      await expect(
        page.getByTestId('album-photo').filter({ has: page.locator(`[aria-label^="${name}"]`) }),
      ).toHaveCount(1);

    // TF-J35-13: the automatic layout of an album of all 8 photos puts the favourites large
    await page.getByRole('navigation').getByRole('button', { name: 'Ma bibliothèque' }).click();
    await page.getByRole('radio', { name: 'Toutes' }).click();
    await albumWithPhotos(page, 'Tout', 8);
    await page.getByRole('button', { name: 'Mettre en page' }).click();
    await page.getByRole('button', { name: 'Placer les photos pour moi' }).click();
    const favorites = new Set(await favoriteFingerprints(page));
    expect(favorites.size).toBe(4);
    const layout = (await layoutInDb(page, 'Tout'))!;
    expect(favorites.has(layout.pages[0]!.slots[0]!.fingerprint)).toBe(true);
    const fullPages = layout.pages
      .filter((p) => p.template === 'single-full')
      .map((p) => p.slots[0]?.fingerprint);
    for (const fingerprint of favorites) {
      if (fingerprint === layout.pages[0]!.slots[0]!.fingerprint) continue;
      expect(fullPages).toContain(fingerprint);
    }
  });
});

test('E2E-J35-09 the start screen says why Ambrea exists and how to start; once photos are in, Ambrea opens on them (EV-76)', async ({
  page,
}) => {
  await page.goto('./');
  await expect(page.locator('.home__lead')).toContainText('souvenirs intemporels');
  await expect(page.getByRole('heading', { level: 2, name: 'Démarrer en 3 étapes' })).toBeVisible();
  await expect(page.locator('.home__steps li')).toHaveCount(3);
  // EV-88: the photos of the albums are also kept online (D-54)
  await expect(page.locator('.home__hint')).toHaveText(
    'Ambrea ne modifie jamais vos photos. Celles de vos albums sont aussi gardées en ligne, pour vous seul.',
  );
  await choosePhotos(page, fixturePhotos(2));
  // No « Accueil » any more: the library is the first screen (EV-76)
  await expect(page.getByRole('navigation').getByRole('button', { name: 'Accueil' })).toHaveCount(
    0,
  );
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Ma bibliothèque' })).toBeVisible();
});

test.describe('Clavier du téléphone (A-J35-06)', () => {
  test('E2E-J35-20 « Créer » stays in view when the keyboard leaves 360 px of screen', async ({
    page,
  }) => {
    await page.goto('./');
    const viewport = await page.locator('meta[name=viewport]').getAttribute('content');
    expect(viewport).toContain('interactive-widget=resizes-content');
    await page.getByRole('button', { name: 'Mes albums' }).first().click();
    await page.getByRole('button', { name: 'Créer un album' }).click();
    // The keyboard resizes the page (interactive-widget=resizes-content): a short screen
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 412, height: 360 });
    const dialog = page.getByRole('dialog', { name: 'Nouvel album' });
    await dialog.getByRole('textbox', { name: "Nom de l'album" }).fill('Clavier');
    await expect(dialog.getByRole('button', { name: 'Créer', exact: true })).toBeInViewport();
    await dialog.getByRole('button', { name: 'Créer', exact: true }).click();
    await expect(page.getByRole('button', { name: /Ouvrir l'album Clavier/ })).toBeVisible();
  });
});

test.describe('Téléphone étroit, 360 px (A-J35-07)', () => {
  test('E2E-J35-21 nothing is wider than a 360 px phone, editor toolbar included', async ({
    page,
  }) => {
    test.skip(!isPhone(page), 'Phone format only');
    await page.setViewportSize({ width: 360, height: 780 });
    await laidOutAlbum(page, 'Étroit', 4);
    const toolbar = page.getByRole('group', { name: 'Actions de mise en page' });
    const tops = await toolbar
      .locator(':scope > .button, :scope > .more-menu > .button')
      .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    const more = page.getByRole('button', { name: "Plus d'actions" });
    const box = await more.boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(360);
    for (const screen of ['editor', 'Mes albums', 'Ma bibliothèque']) {
      if (screen !== 'editor') await page.getByRole('button', { name: screen }).first().click();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, screen).toBeLessThanOrEqual(0);
    }
  });
});
