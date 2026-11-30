// The test suites behind `npm test` and the code that runs them, kept apart
// from scripts/test.mjs so they can be tested. Only what comes with Node.js is
// used here.

import { spawn } from 'node:child_process';
import { npmCommand } from './checks.mjs';

/** Every suite, in the order they run: the quick ones first. */
export function testSuites(platform) {
  const npm = npmCommand(platform);
  return [
    {
      name: 'Vitest',
      what: 'unit tests for the frontend and the scripts',
      command: npm.command,
      args: ['run', 'test', '-w', 'frontend', '--silent'],
      shell: npm.shell,
    },
    {
      name: 'pytest',
      what: 'unit tests for the backend',
      command: 'uv',
      args: ['run', 'pytest'],
      shell: false,
    },
    {
      name: 'Playwright',
      what: 'end-to-end tests in Google Chrome',
      command: npm.command,
      args: ['run', 'test', '-w', 'e2e', '--silent'],
      shell: npm.shell,
    },
  ];
}

/**
 * Runs each suite in turn and returns how each one went. A suite that fails
 * doesn't stop the ones after it, so one run shows everything that's broken.
 * Once `stop.requested` is set, as Ctrl+C does, no further suite starts.
 */
export async function runSuites(
  suites,
  { cwd, stdio = 'inherit', say = () => {}, stop = { requested: false }, onStart = () => {} } = {},
) {
  const results = [];
  for (const [i, suite] of suites.entries()) {
    if (stop.requested) {
      results.push({ name: suite.name, outcome: 'not run' });
      continue;
    }
    say(`\n${suite.name} (${i + 1} of ${suites.length}): ${suite.what}\n`);
    const started = Date.now();
    const ended = await runOne(suite, { cwd, stdio, onStart });
    results.push({ name: suite.name, ...ended, seconds: (Date.now() - started) / 1000 });
  }
  return results;
}

function runOne(suite, { cwd, stdio, onStart }) {
  return new Promise((resolve) => {
    const child = spawn(suite.command, suite.args, { cwd, stdio, shell: suite.shell });
    onStart(child);
    child.on('error', (error) => resolve({ outcome: 'failed', reason: `couldn't start: ${error.message}` }));
    child.on('exit', (code, signal) => {
      if (code === 0) resolve({ outcome: 'passed' });
      else resolve({ outcome: 'failed', reason: signal ? `stopped by ${signal}` : `exit code ${code}` });
    });
  });
}

/** 0 when every suite ran and passed, otherwise 1. */
export function exitCode(results) {
  return results.length > 0 && results.every((r) => r.outcome === 'passed') ? 0 : 1;
}

/** The lines printed at the end of the run. */
export function summary(results) {
  const width = Math.max(...results.map((r) => r.name.length));
  const lines = ['', 'Test results:'];
  for (const r of results) {
    const outcome = r.reason ? `${r.outcome} (${r.reason})` : r.outcome;
    const time = r.seconds === undefined ? '' : `, ${duration(r.seconds)}`;
    lines.push(`  ${r.name.padEnd(width)}  ${outcome}${time}`);
  }
  lines.push('');
  const failed = results.filter((r) => r.outcome === 'failed').map((r) => r.name);
  const notRun = results.filter((r) => r.outcome === 'not run').map((r) => r.name);
  if (failed.length === 0 && notRun.length === 0) {
    lines.push(`All ${results.length} test suites passed.`);
  } else {
    if (failed.length) lines.push(`${list(failed)} failed. The output above says which tests and why.`);
    if (notRun.length) lines.push(`${list(notRun)} didn't run, because the run was stopped.`);
  }
  return lines.join('\n');
}

function duration(seconds) {
  if (seconds < 60) return `${seconds.toFixed(1)} s`;
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)} min ${whole % 60} s`;
}

function list(names) {
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}
