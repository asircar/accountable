// The checks and messages behind `npm run dev`, kept apart from scripts/dev.mjs
// so they can be tested. Only what comes with Node.js is used here, because on
// a fresh copy of the repo nothing else is installed yet.

import { existsSync, statSync } from 'node:fs';
import path from 'node:path';

export const MIN_NODE_MAJOR = 24;

const UV_INSTALL = {
  win32: 'powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"',
  other: 'curl -LsSf https://astral.sh/uv/install.sh | sh',
};

/** The message to show when this Node.js is too old, or null when it's fine. */
export function nodeProblem(version) {
  const major = Number(String(version).replace(/^v/, '').split('.')[0]);
  if (Number.isFinite(major) && major >= MIN_NODE_MAJOR) return null;
  return [
    `Accountable needs Node.js ${MIN_NODE_MAJOR} or later, and this computer has Node.js ${String(version).replace(/^v/, '')}.`,
    'Install the LTS version from https://nodejs.org, then run npm run dev again.',
    'docs/STATUS.md has the steps.',
  ].join('\n');
}

/** The message to show when uv can't be found. */
export function uvMissingMessage(platform) {
  const command = platform === 'win32' ? UV_INSTALL.win32 : UV_INSTALL.other;
  const where = platform === 'win32' ? 'PowerShell' : 'a terminal';
  return [
    'Accountable needs uv, which runs its Python backend, and it isn\'t installed on this computer.',
    `To install it, run this in ${where}:`,
    '',
    `  ${command}`,
    '',
    'Then open a new terminal and run npm run dev again. docs/STATUS.md has the steps.',
  ].join('\n');
}

/**
 * Finds a program on the PATH, as the shell would. Returns its full path, or
 * null. `exists` is passed in so tests can use a made-up file system.
 */
export function findOnPath(name, env, platform, exists = existsSync) {
  const pathValue = env.PATH ?? env.Path ?? env.path ?? '';
  const separator = platform === 'win32' ? ';' : ':';
  const join = platform === 'win32' ? path.win32.join : path.posix.join;
  const extensions =
    platform === 'win32'
      ? (env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean).map((e) => e.toLowerCase())
      : [''];
  for (const dir of pathValue.split(separator).filter(Boolean)) {
    for (const ext of extensions) {
      const candidate = join(dir, name + ext);
      if (exists(candidate)) return candidate;
    }
  }
  return null;
}

/**
 * Whether `npm install` is needed: when nothing is installed yet, or when
 * package-lock.json has changed since the last install. npm writes
 * node_modules/.package-lock.json at the end of every install.
 */
export function needsNpmInstall(root, stat = statSync) {
  const installed = mtime(path.join(root, 'node_modules', '.package-lock.json'), stat);
  if (installed === null) return true;
  const lock = mtime(path.join(root, 'package-lock.json'), stat);
  return lock !== null && lock > installed;
}

function mtime(file, stat) {
  try {
    return stat(file).mtimeMs;
  } catch {
    return null;
  }
}

/** How to run npm: Node.js only starts .cmd files on Windows through a shell. */
export function npmCommand(platform) {
  return { command: 'npm', shell: platform === 'win32' };
}

/** The command that stops a server and everything it started, on Windows; null elsewhere. */
export function stopCommand(pid, platform) {
  if (platform !== 'win32') return null;
  return { command: 'taskkill', args: ['/pid', String(pid), '/T', '/F'] };
}

/** The command that opens an address in the default browser. */
export function openCommand(url, platform) {
  if (platform === 'darwin') return { command: 'open', args: [url] };
  if (platform === 'win32') return { command: 'cmd', args: ['/c', 'start', '""', url] };
  return { command: 'xdg-open', args: [url] };
}

/** The message when a port is taken. */
export function portInUseMessage(port, server) {
  return [
    `Port ${port}, which the ${server} uses, is in use.`,
    'Accountable may already be running in another terminal. If so, use that one, or stop it with Ctrl+C there.',
    'Otherwise, close the program using the port and run npm run dev again.',
  ].join('\n');
}

/** The settings `npm run dev` reads from the environment. */
export function settingsFrom(env) {
  return {
    backendPort: port(env.ACCOUNTABLE_BACKEND_PORT, 8000),
    frontendPort: port(env.ACCOUNTABLE_FRONTEND_PORT, 5173),
    openBrowser: !['0', 'false', 'no'].includes(String(env.ACCOUNTABLE_OPEN_BROWSER ?? '1').toLowerCase()),
  };
}

function port(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n < 65536 ? n : fallback;
}
