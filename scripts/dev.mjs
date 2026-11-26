// npm run dev: checks for Node.js and uv, installs what's missing, then starts
// the backend and the frontend together and opens the app in the browser.
// Only what comes with Node.js is used, because on a fresh copy of the repo
// nothing else is installed yet.

import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import {
  findOnPath,
  needsNpmInstall,
  nodeProblem,
  npmCommand,
  openCommand,
  portInUseMessage,
  settingsFrom,
  stopCommand,
  uvMissingMessage,
} from './checks.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const platform = process.platform;
const settings = settingsFrom(process.env);
const children = [];
let stopping = false;

function say(message) {
  process.stdout.write(`${message}\n`);
}

function fail(message) {
  process.stderr.write(`\n${message}\n\n`);
  process.exit(1);
}

// 1. Node.js and uv.
const nodeMessage = nodeProblem(process.version);
if (nodeMessage) fail(nodeMessage);
if (!findOnPath('uv', process.env, platform)) fail(uvMissingMessage(platform));

// 2. Packages.
if (needsNpmInstall(root)) {
  say('Installing the app\'s packages. The first time, this can take a few minutes.');
  const npm = npmCommand(platform);
  const result = spawnSync(npm.command, ['install', '--no-audit', '--no-fund'], {
    cwd: root,
    stdio: 'inherit',
    shell: npm.shell,
  });
  if (result.status !== 0) fail('npm install didn\'t finish. Check the internet connection and run npm run dev again.');
}
{
  const result = spawnSync('uv', ['sync', '--frozen', '--quiet'], { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) fail('uv couldn\'t install the backend\'s packages. Check the internet connection and run npm run dev again.');
}

// 3. Ports.
for (const [port, server] of [
  [settings.backendPort, 'backend'],
  [settings.frontendPort, 'frontend'],
]) {
  if (await portInUse(port)) fail(portInUseMessage(port, server));
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

// 4. The backend, then the frontend.
const env = {
  ...process.env,
  ACCOUNTABLE_BACKEND_PORT: String(settings.backendPort),
  ACCOUNTABLE_FRONTEND_PORT: String(settings.frontendPort),
};
start('backend', 'uv', [
  'run', '--no-sync', 'uvicorn', 'backend.app.main:app',
  '--host', '127.0.0.1', '--port', String(settings.backendPort), '--no-access-log',
], { shell: false });
const backendUrl = `http://127.0.0.1:${settings.backendPort}/api/health`;
if (!(await waitFor(backendUrl, 120_000))) {
  stopAll(1, 'The backend didn\'t start. The lines starting with [backend] above say why.');
}

const npm = npmCommand(platform);
start('frontend', npm.command, ['run', 'dev', '-w', 'frontend', '--silent'], { shell: npm.shell });
const appUrl = `http://localhost:${settings.frontendPort}`;
if (!(await waitFor(`http://127.0.0.1:${settings.frontendPort}/`, 120_000))) {
  stopAll(1, 'The frontend didn\'t start. The lines starting with [frontend] above say why.');
}

say('');
say(`Accountable is running at ${appUrl}`);
say('Press Ctrl+C to stop it.');
say('');
if (settings.openBrowser) {
  const open = openCommand(appUrl, platform);
  spawn(open.command, open.args, { stdio: 'ignore', detached: true }).on('error', () => {
    say(`Open ${appUrl} in your browser.`);
  }).unref();
}

function start(name, command, args, { shell }) {
  const child = spawn(command, args, { cwd: root, env, shell, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);
  for (const stream of [child.stdout, child.stderr]) {
    readline.createInterface({ input: stream }).on('line', (line) => {
      process.stdout.write(`[${name}] ${line}\n`);
    });
  }
  child.on('exit', (code) => {
    if (!stopping) stopAll(code || 1, `The ${name} stopped unexpectedly.`);
  });
  child.on('error', (error) => {
    if (!stopping) stopAll(1, `The ${name} couldn't start: ${error.message}`);
  });
  return child;
}

function stopAll(code, message) {
  if (stopping) return;
  stopping = true;
  if (message) process.stderr.write(`\n${message}\n`);
  for (const child of children) {
    if (child.exitCode !== null || child.pid === undefined) continue;
    const stop = stopCommand(child.pid, platform);
    if (stop) spawnSync(stop.command, stop.args, { stdio: 'ignore' });
    else child.kill('SIGTERM');
  }
  const deadline = Date.now() + 5000;
  const check = setInterval(() => {
    const running = children.filter((c) => c.exitCode === null && c.signalCode === null);
    if (running.length === 0 || Date.now() > deadline) {
      for (const child of running) child.kill('SIGKILL');
      clearInterval(check);
      process.exit(code);
    }
  }, 100);
}

async function waitFor(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (stopping) return false;
    try {
      const response = await fetch(url);
      if (response.ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return false;
}

function portInUse(port) {
  const tryHost = (host) =>
    new Promise((resolve) => {
      const socket = net.connect({ port, host });
      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('error', () => resolve(false));
      socket.setTimeout(1000, () => {
        socket.destroy();
        resolve(false);
      });
    });
  return Promise.all([tryHost('127.0.0.1'), tryHost('::1')]).then((r) => r.some(Boolean));
}
