// Claude Code runs this when Claude finishes a turn. If npm run check:quick
// fails, exit code 2 keeps Claude working, and Claude reads what failed.

import { execFileSync, spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import path from 'node:path';

// Claude Code cuts long hook messages at 10,000 characters.
const MAX_DETAILS = 9000;

const { cwd, stop_hook_active: alreadyBlocked } = JSON.parse(readFileSync(0, 'utf8'));

// Blocking a second time could go on forever.
if (!alreadyBlocked) checkQuickly(repoRoot(cwd));

function checkQuickly(root) {
  // Git ignores this folder, and gitleaks doesn't scan it.
  const logFile = path.join(root, 'node_modules', '.cache', 'accountable', 'check-quick.log');
  if (runInto(logFile, root) === 0) return;
  process.stderr.write(
    [
      'npm run check:quick failed. Fix the cause, then run it again yourself, because this hook lets you stop next time.',
      `The full output is in ${logFile}`,
      '',
      whatFailed(readFileSync(logFile, 'utf8')).slice(0, MAX_DETAILS),
    ].join('\n'),
  );
  process.exitCode = 2;
}

/** The top of the working tree Claude is in, which may be a worktree. */
function repoRoot(folder) {
  return execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: folder, encoding: 'utf8' }).trim();
}

/** Runs the checks with all their output in one file, in order, and returns the exit code. */
function runInto(logFile, root) {
  mkdirSync(path.dirname(logFile), { recursive: true });
  const log = openSync(logFile, 'w');
  const { status } = spawnSync('npm', ['run', 'check:quick', '--silent'], {
    cwd: root,
    stdio: ['ignore', log, log],
    shell: process.platform === 'win32',
  });
  closeSync(log);
  return status;
}

/** The summary, then the output of each check that failed. All of it if the checks never got that far. */
function whatFailed(output) {
  const [beforeSummary, summary] = output.split(/^(?=Check results:$)/m);
  if (!summary) return output;
  const failed = [...summary.matchAll(/^ {2}(.+?) {2,}failed/gm)].map((match) => match[1]);
  const sections = beforeSummary.split(/^(?=.+ \(\d+ of \d+\): )/m);
  return [summary, ...sections.filter((section) => failed.some((name) => section.startsWith(`${name} (`)))].join('\n');
}
