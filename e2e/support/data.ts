// The test database: resetting it to the sample data, and reading figures from
// the API to compare with what's on screen.

import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BACKEND_PORT } from './ports';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export function testDatabase(): string {
  const db = process.env.ACCOUNTABLE_E2E_DATABASE;
  if (!db) throw new Error('ACCOUNTABLE_E2E_DATABASE is not set; run the tests through Playwright.');
  return db;
}

/** Resets the test database to the sample data, or the large data set. */
export function resetData({ large = false }: { large?: boolean } = {}) {
  execFileSync('uv', ['run', '--no-sync', 'python', '-m', 'backend.app.seed', ...(large ? ['--large'] : [])], {
    cwd: ROOT,
    env: { ...process.env, ACCOUNTABLE_DATABASE: testDatabase() },
    stdio: 'pipe',
  });
}

/** Runs one of the salesperson's npm commands against the test database. */
export function npmRun(script: string) {
  return execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', script, '--silent'], {
    cwd: ROOT,
    env: { ...process.env, ACCOUNTABLE_DATABASE: testDatabase() },
    stdio: 'pipe',
    shell: process.platform === 'win32',
  }).toString();
}

export async function api<T = any>(pathAndQuery: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`http://127.0.0.1:${BACKEND_PORT}/api${pathAndQuery}`, {
    method: init.method ?? 'GET',
    headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  if (response.status === 204) return undefined as T;
  const json = await response.json();
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${pathAndQuery}: ${response.status} ${JSON.stringify(json)}`);
  return json as T;
}

/** Starts another copy of the app, the way npm run dev does, on other ports. */
export async function startApp(env: Record<string, string>, url: string): Promise<ChildProcess> {
  const child = spawn(process.execPath, ['scripts/dev.mjs'], {
    cwd: ROOT,
    env: { ...process.env, ACCOUNTABLE_OPEN_BROWSER: '0', ...env },
    stdio: 'pipe',
  });
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error('The second copy of the app stopped.');
    try {
      if ((await fetch(url)).ok) return child;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  child.kill('SIGTERM');
  throw new Error('The second copy of the app did not start.');
}

export async function stopApp(child: ChildProcess) {
  if (child.exitCode !== null) return;
  const exited = new Promise((resolve) => child.once('exit', resolve));
  child.kill('SIGTERM');
  await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 10_000))]);
}
