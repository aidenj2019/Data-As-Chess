import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Relative asset paths so the built site also works from a sub-path (e.g. GitHub Pages).
  base: './',
  test: {
    // Core codec tests run in plain Node; the UI test opts into jsdom itself.
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    testTimeout: 30_000,
  },
});
