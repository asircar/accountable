import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchBox } from '../src/components/SearchBox';
import { fakeApi, renderAt } from './render';

const box = () => screen.getByRole('searchbox', { name: 'Search contacts' });
const typed = (text: string) => fireEvent.change(box(), { target: { value: text } });
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('when the search box searches (TAB-1)', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('waits 300 ms after the last key, then searches once', () => {
    const onSearch = vi.fn();
    render(<SearchBox value="" onSearch={onSearch} label="Search contacts" />);
    typed('da');
    wait(299);
    typed('dana');
    wait(299);
    expect(onSearch).not.toHaveBeenCalled();
    wait(1);
    expect(onSearch.mock.calls).toEqual([['dana']]);
  });

  it('searches straight away on Enter, and not again after the pause', () => {
    const onSearch = vi.fn();
    render(<SearchBox value="" onSearch={onSearch} label="Search contacts" />);
    typed('dana');
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(onSearch.mock.calls).toEqual([['dana']]);
    wait(1000);
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it("doesn't search after its page has been left", () => {
    const onSearch = vi.fn();
    const { unmount } = render(<SearchBox value="" onSearch={onSearch} label="Search contacts" />);
    typed('dana');
    unmount();
    wait(1000);
    expect(onSearch).not.toHaveBeenCalled();
  });
});

describe('the search box and the address (TAB-5)', () => {
  it('starts with the search in the address', async () => {
    fakeApi({});
    renderAt('/contacts?q=dana');
    expect(await screen.findByRole('searchbox', { name: 'Search contacts' })).toHaveValue('dana');
  });

  it('follows the Back and Forward buttons', async () => {
    fakeApi({});
    const { router } = renderAt('/contacts?q=dana');
    await act(() => router.navigate('/contacts?q=robin'));
    expect(box()).toHaveValue('robin');
    await act(() => router.navigate(-1));
    expect(box()).toHaveValue('dana');
    await act(() => router.navigate(1));
    expect(box()).toHaveValue('robin');
  });

  it('follows the address back to a search that was typed here', async () => {
    fakeApi({});
    const { router } = renderAt('/contacts');
    typed('dana');
    expect(await screen.findByText('No contacts match "dana".')).toBeInTheDocument();
    await act(() => router.navigate('/contacts'));
    expect(box()).toHaveValue('');
    await act(() => router.navigate(-1));
    expect(box()).toHaveValue('dana');
  });

  it('keeps a sort chosen during the pause, and the search too', async () => {
    fakeApi({});
    const { router } = renderAt('/contacts');
    typed('dana');
    fireEvent.click(screen.getByRole('button', { name: /^Email/ }));
    await waitFor(() => expect(router.state.location.search).toBe('?sort=email&q=dana'));
  });
});
