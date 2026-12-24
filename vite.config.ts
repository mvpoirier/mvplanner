import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { offlineCopy } from './scripts/offlineCopy';
import pkg from './package.json' with { type: 'json' };

/** The website opens without internet. Set to false and release to remove the copy from every browser. */
const OFFLINE_COPY = true;

export default defineConfig({
  base: '/mvplanner/',
  plugins: [react(), tailwindcss(), offlineCopy(OFFLINE_COPY)],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
