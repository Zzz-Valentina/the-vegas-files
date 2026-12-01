import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/demo',
  outputDir: 'test-results-demo',
  workers: 1,
  timeout: 90000,
  use: {
    channel: 'chrome',
    baseURL: 'http://127.0.0.1:5380',
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'npm run dev:demo -- --port 5380 --strictPort',
    url: 'http://127.0.0.1:5380/',
    reuseExistingServer: false,
  },
});
