import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebounced } from '../src/lib/useDebounced';

describe('a value that has stopped changing', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('arrives once nothing has changed for the whole wait', () => {
    const { result, rerender } = renderHook(({ typed }) => useDebounced(typed, 200), { initialProps: { typed: 'd' } });
    const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
    expect(result.current).toBe('d');
    rerender({ typed: 'da' });
    wait(199);
    rerender({ typed: 'dan' });
    wait(199);
    expect(result.current).toBe('d');
    wait(1);
    expect(result.current).toBe('dan');
  });
});
