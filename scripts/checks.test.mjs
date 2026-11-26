// @vitest-environment node
import { describe, expect, it } from 'vitest';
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

describe('Node.js version (GEN-2)', () => {
  it('accepts Node.js 24 and later', () => {
    expect(nodeProblem('v24.0.0')).toBeNull();
    expect(nodeProblem('v26.5.0')).toBeNull();
  });

  it('explains in plain English when Node.js is too old', () => {
    const message = nodeProblem('v20.11.1');
    expect(message).toContain('Accountable needs Node.js 24 or later, and this computer has Node.js 20.11.1.');
    expect(message).toContain('https://nodejs.org');
    expect(message).toContain('docs/STATUS.md');
  });
});

describe('uv (GEN-2)', () => {
  it('gives the Mac and Linux install command', () => {
    const message = uvMissingMessage('darwin');
    expect(message).toContain("Accountable needs uv, which runs its Python backend, and it isn't installed");
    expect(message).toContain('curl -LsSf https://astral.sh/uv/install.sh | sh');
    expect(message).toContain('a terminal');
  });

  it('gives the Windows install command', () => {
    const message = uvMissingMessage('win32');
    expect(message).toContain('irm https://astral.sh/uv/install.ps1 | iex');
    expect(message).toContain('PowerShell');
  });

  it('finds uv on a Mac or Linux PATH', () => {
    const files = new Set(['/home/sam/.local/bin/uv']);
    const env = { PATH: '/usr/bin:/home/sam/.local/bin' };
    expect(findOnPath('uv', env, 'linux', (f) => files.has(f))).toBe('/home/sam/.local/bin/uv');
  });

  it('finds uv.exe on a Windows Path, using PATHEXT', () => {
    const files = new Set(['C:\\Users\\sam\\.local\\bin\\uv.exe']);
    const env = { Path: 'C:\\Windows;C:\\Users\\sam\\.local\\bin', PATHEXT: '.COM;.EXE;.BAT' };
    expect(findOnPath('uv', env, 'win32', (f) => files.has(f))).toBe('C:\\Users\\sam\\.local\\bin\\uv.exe');
  });

  it('returns null when uv is nowhere on the PATH', () => {
    expect(findOnPath('uv', { PATH: '/usr/bin:/bin' }, 'darwin', () => false)).toBeNull();
  });
});

describe('when npm install is needed', () => {
  const stat = (times) => (file) => {
    const key = Object.keys(times).find((k) => file.endsWith(k));
    if (key === undefined) throw new Error('missing');
    return { mtimeMs: times[key] };
  };

  it('is needed when nothing is installed yet', () => {
    expect(needsNpmInstall('/repo', stat({ '/repo/package-lock.json': 100 }))).toBe(true);
  });

  it('is needed when package-lock.json is newer than the last install', () => {
    expect(
      needsNpmInstall('/repo', stat({ ['node_modules/.package-lock.json']: 100, ['/repo/package-lock.json']: 200 })),
    ).toBe(true);
  });

  it("isn't needed when the install is up to date", () => {
    expect(
      needsNpmInstall('/repo', stat({ ['node_modules/.package-lock.json']: 300, ['/repo/package-lock.json']: 200 })),
    ).toBe(false);
  });
});

describe('commands that differ on Windows', () => {
  it('runs npm through the shell on Windows only', () => {
    expect(npmCommand('win32')).toEqual({ command: 'npm', shell: true });
    expect(npmCommand('darwin')).toEqual({ command: 'npm', shell: false });
    expect(npmCommand('linux')).toEqual({ command: 'npm', shell: false });
  });

  it('stops a server and everything it started with taskkill on Windows', () => {
    expect(stopCommand(1234, 'win32')).toEqual({ command: 'taskkill', args: ['/pid', '1234', '/T', '/F'] });
    expect(stopCommand(1234, 'darwin')).toBeNull();
  });

  it('opens the browser the way each system does', () => {
    const url = 'http://localhost:5173';
    expect(openCommand(url, 'darwin')).toEqual({ command: 'open', args: [url] });
    expect(openCommand(url, 'win32')).toEqual({ command: 'cmd', args: ['/c', 'start', '""', url] });
    expect(openCommand(url, 'linux')).toEqual({ command: 'xdg-open', args: [url] });
  });
});

describe('settings and ports', () => {
  it('uses ports 8000 and 5173 and opens the browser by default', () => {
    expect(settingsFrom({})).toEqual({ backendPort: 8000, frontendPort: 5173, openBrowser: true });
  });

  it('takes other ports and no browser from the environment, as the tests do', () => {
    expect(
      settingsFrom({ ACCOUNTABLE_BACKEND_PORT: '8010', ACCOUNTABLE_FRONTEND_PORT: '5180', ACCOUNTABLE_OPEN_BROWSER: '0' }),
    ).toEqual({ backendPort: 8010, frontendPort: 5180, openBrowser: false });
  });

  it('ignores a port that is not a number', () => {
    expect(settingsFrom({ ACCOUNTABLE_BACKEND_PORT: 'abc' }).backendPort).toBe(8000);
  });

  it('says plainly when a port is in use', () => {
    const message = portInUseMessage(8000, 'backend');
    expect(message).toContain('Port 8000, which the backend uses, is in use.');
    expect(message).toContain('Accountable may already be running');
  });
});
