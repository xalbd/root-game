import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';
import { PORT, stateDir, urlOf, wranglerDev } from './server.ts';

/** Some containers come with a browser of their own. Elsewhere, `playwright install chromium` provides one. */
const PREINSTALLED = '/opt/pw-browsers/chromium';

/** WebKit is what Safari is made of. */
const BROWSERS = {
  chromium: devices['Desktop Chrome'],
  firefox: devices['Desktop Firefox'],
  webkit: devices['Desktop Safari'],
};
const browser = (process.env.E2E_BROWSER ?? 'chromium') as keyof typeof BROWSERS;
if (!BROWSERS[browser]) throw new Error(`E2E_BROWSER must be one of ${Object.keys(BROWSERS).join(', ')}`);

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // A test that only passes the second time has found something.
  retries: 0,
  // Drawing without a graphics card is slow in WebKit, and GitHub's machines differ by half. A step that hangs fails sooner.
  timeout: browser === 'webkit' ? 120_000 : 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...BROWSERS[browser],
    browserName: browser,
    baseURL: urlOf(PORT),
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    actionTimeout: 15_000,
    trace: 'off',
    screenshot: 'only-on-failure',
    launchOptions: browser === 'chromium' && existsSync(PREINSTALLED) ? { executablePath: PREINSTALLED } : {},
  },
  // The real thing: the built client, served by the Worker itself.
  webServer: {
    ...wranglerDev(PORT, stateDir('shared')),
    url: urlOf(PORT),
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
