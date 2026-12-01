import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  timeout: 90000,
  expect: { timeout: 12000 },
  use: {
    channel: 'chrome',
    actionTimeout: 10000,
    baseURL: 'http://127.0.0.1:5377',
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  },
  webServer: [
    {
      command: 'npm run dev -- --mode test-emulator --port 5377 --strictPort',
      url: 'http://127.0.0.1:5377',
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev:demo -- --port 5378 --strictPort',
      url: 'http://127.0.0.1:5378',
      reuseExistingServer: false,
    },
  ],
});
