import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/pages',
  outputDir: 'test-results-pages',
  workers: 1,
  timeout: 90000,
  use: {
    channel: 'chrome',
    baseURL: 'http://127.0.0.1:5380',
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'node scripts/preview-pages.mjs',
    url: 'http://127.0.0.1:5380/the-vegas-files/',
    reuseExistingServer: false,
  },
});
