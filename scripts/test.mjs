// npm test: runs every test suite in turn (Vitest, then pytest, then
// Playwright) and ends with a summary. A suite that fails doesn't stop the ones
// after it, and npm test fails if any of them failed.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exitCode, runSuites, summary, testSuites } from './suites.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stop = { requested: false };
let current = null;

function say(message) {
  process.stdout.write(`${message}\n`);
}

// Ctrl+C reaches the running suite as well, which stops it; this only keeps the
// next one from starting. A SIGTERM is sent to this process alone, so it's
// passed on.
process.on('SIGINT', () => {
  stop.requested = true;
});
process.on('SIGTERM', () => {
  stop.requested = true;
  current?.kill('SIGTERM');
});

const results = await runSuites(testSuites(process.platform), {
  cwd: root,
  say,
  stop,
  onStart: (child) => {
    current = child;
  },
});
say(summary(results));
process.exitCode = exitCode(results);
