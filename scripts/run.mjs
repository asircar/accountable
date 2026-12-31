// The start of `npm test`, `npm run check`, `npm run check:quick` and
// `npm run check:commit`: runs each of their checks in turn and ends with a
// summary. A check that fails doesn't stop the ones after it, and the command
// fails if any of them failed.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exitCode, runChecks, runs, summary } from './suites.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { checks, wording } = runs(process.platform)[process.argv[2]];
const stop = { requested: false };
let current = null;

function say(message) {
  process.stdout.write(`${message}\n`);
}

// Ctrl+C reaches the running check as well, which stops it; this only keeps the
// next one from starting. A SIGTERM is sent to this process alone, so it's
// passed on.
process.on('SIGINT', () => {
  stop.requested = true;
});
process.on('SIGTERM', () => {
  stop.requested = true;
  current?.kill('SIGTERM');
});

const results = await runChecks(checks, {
  cwd: root,
  say,
  stop,
  onStart: (child) => {
    current = child;
  },
});
say(summary(results, wording));
process.exitCode = exitCode(results);
