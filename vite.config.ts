import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { pagesEntries } from './scripts/pages-entries';

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/the-vegas-files/' : '/',
  plugins: [react(), pagesEntries()],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
}));
