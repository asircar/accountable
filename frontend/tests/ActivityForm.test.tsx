import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivityForm, nowLocal } from '../src/components/ActivityForm';
import { makeActivity, TODAY } from './records';
import { fakeApi, renderWithApp } from './render';

const DEAL = { kind: 'deal', id: 9 } as const;

function description() {
  return screen.getByRole('textbox', { name: /What happened|Description/ });
}

function followUp() {
  return screen.getByRole('group', { name: /Follow up by/ });
}

// Only the date is set, so typing and waiting still take real time.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T09:05:00`) });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('logging an activity (ACT-1)', () => {
  it('fills in the time now, to the minute', () => {
    expect(nowLocal()).toBe('2026-11-25T09:05:00');
  });

  it('sends what was typed, tidied, and clears the form for the next one', async () => {
    const requests = fakeApi({ 'POST /api/activities': () => ({ status: 201, body: makeActivity({ id: 3 }) }) });
    const onSaved = vi.fn();
    renderWithApp(<ActivityForm owner={DEAL} onSaved={onSaved} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Call' }));
    await userEvent.type(description(), '  Talked about pricing. ');
    await userEvent.click(within(followUp()).getByRole('spinbutton', { name: /month/ }));
    await userEvent.keyboard('12022026');
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 3 })));
    expect(requests).toEqual([
      {
        method: 'POST',
        path: '/api/activities',
        query: {},
        body: {
          kind: 'call',
          description: 'Talked about pricing.',
          occurred_at: '2026-11-25T09:05:00',
          follow_up_date: '2026-12-02',
          deal_id: 9,
        },
      },
    ]);
    expect(description()).toHaveValue('');
    expect(screen.getByRole('radio', { name: 'Note' })).toBeChecked();
    expect(followUp()).toHaveTextContent('mm/dd/yyyy');
  });

  it("logs on a contact from a contact's page", async () => {
    const requests = fakeApi({ 'POST /api/activities': () => ({ status: 201, body: makeActivity() }) });
    renderWithApp(<ActivityForm owner={{ kind: 'contact', id: 7 }} />);
    await userEvent.type(description(), 'Prefers email.');
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }));
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0].body).toMatchObject({ contact_id: 7, kind: 'note', follow_up_date: null });
    expect(requests[0].body).not.toHaveProperty('deal_id');
  });

  it('needs a description and a time, and sends nothing without them', async () => {
    const requests = fakeApi({});
    renderWithApp(<ActivityForm owner={DEAL} />);
    for (const part of within(screen.getByRole('group', { name: 'When' })).getAllByRole('spinbutton')) {
      await userEvent.click(part);
      await userEvent.keyboard('{Backspace}{Backspace}{Backspace}{Backspace}');
    }
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }));
    expect(await screen.findByText('Enter what happened or what needs doing.')).toBeInTheDocument();
    expect(screen.getByText('Enter when it happened.')).toBeInTheDocument();
    expect(description()).toBeInvalid();
    expect(requests).toEqual([]);
  });

  it('can take a follow-up date away again', async () => {
    renderWithApp(<ActivityForm owner={DEAL} activity={makeActivity({ follow_up_date: '2026-12-02' })} />);
    expect(followUp()).toHaveTextContent('12/02/2026');
    await userEvent.click(screen.getByRole('button', { name: 'No follow-up' }));
    expect(followUp()).toHaveTextContent('mm/dd/yyyy');
    expect(screen.queryByRole('button', { name: 'No follow-up' })).toBeNull();
  });

  it("keeps what was typed and says why when it can't be saved (GEN-14)", async () => {
    fakeApi({
      'POST /api/activities': () => {
        throw new TypeError('Failed to fetch');
      },
    });
    const onSaved = vi.fn();
    renderWithApp(<ActivityForm owner={DEAL} onSaved={onSaved} />);
    await userEvent.type(description(), 'Talked about pricing.');
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }));
    expect(await screen.findByText(/^Accountable can't reach its server\./)).toBeInTheDocument();
    expect(description()).toHaveValue('Talked about pricing.');
    expect(screen.getByRole('button', { name: 'Log activity' })).toBeEnabled();
    expect(onSaved).not.toHaveBeenCalled();
  });
});

describe('editing an activity (ACT-2)', () => {
  it('starts from what was logged, and saves the change', async () => {
    const requests = fakeApi({
      'PATCH /api/activities/1': () => ({ status: 200, body: makeActivity({ description: 'They want two years.' }) }),
    });
    const onSaved = vi.fn();
    renderWithApp(
      <ActivityForm
        owner={DEAL}
        activity={makeActivity({ id: 1, kind: 'email', description: 'They want three years.' })}
        onSaved={onSaved}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Email' })).toBeChecked();
    expect(description()).toHaveValue('They want three years.');
    await userEvent.clear(description());
    await userEvent.type(description(), 'They want two years.');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(requests).toEqual([
      {
        method: 'PATCH',
        path: '/api/activities/1',
        query: {},
        body: {
          kind: 'email',
          description: 'They want two years.',
          occurred_at: '2026-11-24T15:30:00',
          follow_up_date: null,
        },
      },
    ]);
  });

  it("shows the server's message next to its field", async () => {
    fakeApi({
      'PATCH /api/activities/1': () => ({ status: 422, body: { errors: { description: 'That is too long.' } } }),
    });
    renderWithApp(<ActivityForm owner={DEAL} activity={makeActivity({ id: 1 })} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(description()).toHaveAccessibleDescription('That is too long.'));
  });

  it('can be cancelled', async () => {
    const onCancel = vi.fn();
    renderWithApp(<ActivityForm owner={DEAL} activity={makeActivity()} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
