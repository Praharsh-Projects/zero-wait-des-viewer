import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  timeout: 30_000,
  use: {
    baseURL: 'http://127.0.0.1:4173/zero-wait-des-viewer/',
    browserName: 'chromium',
    headless: true,
    launchOptions: process.env.CI ? {} : {
      executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    }
  },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173/zero-wait-des-viewer/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
});
