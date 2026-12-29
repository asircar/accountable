// @vitest-environment node
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const scripts = path.dirname(fileURLToPath(import.meta.url));

/** Runs one of the hooks in .claude/hooks/ as Claude Code does, with its input as JSON. */
function runHook(name, input) {
  const hook = path.join(scripts, '..', '.claude', 'hooks', name);
  const { status, stderr } = spawnSync(process.execPath, [hook], { input: JSON.stringify(input), encoding: 'utf8' });
  return { blocked: status === 2, status, message: stderr };
}

describe('the hook that blocks edits to .env', () => {
  const callTool = (input) => runHook('block-env-edits.mjs', { tool_input: input });

  it.each(['/repo/.env', '.env', '/repo/backend/.env', '/repo/.ENV'])('blocks an edit of %s', (file) => {
    const { blocked, message } = callTool({ file_path: file });
    expect(blocked).toBe(true);
    expect(message).toContain('Only the user edits .env');
  });

  it.each(['/repo/.env.example', '/repo/src/env.ts', '/repo/docs/.environment.md'])('allows an edit of %s', (file) => {
    expect(callTool({ file_path: file, content: 'KEY=1 goes in .env' }).status).toBe(0);
  });

  it.each([
    'echo KEY=1 >> .env',
    'echo KEY=1 >.env',
    "sed -i '' 's/a/b/' ./.env",
    'cp .env.example .env',
    'cat > "/repo/.env" <<EOF\nKEY=1\nEOF',
    `node -e "fs.writeFileSync('.env', '')"`,
    'rm -f .env*',
    'touch .env; ls',
  ])('blocks the command %s', (command) => {
    expect(callTool({ command }).blocked).toBe(true);
  });

  it.each(['npm run check:quick', 'cat .env.example', 'grep -rn process.env scripts', 'node -e "settings().env.PORT"'])(
    'allows the command %s',
    (command) => {
      expect(callTool({ command }).status).toBe(0);
    },
  );
});

describe('the hook that checks the code when a turn ends', () => {
  let repo;

  beforeEach(() => {
    repo = mkdtempSync(path.join(tmpdir(), 'accountable-stop-'));
    execFileSync('git', ['init', '--quiet'], { cwd: repo });
  });

  afterEach(() => {
    rmSync(repo, { recursive: true, force: true });
  });

  /** Makes npm run check:quick in the test's repo run this program. */
  function checkQuickRuns(program) {
    writeFileSync(path.join(repo, 'check.mjs'), program);
    writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ scripts: { 'check:quick': 'node check.mjs' } }));
  }

  /** A program that runs made-up checks with the real runner, so its output has the real layout. */
  function realRunnerWith(checks) {
    return `
      import { exitCode, runChecks, summary } from ${JSON.stringify(new URL('./suites.mjs', import.meta.url).href)};
      const checks = ${JSON.stringify(checks)}.map(([name, output, code]) => ({
        name,
        what: 'made up',
        command: process.execPath,
        args: ['-e', \`console.error(\${JSON.stringify(output)}); process.exitCode = \${code}\`],
        shell: false,
      }));
      const results = await runChecks(checks, { say: (message) => process.stdout.write(message + '\\n') });
      console.log(summary(results, { title: 'Check results:', noun: 'checks', onFailure: 'See above.' }));
      process.exitCode = exitCode(results);
    `;
  }

  const endTurn = (input = {}) => runHook('check-on-stop.mjs', { cwd: repo, stop_hook_active: false, ...input });

  it('lets the turn end when the checks pass', () => {
    checkQuickRuns('');
    expect(endTurn()).toMatchObject({ status: 0, message: '' });
  });

  it('blocks when a check fails, and sends back only what failed', () => {
    checkQuickRuns(
      realRunnerWith([
        ['ruff format', 'nothing to format', 0],
        ['ruff check', 'unused import in deals.py', 1],
        ['pytest', '148 passed', 0],
      ]),
    );
    const { blocked, message } = endTurn();
    expect(blocked).toBe(true);
    expect(message).toContain('ruff check failed');
    expect(message).toContain('unused import in deals.py');
    expect(message).not.toContain('nothing to format');
    expect(message).not.toContain('148 passed');
  });

  it('lets the turn end after blocking once, without running the checks again', () => {
    checkQuickRuns('process.exit(1)');
    expect(endTurn().blocked).toBe(true);
    expect(endTurn({ stop_hook_active: true })).toMatchObject({ status: 0, message: '' });
  });

  it('sends back everything when the checks themselves are broken', () => {
    checkQuickRuns('throw new Error("suites.mjs is broken")');
    const { blocked, message } = endTurn();
    expect(blocked).toBe(true);
    expect(message).toContain('suites.mjs is broken');
  });

  it('keeps a long failure short enough for Claude Code to show in full', () => {
    checkQuickRuns(realRunnerWith([['Vitest', 'x'.repeat(50_000), 1]]));
    const { blocked, message } = endTurn();
    expect(blocked).toBe(true);
    expect(message).toContain('Vitest  failed');
    expect(message.length).toBeLessThan(10_000);
  });
});
