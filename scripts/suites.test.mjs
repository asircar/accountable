// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findOnPath } from './checks.mjs';
import { exitCode, runChecks, runs, summary } from './suites.mjs';

// Checks made of tiny Node.js programs, so the runner can be tested without
// running the real ones.
function fakeCheck(name, code) {
  return { name, what: `exits with ${code}`, command: process.execPath, args: ['-e', `process.exit(${code})`], shell: false };
}

describe('what each command runs', () => {
  it('npm test runs Vitest, then pytest, then Playwright, the unit tests with coverage', () => {
    const { checks } = runs('darwin').test;
    expect(checks.map((c) => c.name)).toEqual(['Vitest', 'pytest', 'Playwright']);
    expect(checks.map((c) => [c.command, ...c.args].join(' '))).toEqual([
      'npm run test -w frontend --silent -- --coverage',
      'uv run pytest --cov',
      'npm run test -w e2e --silent',
    ]);
    expect(checks.every((c) => c.shell === false)).toBe(true);
  });

  it('npm run check runs the static checks, then everything npm test runs', () => {
    const { test, check } = runs('darwin');
    expect(check.checks.map((c) => c.name)).toEqual([
      'Prettier',
      'ESLint',
      'tsc',
      'ruff format',
      'ruff check',
      'ty',
      'gitleaks history',
      'gitleaks staged',
      'gitleaks files',
      'Vitest',
      'pytest',
      'Playwright',
    ]);
    expect(check.checks.slice(-3)).toEqual(test.checks);
  });

  it('npm run check:quick leaves out only Playwright', () => {
    const { check, 'check:quick': quick } = runs('darwin');
    expect(quick.checks).toEqual(check.checks.filter((c) => c.name !== 'Playwright'));
    expect(quick.checks).toHaveLength(check.checks.length - 1);
  });

  it('npm run check:commit runs lint, types and the scan of what is staged, but no tests', () => {
    const { check, 'check:commit': commit } = runs('darwin');
    expect(commit.checks.map((c) => c.name)).toEqual(['ESLint', 'tsc', 'ruff check', 'ty', 'gitleaks staged']);
    expect(check.checks).toEqual(expect.arrayContaining(commit.checks));
  });

  it('starts npm through a shell on Windows, and nothing else', () => {
    const { checks } = runs('win32').check;
    expect(checks.filter((c) => c.shell).every((c) => c.command === 'npm')).toBe(true);
    expect(checks.filter((c) => c.command === 'npm').every((c) => c.shell)).toBe(true);
  });
});

