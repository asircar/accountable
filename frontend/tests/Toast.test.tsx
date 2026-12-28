import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from '../src/components/Toast';

/** A page that shows a message, or an error, for each of its buttons. */
function Page({ messages, errors = [] }: { messages: string[]; errors?: string[] }) {
  const toast = useToast();
  return (
    <>
      {messages.map((text) => (
        <button key={text} onClick={() => toast(text)}>{`Show ${text}`}</button>
      ))}
      {errors.map((text) => (
        <button key={text} onClick={() => toast(text, 'error')}>{`Show ${text}`}</button>
      ))}
    </>
  );
}

function show(...texts: string[]) {
  for (const text of texts) fireEvent.click(screen.getByRole('button', { name: `Show ${text}` }));
}

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('messages after an action', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('go after 6 seconds, and errors after 9', () => {
    render(<Page messages={['Saved Dana.']} errors={["Dana couldn't be deleted."]} />, { wrapper: ToastProvider });
    show('Saved Dana.', "Dana couldn't be deleted.");
    wait(5999);
    expect(screen.getByText('Saved Dana.')).toBeInTheDocument();
    wait(1);
    expect(screen.queryByText('Saved Dana.')).toBeNull();
    wait(2999);
    expect(screen.getByText("Dana couldn't be deleted.")).toBeInTheDocument();
    wait(1);
    expect(screen.queryByText("Dana couldn't be deleted.")).toBeNull();
  });

  it('interrupt a screen reader only for errors', () => {
    render(<Page messages={['Saved Dana.']} errors={["Dana couldn't be deleted."]} />, { wrapper: ToastProvider });
    show('Saved Dana.', "Dana couldn't be deleted.");
    const alert = screen.getByRole('alert');
    expect(within(alert).getByText("Dana couldn't be deleted.")).toBeInTheDocument();
    expect(within(alert).queryByText('Saved Dana.')).toBeNull();
    expect(screen.getByText('Saved Dana.').closest('[aria-live="polite"]')).not.toBeNull();
  });

  it('can be closed one at a time', () => {
    render(<Page messages={['Saved Dana.', 'Added Robin.']} />, { wrapper: ToastProvider });
    show('Saved Dana.', 'Added Robin.');
    fireEvent.click(screen.getAllByRole('button', { name: 'Close message' })[0]);
    expect(screen.queryByText('Saved Dana.')).toBeNull();
    expect(screen.getByText('Added Robin.')).toBeInTheDocument();
  });

  it('keep only the newest three', () => {
    render(<Page messages={['One.', 'Two.', 'Three.', 'Four.']} />, { wrapper: ToastProvider });
    show('One.', 'Two.', 'Three.', 'Four.');
    expect(screen.getAllByTestId('toast').map((toast) => toast.textContent)).toEqual(['Two.', 'Three.', 'Four.']);
  });
});
