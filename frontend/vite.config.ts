import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// scripts/dev.mjs sets these. The end-to-end tests use other ports, so they can
// run while npm run dev is running.
const backendPort = Number(process.env.ACCOUNTABLE_BACKEND_PORT ?? 8000);
const frontendPort = Number(process.env.ACCOUNTABLE_FRONTEND_PORT ?? 5173);

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: frontendPort,
    strictPort: true,
    proxy: {
      '/api': { target: `http://127.0.0.1:${backendPort}` },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}', '../scripts/**/*.test.mjs'],
    setupFiles: ['tests/setup.ts'],
    env: { TZ: 'America/Los_Angeles' },
    // An it.only left in by mistake would skip the rest of its file, so it
    // fails the run instead.
    allowOnly: false,
    // Long enough for a busy computer. The default is 5 seconds.
    testTimeout: 20_000,
    // npm test and npm run check turn coverage on. Running one test file doesn't.
    coverage: {
      include: ['src/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'],
      reporter: [['text', { skipFull: true }]],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