describe('running the checks', () => {
  it('keeps going after a check fails, and fails the run', async () => {
    const results = await runChecks([fakeCheck('first', 1), fakeCheck('second', 0), fakeCheck('third', 2)], { stdio: 'ignore' });
    expect(results.map((r) => [r.name, r.outcome, r.reason])).toEqual([
      ['first', 'failed', 'exit code 1'],
      ['second', 'passed', undefined],
      ['third', 'failed', 'exit code 2'],
    ]);
    expect(exitCode(results)).toBe(1);
  });

  it('passes the run only when every check passes', async () => {
    const results = await runChecks([fakeCheck('first', 0), fakeCheck('second', 0)], { stdio: 'ignore' });
    expect(results.map((r) => r.outcome)).toEqual(['passed', 'passed']);
    expect(exitCode(results)).toBe(0);
  });

  it('counts a program that can\'t be found as a failure', async () => {
    const missing = { name: 'missing', what: 'nothing', command: 'accountable-no-such-program', args: [], shell: false };
    const results = await runChecks([missing, fakeCheck('after', 0)], { stdio: 'ignore' });
    expect(results[0].outcome).toBe('failed');
    expect(results[0].reason).toMatch(/^couldn't start: .*ENOENT/);
    expect(results[1].outcome).toBe('passed');
    expect(exitCode(results)).toBe(1);
  });

  it('says how to install a program that is missing', async () => {
    const said = [];
    const missing = {
      name: 'missing',
      what: 'nothing',
      command: 'accountable-no-such-program',
      args: [],
      shell: false,
      ifMissing: 'To install it, do this.',
    };
    await runChecks([missing], { stdio: 'ignore', say: (m) => said.push(m) });
    expect(said.at(-1)).toBe('To install it, do this.');
  });

  it("doesn't talk about installing a program that ran and failed", async () => {
    const said = [];
    const failing = { ...fakeCheck('first', 1), ifMissing: 'To install it, do this.' };
    await runChecks([failing], { stdio: 'ignore', say: (m) => said.push(m) });
    expect(said).toEqual(['\nfirst (1 of 1): exits with 1\n']);
  });

  it('starts no further check once stopped, and fails the run', async () => {
    const stop = { requested: false };
    const results = await runChecks([fakeCheck('first', 0), fakeCheck('second', 0), fakeCheck('third', 0)], {
      stdio: 'ignore',
      stop,
      onStart: () => {
        stop.requested = true;
      },
    });
    expect(results.map((r) => r.outcome)).toEqual(['passed', 'not run', 'not run']);
    expect(exitCode(results)).toBe(1);
  });

  it('fails a run with no checks', () => {
    expect(exitCode([])).toBe(1);
  });

  it('says which check is starting', async () => {
    const said = [];
    await runChecks([fakeCheck('first', 0), fakeCheck('second', 0)], { stdio: 'ignore', say: (m) => said.push(m) });
    expect(said).toEqual(['\nfirst (1 of 2): exits with 0\n', '\nsecond (2 of 2): exits with 0\n']);
  });
});

describe('gitleaks', () => {
  it.each([
    ['darwin', 'brew install gitleaks'],
    ['win32', 'winget install Gitleaks.Gitleaks'],
    ['linux', 'https://github.com/gitleaks/gitleaks/releases'],
  ])('says how to install it on %s', (platform, how) => {
    const messages = runs(platform)
      .check.checks.filter((c) => c.command === 'gitleaks')
      .map((c) => c.ifMissing);
    expect(messages).toHaveLength(3);
    for (const message of messages) expect(message).toContain(how);
  });
});

// These run gitleaks itself on a throwaway repo, so they need it installed.
// Without it, npm run check fails anyway.
describe.skipIf(!findOnPath('gitleaks', process.env, process.platform))('where secrets may be', () => {
  // Put together here, so gitleaks doesn't find a secret in this file.
  const secret = `GITHUB_TOKEN=${'ghp_'}${'x7Kq2mVt9ZbR4nLw8YcJ5hPd3FgS6aTe1UoB'}\n`;
  let repo;

  beforeEach(() => {
    repo = mkdtempSync(path.join(tmpdir(), 'accountable-gitleaks-'));
    const config = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'gitleaks-files.toml');
    copyFileSync(config, path.join(repo, 'gitleaks-files.toml'));
    git('init', '--quiet');
  });
  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  function git(...args) {
    execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: repo });
  }

  async function outcome(name) {
    const checks = runs(process.platform).check.checks.filter((c) => c.name === name);
    const [result] = await runChecks(checks, { cwd: repo, stdio: 'ignore' });
    return result.outcome;
  }

  it('in .env on disk, at the root of the repo', async () => {
    writeFileSync(path.join(repo, '.env'), secret);
    expect(await outcome('gitleaks files')).toBe('passed');
    expect(await outcome('gitleaks staged')).toBe('passed');
  });

  it.each(['.env.local', 'backend/.env', 'notes.txt'])('not in any other file: %s fails', async (file) => {
    mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    writeFileSync(path.join(repo, file), secret);
    expect(await outcome('gitleaks files')).toBe('failed');
  });

  it('not in .env once it is staged for a commit', async () => {
    writeFileSync(path.join(repo, '.env'), secret);
    git('add', '--force', '.env');
    expect(await outcome('gitleaks staged')).toBe('failed');
  });

  it('not in .env once committed, even on another branch and since deleted', async () => {
    git('commit', '--quiet', '--allow-empty', '-m', 'Start');
    expect(await outcome('gitleaks history')).toBe('passed');
    git('checkout', '--quiet', '-b', 'other');
    writeFileSync(path.join(repo, '.env'), secret);
    git('add', '.env');
    git('commit', '--quiet', '-m', 'Add .env');
    git('rm', '--quiet', '.env');
    git('commit', '--quiet', '-m', 'Delete .env');
    git('checkout', '--quiet', '-');
    expect(await outcome('gitleaks history')).toBe('failed');
  });

  it('not in a file added while merging, even if since deleted', async () => {
    git('commit', '--quiet', '--allow-empty', '-m', 'Start');
    git('checkout', '--quiet', '-b', 'other');
    git('commit', '--quiet', '--allow-empty', '-m', 'Work on the other branch');
    git('checkout', '--quiet', '-');
    git('merge', '--quiet', '--no-ff', '--no-commit', 'other');
    writeFileSync(path.join(repo, 'notes.txt'), secret);
    git('add', 'notes.txt');
    git('commit', '--quiet', '-m', 'Merge the other branch');
    git('rm', '--quiet', 'notes.txt');
    git('commit', '--quiet', '-m', 'Delete the notes');
    expect(await outcome('gitleaks history')).toBe('failed');
  });
});

describe('the summary', () => {
  const { test, check } = runs('darwin');

  it('lists every suite with how long it took', () => {
    const results = [
      { name: 'Vitest', outcome: 'passed', seconds: 4.23 },
      { name: 'pytest', outcome: 'passed', seconds: 11.6 },
      { name: 'Playwright', outcome: 'passed', seconds: 171.4 },
    ];
    const text = summary(results, test.wording);
    expect(text).toBe(
      [
        '',
        'Test results:',
        '  Vitest      passed, 4.2 s',
        '  pytest      passed, 11.6 s',
        '  Playwright  passed, 2 min 51 s',
        '',
        'All 3 test suites passed.',
      ].join('\n'),
    );
  });

  it('names the suites that failed and the ones that didn\'t run', () => {
    const results = [
      { name: 'Vitest', outcome: 'failed', reason: 'exit code 1', seconds: 3 },
      { name: 'pytest', outcome: 'failed', reason: 'exit code 1', seconds: 9 },
      { name: 'Playwright', outcome: 'not run' },
    ];
    const text = summary(results, test.wording);
    expect(text).toContain('  Vitest      failed (exit code 1), 3.0 s');
    expect(text).toContain('  Playwright  not run\n');
    expect(text).toContain('Vitest and pytest failed. The output above says which tests and why.');
    expect(text).toContain("Playwright didn't run, because the run was stopped.");
    expect(text).not.toContain('All 3');
  });

  it('talks about checks rather than tests for npm run check', () => {
    const passed = { name: 'ty', outcome: 'passed', seconds: 1 };
    const failed = { name: 'ESLint', outcome: 'failed', reason: 'exit code 1', seconds: 2 };
    expect(summary([passed, passed], check.wording)).toMatch(/Check results:[^]*All 2 checks passed\.$/);
    expect(summary([failed, passed], check.wording)).toMatch(/ESLint failed\. The output above says why\.$/);
  });
});
