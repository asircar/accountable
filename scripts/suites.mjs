// The checks behind `npm run check`, `npm run check:quick`, `npm run check:commit`
// and `npm test`, and the code that runs them, kept apart from scripts/run.mjs so
// they can be tested.
// Only what comes with Node.js is used here.

import { spawn } from 'node:child_process';
import { npmCommand } from './checks.mjs';

const TEST_WORDING = {
  title: 'Test results:',
  noun: 'test suites',
  onFailure: 'The output above says which tests and why.',
};
const CHECK_WORDING = { title: 'Check results:', noun: 'checks', onFailure: 'The output above says why.' };

// The formatting is left out because lefthook.yml fixes it first, and the tests
// because a commit should be quick.
const COMMIT_CHECKS = ['ESLint', 'tsc', 'ruff check', 'ty', 'gitleaks staged'];

/** What each npm script runs, all taken from the same lists so they can't drift apart. */
export function runs(platform) {
  const suites = testSuites(platform);
  const checks = [...staticChecks(platform), ...suites];
  return {
    test: { checks: suites, wording: TEST_WORDING },
    check: { checks, wording: CHECK_WORDING },
    'check:quick': { checks: checks.filter((c) => c.name !== 'Playwright'), wording: CHECK_WORDING },
    'check:commit': { checks: checks.filter((c) => COMMIT_CHECKS.includes(c.name)), wording: CHECK_WORDING },
  };
}

/** The checks that read the code without running it. */
function staticChecks(platform) {
  const npm = npmCommand(platform);
  const npmTool = (...args) => ({ command: npm.command, args: ['exec', '--no', '--', ...args], shell: npm.shell });
  const uvTool = (...args) => ({ command: 'uv', args: ['run', ...args], shell: false });
  const gitleaks = (...args) => ({
    command: 'gitleaks',
    args: [...args, '--redact', '--verbose', '--no-banner', '.'],
    shell: false,
    ifMissing: gitleaksMissingMessage(platform),
  });
  return [
    { name: 'Prettier', what: 'formatting of the frontend', ...npmTool('prettier', '--check', 'frontend') },
    {
      name: 'ESLint',
      what: 'lint rules and complexity for the frontend',
      ...npmTool('eslint', 'frontend', '--max-warnings', '0'),
    },
    {
      name: 'tsc',
      what: 'types in the frontend',
      command: npm.command,
      args: ['run', 'typecheck', '-w', 'frontend', '--silent'],
      shell: npm.shell,
    },
    { name: 'ruff format', what: 'formatting of the backend', ...uvTool('ruff', 'format', '--check', 'backend') },
    { name: 'ruff check', what: 'lint rules and complexity for the backend', ...uvTool('ruff', 'check', 'backend') },
    { name: 'ty', what: 'types in the backend', ...uvTool('ty', 'check', 'backend') },
    {
      name: 'gitleaks history',
      what: 'secrets in the git history of every branch',
      // Without --diff-merges, git leaves out what a merge commit itself changed.
      ...gitleaks('git', '--log-opts=--all --diff-merges=first-parent'),
    },
    {
      name: 'gitleaks staged',
      what: 'secrets in what is staged for the next commit, .env included',
      ...gitleaks('git', '--staged'),
    },
    {
      name: 'gitleaks files',
      what: 'secrets in the files on disk, except .env',
      ...gitleaks('dir', '--config', 'gitleaks-files.toml'),
    },
  ];
}

/** Every test suite, in the order they run: the quick ones first. */
function testSuites(platform) {
  const npm = npmCommand(platform);
  return [
    {
      name: 'Vitest',
      what: 'unit tests for the frontend and the scripts, with coverage of the frontend',
      command: npm.command,
      args: ['run', 'test', '-w', 'frontend', '--silent', '--', '--coverage'],
      shell: npm.shell,
    },
    {
      name: 'pytest',
      what: 'unit tests for the backend, with coverage',
      command: 'uv',
      args: ['run', 'pytest', '--cov'],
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

const GITLEAKS_INSTALL = {
  darwin: 'run brew install gitleaks',
  win32: 'run winget install Gitleaks.Gitleaks',
};

/** The message to show when gitleaks can't be found. */
function gitleaksMissingMessage(platform) {
  const install = GITLEAKS_INSTALL[platform] ?? 'download it from https://github.com/gitleaks/gitleaks/releases';
  return `gitleaks, which looks for secrets, isn't installed on this computer. To install it, ${install}.`;
}

/**
 * Runs each check in turn and returns how each one went. A check that fails
 * doesn't stop the ones after it, so one run shows everything that's broken.
 * Once `stop.requested` is set, as Ctrl+C does, no further check starts.
 */
export async function runChecks(
  checks,
  { cwd, stdio = 'inherit', say = () => {}, stop = { requested: false }, onStart = () => {} } = {},
) {
  const results = [];
  for (const [i, check] of checks.entries()) {
    if (stop.requested) {
      results.push({ name: check.name, outcome: 'not run' });
      continue;
    }
    say(`\n${check.name} (${i + 1} of ${checks.length}): ${check.what}\n`);
    const started = Date.now();
    const ended = await runOne(check, { cwd, stdio, onStart });
    if (ended.missing && check.ifMissing) say(check.ifMissing);
    results.push({
      name: check.name,
      outcome: ended.outcome,
      reason: ended.reason,
      seconds: (Date.now() - started) / 1000,
    });
  }
  return results;
}

function runOne(check, { cwd, stdio, onStart }) {
  return new Promise((resolve) => {
    const child = spawn(check.command, check.args, { cwd, stdio, shell: check.shell });
    onStart(child);
    child.on('error', (error) =>
      resolve({
        outcome: 'failed',
        reason: `couldn't start: ${error.message}`,
        missing: error.code === 'ENOENT',
      }),
    );
    child.on('exit', (code, signal) => {
      if (code === 0) resolve({ outcome: 'passed' });
      else resolve({ outcome: 'failed', reason: signal ? `stopped by ${signal}` : `exit code ${code}` });
    });
  });
}

/** 0 when every check ran and passed, otherwise 1. */
export function exitCode(results) {
  return results.length > 0 && results.every((r) => r.outcome === 'passed') ? 0 : 1;
}

/** The lines printed at the end of the run. */
export function summary(results, { title, noun, onFailure }) {
  const width = Math.max(...results.map((r) => r.name.length));
  const lines = ['', title];
  for (const r of results) {
    const outcome = r.reason ? `${r.outcome} (${r.reason})` : r.outcome;
    const time = r.seconds === undefined ? '' : `, ${duration(r.seconds)}`;
    lines.push(`  ${r.name.padEnd(width)}  ${outcome}${time}`);
  }
  lines.push('');
  const failed = results.filter((r) => r.outcome === 'failed').map((r) => r.name);
  const notRun = results.filter((r) => r.outcome === 'not run').map((r) => r.name);
  if (failed.length === 0 && notRun.length === 0) {
    lines.push(`All ${results.length} ${noun} passed.`);
  } else {
    if (failed.length) lines.push(`${list(failed)} failed. ${onFailure}`);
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
