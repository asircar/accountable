import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import { BACKEND_PORT, FRONTEND_PORT } from './support/ports';

// The tests start the app with the same command the salesperson uses,
// scripts/dev.mjs, on their own ports and with their own database in a
// temporary folder, so they never touch data/accountable.db. The workers
// inherit the database path from the main process.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (!process.env.ACCOUNTABLE_E2E_DATABASE) {
  const dir = path.join(tmpdir(), `accountable-e2e-${Date.now()}`);
  mkdirSync(dir, { recursive: true });
  process.env.ACCOUNTABLE_E2E_DATABASE = path.join(dir, 'accountable.db');
}

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  // A test.only left in by mistake would run that test alone and pass, so it
  // fails the run instead.
  forbidOnly: true,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // GitHub sets CI. The workflow uploads the HTML report when a run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${FRONTEND_PORT}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/dev.mjs',
    cwd: root,
    url: `http://127.0.0.1:${FRONTEND_PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: 'ignore',
    stderr: 'pipe',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    env: {
      ACCOUNTABLE_DATABASE: process.env.ACCOUNTABLE_E2E_DATABASE,
      ACCOUNTABLE_BACKEND_PORT: String(BACKEND_PORT),
      ACCOUNTABLE_FRONTEND_PORT: String(FRONTEND_PORT),
      ACCOUNTABLE_OPEN_BROWSER: '0',
    },
  },
});
