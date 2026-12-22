/* global document, visualViewport, innerHeight -- code run in the page by Playwright */
// EV-43 – Contrôle « conditions réelles » sur le téléphone du banc (Galaxy S20, D-36), à chaque mise
// en ligne. Pilote le Chrome du téléphone par le pilote du banc (adb + CDP) :
//
//   node ~/ambrea-lab/tel.mjs scripts/recette/s20-conditions-reelles.mjs [version attendue]
//
// Vérifie : version en ligne ; pour chaque écran, rien de plus large que l'écran, rechargement qui
// garde l'écran, touche Retour qui reste dans Ambrea ; rotation en paysage ; grand texte 130 % et
// 150 % ; clavier ouvert dans « Nouvel album ». Rend un JSON { cas: OK | KO (détail) }.
// Aucun album, aucune photo n'est créé ni supprimé.
import { execSync } from 'node:child_process';

const SITE = 'https://richardburguin-sketch.github.io/ambrea/';
const adb = (command) => execSync(`adb shell ${command}`).toString().trim();
const wait = (page, ms) => page.waitForTimeout(ms);
const overflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** Opens a screen from the main navigation (programmatic click: the bar may be folded away) */
const go = async (page, screen) => {
  await page
    .getByRole('navigation')
    .getByRole('button', { name: screen })
    .evaluate((button) => button.click());
  await page.waitForTimeout(800);
};
const heading = (page) =>
  page
    .locator('h1')
    .first()
    .innerText()
    .catch(() => '');

/** Top of the page on the phone screen, in screen pixels (Chrome's address bar may be shown) */
function contentTop() {
  execSync('adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1');
  const xml = execSync('adb exec-out cat /sdcard/ui.xml').toString();
  execSync('adb shell rm -f /sdcard/ui.xml');
  const bar = xml.match(
    /resource-id="com\.android\.chrome:id\/control_container"[^>]*bounds="\[\d+,(\d+)\]\[\d+,(\d+)\]"/,
  );
  if (bar && +bar[2] > +bar[1] + 20) return +bar[2];
  const view = xml.match(
    /resource-id="com\.android\.chrome:id\/compositor_view_holder"[^>]*bounds="\[\d+,(\d+)\]/,
  );
  return view ? +view[1] : 0;
}

/** A real touch of the phone screen on an element (opens the keyboard on a field) */
async function touch(page, locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(600);
  const box = await locator.boundingBox();
  const [offsetX, offsetY, width] = await page.evaluate(() => [
    visualViewport.offsetLeft,
    visualViewport.offsetTop,
    visualViewport.width,
  ]);
  // The resolution in use (« Override size », FHD+ on the S20), which `input tap` follows
  const sizes = execSync('adb shell wm size').toString();
  const screenWidth = +(sizes.match(/Override size: (\d+)x/) ?? sizes.match(/(\d+)x\d+/))[1];
  const factor = screenWidth / width;
  const x = Math.round((box.x - offsetX + box.width / 2) * factor);
  const y = Math.round((box.y - offsetY + box.height / 2) * factor) + contentTop();
  adb(`input tap ${x} ${y}`);
  await page.waitForTimeout(1200);
}

export default async ({ ctx }) => {
  // A fresh tab, with Chrome in front: the « back » key goes to it, with a clean history
  adb('am start -n com.android.chrome/com.google.android.apps.chrome.Main');
  const page = await ctx.newPage();
  await page.bringToFront();
  const expected = process.argv[3];
  const results = {};
  const check = (name, ok, detail = '') => {
    results[name] = ok ? 'OK' : `KO${detail ? ` (${detail})` : ''}`;
  };
  try {
    await run(page, expected, check);
  } catch (error) {
    check('déroulé', false, String(error.message).split('\n')[0]);
  }
  await page.close().catch(() => undefined);
  const ko = Object.values(results).filter((r) => r.startsWith('KO')).length;
  return { resultat: ko ? `${ko} KO` : 'tout OK', ...results };
};

async function run(page, expected, check) {
  await page.goto(SITE);
  await page.reload();
  await wait(page, 2500);
  // The version line is hidden on a phone (RESP-03): read its text without waiting for it
  const footer = await page
    .locator('footer')
    .first()
    .textContent({ timeout: 3000 })
    .catch(() => '');
  check('version', !expected || footer.includes(expected), footer.trim());

  // « Retour » from « Mes albums » comes back to « Ma bibliothèque », inside Ambrea (first, in the
  // fresh tab: after a reload the history holds the earlier screens too)
  await go(page, 'Ma bibliothèque');
  await go(page, 'Mes albums');
  adb('input keyevent KEYCODE_BACK');
  await wait(page, 1200);
  check(
    'Retour – un écran',
    page.url().startsWith(SITE) && (await heading(page)) === 'Ma bibliothèque',
    `${page.url()} – ${await heading(page)}`,
  );

  for (const screen of ['Ma bibliothèque', 'Mes albums']) {
    await go(page, screen);
    await wait(page, 400);
    const before = await heading(page);
    const wide = await overflow(page);
    check(`${screen} – largeur 360 px`, wide <= 0, `${wide} px de trop`);
    await page.reload();
    await wait(page, 2500);
    check(`${screen} – rechargement`, (await heading(page)) === before, before);
  }

  // Landscape
  const autoRotate = adb('settings get system accelerometer_rotation');
  const rotation = adb('settings get system user_rotation');
  try {
    adb('settings put system accelerometer_rotation 0');
    adb('settings put system user_rotation 1');
    await wait(page, 2500);
    const wide = await overflow(page);
    check('Paysage – largeur', wide <= 0, `${wide} px de trop`);
  } finally {
    adb(`settings put system user_rotation ${/^[0-3]$/.test(rotation) ? rotation : 0}`);
    adb(`settings put system accelerometer_rotation ${autoRotate === '1' ? 1 : 0}`);
    await wait(page, 2000);
  }

  // Large text: Chrome's « Taille du texte » scales the page text; simulated on the root font size
  for (const scale of [130, 150]) {
    await page.evaluate((s) => (document.documentElement.style.fontSize = `${s}%`), scale);
    for (const screen of ['Ma bibliothèque', 'Mes albums']) {
      await go(page, screen);
      const wide = await overflow(page);
      check(`Grand texte ${scale} % – ${screen}`, wide <= 0, `${wide} px de trop`);
    }
  }
  await page.evaluate(() => (document.documentElement.style.fontSize = ''));

  // Keyboard open in « Nouvel album »: « Créer » stays in view; « Retour » closes the window
  await go(page, 'Mes albums');
  await page
    .getByRole('button', { name: 'Créer un album' })
    .evaluate((button) => button.click(), undefined, { timeout: 5000 });
  const field = page.getByRole('textbox', { name: "Nom de l'album" });
  await touch(page, field);
  await wait(page, 800);
  const create = page.getByRole('dialog').getByRole('button', { name: 'Créer', exact: true });
  const box = await create.boundingBox();
  const height = await page.evaluate(() => visualViewport?.height ?? innerHeight);
  check('Clavier – « Créer » visible', Boolean(box) && box.y + box.height <= height + 1);
  adb('input keyevent KEYCODE_BACK'); // closes the keyboard
  await wait(page, 800);
  if (await page.getByRole('dialog').count()) adb('input keyevent KEYCODE_BACK');
  await wait(page, 1000);
  check('Clavier – Retour ferme la fenêtre', (await page.getByRole('dialog').count()) === 0);
}
