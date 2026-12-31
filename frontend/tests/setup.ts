import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { standInForLayout } from './layout';

// The tests of scripts/ run in Node.js, with no page.
if (typeof document !== 'undefined') standInForLayout();

// How long findBy and waitFor wait. The default of 1 second isn't enough on a busy computer.
configure({ asyncUtilTimeout: 5_000 });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
