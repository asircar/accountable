// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { exitCode, runSuites, summary, testSuites } from './suites.mjs';

// Suites made of tiny Node.js programs, so the runner can be tested without
// running the real tests.
function suite(name, code) {
  return { name, what: `exits with ${code}`, command: process.execPath, args: ['-e', `process.exit(${code})`], shell: false };
}

describe('the suites npm test runs', () => {
  it('runs Vitest, then pytest, then Playwright', () => {
    const suites = testSuites('darwin');
    expect(suites.map((s) => s.name)).toEqual(['Vitest', 'pytest', 'Playwright']);
    expect(suites.map((s) => [s.command, ...s.args].join(' '))).toEqual([
      'npm run test -w frontend --silent',
      'uv run pytest',
      'npm run test -w e2e --silent',
    ]);
    expect(suites.every((s) => s.shell === false)).toBe(true);
  });

  it('starts npm through a shell on Windows', () => {
    const suites = testSuites('win32');
    expect(suites.filter((s) => s.command === 'npm').every((s) => s.shell === true)).toBe(true);
    expect(suites.find((s) => s.name === 'pytest').shell).toBe(false);
  });
});

describe('running the suites', () => {
  it('keeps going after a suite fails, and fails the run', async () => {
    const results = await runSuites([suite('first', 1), suite('second', 0), suite('third', 2)], { stdio: 'ignore' });
    expect(results.map((r) => [r.name, r.outcome, r.reason])).toEqual([
      ['first', 'failed', 'exit code 1'],
      ['second', 'passed', undefined],
      ['third', 'failed', 'exit code 2'],
    ]);
    expect(exitCode(results)).toBe(1);
  });

  it('passes the run only when every suite passes', async () => {
    const results = await runSuites([suite('first', 0), suite('second', 0)], { stdio: 'ignore' });
    expect(results.map((r) => r.outcome)).toEqual(['passed', 'passed']);
    expect(exitCode(results)).toBe(0);
  });

  it('counts a program that can\'t be found as a failure', async () => {
    const missing = { name: 'missing', what: 'nothing', command: 'accountable-no-such-program', args: [], shell: false };
    const results = await runSuites([missing, suite('after', 0)], { stdio: 'ignore' });
    expect(results[0].outcome).toBe('failed');
    expect(results[0].reason).toMatch(/^couldn't start: .*ENOENT/);
    expect(results[1].outcome).toBe('passed');
    expect(exitCode(results)).toBe(1);
  });

  it('starts no further suite once stopped, and fails the run', async () => {
    const stop = { requested: false };
    const results = await runSuites([suite('first', 0), suite('second', 0), suite('third', 0)], {
      stdio: 'ignore',
      stop,
      onStart: () => {
        stop.requested = true;
      },
    });
    expect(results.map((r) => r.outcome)).toEqual(['passed', 'not run', 'not run']);
    expect(exitCode(results)).toBe(1);
  });

  it('fails a run with no suites', () => {
    expect(exitCode([])).toBe(1);
  });

  it('says which suite is starting', async () => {
    const said = [];
    await runSuites([suite('first', 0), suite('second', 0)], { stdio: 'ignore', say: (m) => said.push(m) });
    expect(said).toEqual(['\nfirst (1 of 2): exits with 0\n', '\nsecond (2 of 2): exits with 0\n']);
  });
});

describe('the summary', () => {
  it('lists every suite with how long it took', () => {
    const text = summary([
      { name: 'Vitest', outcome: 'passed', seconds: 4.23 },
      { name: 'pytest', outcome: 'passed', seconds: 11.6 },
      { name: 'Playwright', outcome: 'passed', seconds: 171.4 },
    ]);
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
    const text = summary([
      { name: 'Vitest', outcome: 'failed', reason: 'exit code 1', seconds: 3 },
      { name: 'pytest', outcome: 'failed', reason: 'exit code 1', seconds: 9 },
      { name: 'Playwright', outcome: 'not run' },
    ]);
    expect(text).toContain('  Vitest      failed (exit code 1), 3.0 s');
    expect(text).toContain('  Playwright  not run\n');
    expect(text).toContain('Vitest and pytest failed. The output above says which tests and why.');
    expect(text).toContain("Playwright didn't run, because the run was stopped.");
    expect(text).not.toContain('All 3');
  });
});
