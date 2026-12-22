import { expect, type Locator, type Page } from '@playwright/test';

/** Creates an album and fills it with the first `count` photos of the library. */
export async function albumWithPhotos(page: Page, title: string, count: number): Promise<void> {
  await page.getByRole('navigation').getByRole('button', { name: 'Mes albums' }).click();
  await page.getByRole('button', { name: 'Créer un album' }).click();
  await page.getByLabel("Nom de l'album").fill(title);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: new RegExp(`Ouvrir l'album ${title}`) }).click();
  await page.getByRole('button', { name: 'Ajouter des photos' }).click();
  const tiles = page.locator('.tile__open');
  for (let i = 0; i < count; i++) await tiles.nth(i).click();
  await page.getByRole('button', { name: `Ajouter ${count} photos` }).click();
  await expect(page.getByTestId('album-photo')).toHaveCount(count);
}

export async function layoutInDb(page: Page, title: string) {
  return page.evaluate(
    (name) =>
      new Promise<
        | {
            pages: {
              template: string;
              slots: ({
                fingerprint: string;
                crop: { zoom: number; x: number; y: number };
              } | null)[];
              texts: (string | null)[];
            }[];
            back?: { slots: ({ fingerprint: string } | null)[]; texts: (string | null)[] };
          }
        | undefined
      >((resolve) => {
        const open = indexedDB.open('albums-photo');
        open.onsuccess = () => {
          const request = open.result.transaction('albums').objectStore('albums').getAll();
          request.onsuccess = () => {
            const albums = request.result as { title: string; layout?: never }[];
            resolve(albums.find((a) => a.title === name)?.layout);
            open.result.close();
          };
        };
      }),
    title,
  );
}

/**
 * Opens « Imprimer ou partager » (step by step, D-98) up to the choice of what to get: through
 * the places to check, when there are some.
 */
export async function openExport(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Imprimer ou partager', exact: true }).click();
  const dialog = page.getByTestId('export-dialog');
  await expect(dialog).toBeVisible();
  const next = dialog.getByRole('button', { name: 'Continuer', exact: true });
  if (await next.isVisible()) await next.click();
  await expect(dialog.getByRole('radio', { name: /Un livre imprimé/ })).toBeVisible();
  return dialog;
}

/** On a phone, pages are seen two by two (EV-124): opens the pair starting at page `first` large */
export async function openPages(page: Page, first: number): Promise<void> {
  await page
    .getByRole('button', { name: `Ouvrir les pages ${first} et ${first + 1}`, exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: `Supprimer les pages ${first} et ${first + 1}` }),
  ).toBeVisible();
}
