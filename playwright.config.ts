import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173/ambrea/',
    // Primary user is French-speaking; CT-02 overrides it with an English browser
    locale: 'fr-FR',
    // Disables CSS transitions (see styles.css) so accessibility checks never see a mid-animation state
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      testDir: './tests/e2e',
      testIgnore: /responsive\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        // Optional: reuse a locally installed Chrome (set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH)
        launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
          ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
          : {},
      },
    },
    // EV-10: tablet (landscape and portrait) and phone formats, Chromium emulation
    ...(
      [
        ['tablet', { width: 1024, height: 768 }],
        ['tablet-portrait', { width: 768, height: 1024 }],
        // 412 × 915 (Pixel 7): Chrome refuses the file chooser below 400 px, which the tests use
        ['phone', { width: 412, height: 915 }],
      ] as const
    ).map(([name, viewport]) => ({
      name,
      testDir: './tests/e2e',
      // J3.5 is phone first (D-17): its scenarios run on the phone as well as on the PC
      testMatch:
        name === 'phone' ? /(responsive|j35(-recette)?)\.spec\.ts/ : /responsive\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport,
        hasTouch: true,
        launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
          ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
          : {},
      },
    })),
    {
      // PERF-01 to PERF-04: run with `npm run perf`, outside `npm run verify`
      name: 'perf',
      testDir: './tests/perf',
      testMatch: /.*\.perf\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
          ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
          : {},
      },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    // The tests open Ambrea as if signed in (src/app/access.ts, D-53); env works on Windows too.
    // The e-mail code is tested though not published yet (D-61, src/cloud/SignInDialog.tsx)
    env: { VITE_E2E_GUEST: '1', VITE_EMAIL_CODE: '1' },
    url: 'http://localhost:4173/ambrea/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
