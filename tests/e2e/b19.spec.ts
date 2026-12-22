import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { signedOut } from './cloud-helpers';

test.use({ viewport: { width: 360, height: 740 } });

test('E2E-B19-01 the Google button: its official logo, from the app itself, and the colours it asks for (EV-126)', async ({
  page,
}) => {
  await signedOut(page);
  await page.goto('./');
  await page.getByTestId('welcome-signin-top').click();
  const button = page.getByTestId('signin-google');
  await expect(button).toHaveText('Continuer avec Google');
  const logo = button.locator('img');
  await expect.poll(() => logo.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBe(88);
  expect(new URL((await logo.getAttribute('src'))!, page.url()).host).toBe(
    new URL(page.url()).host,
  );
  const style = await button.evaluate((el) => {
    const { backgroundColor, borderTopColor, color } = getComputedStyle(el);
    return { backgroundColor, borderTopColor, color };
  });
  expect(style).toEqual({
    backgroundColor: 'rgb(255, 255, 255)',
    borderTopColor: 'rgb(116, 119, 117)',
    color: 'rgb(31, 31, 31)',
  });
  // On one line, even on a narrow phone
  expect((await button.boundingBox())!.height).toBeLessThan(64);
  const { violations } = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
  expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual([]);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/b19.png` });
});
