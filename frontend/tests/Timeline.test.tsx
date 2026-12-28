import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { TimelineEntry } from '../src/api/types';
import { Entry, Timeline } from '../src/components/Timeline';
import { makeActivity } from './records';
import { fakeApi, renderWithApp } from './render';

type Handlers = Pick<ComponentProps<typeof Entry>, 'onToggle' | 'onEdit' | 'onDelete'>;

function show(e: TimelineEntry, showDeal = false, handlers: Partial<Handlers> = {}) {
  return renderWithApp(
    <ol>
      <Entry
        entry={e}
        showDeal={showDeal}
        onToggle={handlers.onToggle ?? vi.fn()}
        onEdit={handlers.onEdit ?? vi.fn()}
        onDelete={handlers.onDelete ?? vi.fn()}
      />
    </ol>,
  );
}

describe('timeline entries', () => {
  it('shows the type, the description and when, US style', () => {
    show(makeActivity({}));
    expect(screen.getByText('Call')).toBeInTheDocument();
    expect(screen.getByText('Pricing call. They asked for a three-year option.')).toBeInTheDocument();
    expect(screen.getByText('Nov 24, 2026, 3:30 PM')).toBeInTheDocument();
  });

  it('says "On deal: …" on a contact\'s timeline when the entry is from a deal (ACT-4)', () => {
    show(makeActivity({}), true);
    expect(screen.getByText(/On deal:/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Northgate renewal' })).toHaveAttribute('href', '/deals/9');
  });

  it("doesn't say it on the deal's own timeline", () => {
    show(makeActivity({}), false);
    expect(screen.queryByText(/On deal:/)).toBeNull();
  });

  it('shows a stage change with both stages, and no menu to edit or delete it (ACT-3)', () => {
    show(
      makeActivity({
        kind: 'stage_change',
        description: 'Moved from Proposal to Negotiation',
        from_stage: 'proposal',
        to_stage: 'negotiation',
      }),
    );
    expect(screen.getByText('Proposal')).toBeInTheDocument();
    expect(screen.getByText('Negotiation')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Actions for/ })).toBeNull();
  });

  it('offers Edit and Delete for a logged entry', async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    show(makeActivity({}), false, { onEdit, onDelete });
    await userEvent.click(screen.getByRole('button', { name: 'Actions for this call' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for this call' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalled();
  });

  it('marks an overdue follow-up "Overdue" in words, and the checkbox marks it done (ACT-6)', async () => {
    const onToggle = vi.fn();
    show(makeActivity({ follow_up_date: '2026-11-20', follow_up_state: 'overdue' }), false, { onToggle });
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    expect(screen.getByText('Nov 20, 2026')).toBeInTheDocument();
    const box = screen.getByRole('checkbox', { name: /Follow-up done/ });
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    expect(onToggle).toHaveBeenCalledWith(true);
  });

  it('shows a done follow-up as done, and it can be marked not done', async () => {
    const onToggle = vi.fn();
    show(makeActivity({ follow_up_date: '2026-11-20', follow_up_done: true, follow_up_state: null }), false, {
      onToggle,
    });
    expect(screen.queryByText('Overdue')).toBeNull();
    const box = screen.getByRole('checkbox', { name: /Follow-up done/ });
    expect(box).toBeChecked();
    await userEvent.click(box);
    expect(onToggle).toHaveBeenCalledWith(false);
  });
});

const DEAL = { kind: 'deal', id: 9 } as const;

function entries() {
  return within(screen.getByRole('list', { name: 'Timeline entries' })).queryAllByRole('listitem');
}

describe('a timeline', () => {
  it('says so while it loads, and when nothing has happened', async () => {
    fakeApi({});
    renderWithApp(<Timeline owner={DEAL} />);
    expect(screen.getByText('Loading the timeline…')).toBeInTheDocument();
    expect(await screen.findByText('Nothing has happened here yet.')).toBeInTheDocument();
    expect(screen.queryByText('Loading the timeline…')).toBeNull();
  });

  it("says so when it can't be loaded", async () => {
    fakeApi({ 'GET /api/deals/9/timeline': () => ({ status: 500 }) });
    renderWithApp(<Timeline owner={DEAL} />);
    expect(await screen.findByText(/^The timeline couldn't be loaded\./)).toBeInTheDocument();
    expect(screen.queryByText('Nothing has happened here yet.')).toBeNull();
  });

  it("labels only the deals' entries on a contact's timeline (ACT-4)", async () => {
    fakeApi({
      'GET /api/contacts/7/timeline': {
        items: [
          makeActivity({ id: 2, description: 'From the deal' }),
          makeActivity({ id: 1, description: 'Their own', contact_id: 7, deal_id: null, deal_name: null }),
        ],
        next_before: null,
      },
    });
    renderWithApp(<Timeline owner={{ kind: 'contact', id: 7 }} />);
    await screen.findByText('From the deal');
    const [fromDeal, own] = entries();
    expect(within(fromDeal).getByRole('link', { name: 'Northgate renewal' })).toBeInTheDocument();
    expect(within(own).queryByRole('link')).toBeNull();
  });

  it('adds the older entries below when asked for more', async () => {
    fakeApi({
      'GET /api/deals/9/timeline': ({ query }) => ({
        status: 200,
        body: query.before
          ? { items: [makeActivity({ id: 1, description: `Older than ${query.before}` })], next_before: null }
          : { items: [makeActivity({ id: 2, description: 'Newest' })], next_before: '2026-11-24T15:30:00,2' },
      }),
    });
    renderWithApp(<Timeline owner={DEAL} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    await screen.findByText('Older than 2026-11-24T15:30:00,2');
    expect(entries().map((e) => e.textContent)).toEqual([
      expect.stringContaining('Newest'),
      expect.stringContaining('Older than'),
    ]);
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it('shows a newly logged activity', async () => {
    const logged: TimelineEntry[] = [];
    fakeApi({
      'GET /api/deals/9/timeline': () => ({ status: 200, body: { items: logged, next_before: null } }),
      'POST /api/activities': () => {
        logged.push(makeActivity({ description: 'Sent the contract.' }));
        return { status: 201, body: logged[0] };
      },
    });
    renderWithApp(<Timeline owner={DEAL} />);
    await userEvent.type(screen.getByRole('textbox', { name: /What happened/ }), 'Sent the contract.');
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }));
    expect(await screen.findByText('Activity logged.')).toBeInTheDocument();
    await waitFor(() => expect(entries()[0]).toHaveTextContent('Sent the contract.'));
  });

  it('marks a follow-up done (ACT-6)', async () => {
    let entry = makeActivity({ follow_up_date: '2026-11-20', follow_up_state: 'overdue' });
    const requests = fakeApi({
      'GET /api/deals/9/timeline': () => ({ status: 200, body: { items: [entry], next_before: null } }),
      'PATCH /api/activities/1': () => {
        entry = { ...entry, follow_up_done: true, follow_up_state: null };
        return { status: 200, body: entry };
      },
    });
    renderWithApp(<Timeline owner={DEAL} />);
    await userEvent.click(await screen.findByRole('checkbox', { name: /Follow-up done/ }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Follow-up done/ })).toBeChecked());
    expect(screen.queryByText('Overdue')).toBeNull();
    expect(requests).toContainEqual({
      method: 'PATCH',
      path: '/api/activities/1',
      query: {},
      body: { follow_up_done: true },
    });
  });

  it("says why, and leaves the follow-up open, when it can't be marked done", async () => {
    fakeApi({
      'GET /api/deals/9/timeline': {
        items: [makeActivity({ follow_up_date: '2026-11-25', follow_up_state: 'today' })],
        next_before: null,
      },
      'PATCH /api/activities/1': () => ({ status: 404, body: { detail: 'That activity was deleted.' } }),
    });
    renderWithApp(<Timeline owner={DEAL} />);
    const box = await screen.findByRole('checkbox', { name: /Follow-up done/ });
    expect(screen.getByText('Today')).toBeInTheDocument();
    await userEvent.click(box);
    expect(await screen.findByText('That activity was deleted.')).toBeInTheDocument();
    expect(box).not.toBeChecked();
  });

  it('edits an entry in a dialog (ACT-2)', async () => {
    let entry = makeActivity({ description: 'First draft.' });
    fakeApi({
      'GET /api/deals/9/timeline': () => ({ status: 200, body: { items: [entry], next_before: null } }),
      'PATCH /api/activities/1': ({ body }) => {
        entry = { ...entry, ...(body as Partial<TimelineEntry>) };
        return { status: 200, body: entry };
      },
    });
    renderWithApp(<Timeline owner={DEAL} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for this call' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit call' });
    const description = within(dialog).getByRole('textbox', { name: 'Description' });
    await userEvent.clear(description);
    await userEvent.type(description, 'The final note.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Activity saved.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(entries()[0]).toHaveTextContent('The final note.'));
  });

  it('leaves an entry as it was when its edit is cancelled or closed', async () => {
    const requests = fakeApi({ 'GET /api/deals/9/timeline': { items: [makeActivity()], next_before: null } });
    renderWithApp(<Timeline owner={DEAL} />);
    for (const leave of [
      () => userEvent.click(screen.getByRole('button', { name: 'Cancel' })),
      () => userEvent.keyboard('{Escape}'),
    ]) {
      await userEvent.click(await screen.findByRole('button', { name: 'Actions for this call' }));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
      await screen.findByRole('dialog', { name: 'Edit call' });
      await leave();
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
    expect(requests.map((r) => r.method)).toEqual(['GET']);
  });

  it('deletes an entry once asked (ACT-2, DEL-1)', async () => {
    let items = [makeActivity({ kind: 'note' })];
    fakeApi({
      'GET /api/deals/9/timeline': () => ({ status: 200, body: { items, next_before: null } }),
      'DELETE /api/activities/1': () => {
        items = [];
        return { status: 204 };
      },
    });
    renderWithApp(<Timeline owner={DEAL} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for this note' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const confirm = await screen.findByRole('alertdialog');
    expect(confirm).toHaveTextContent("Delete this note? This can't be undone.");
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Activity deleted.')).toBeInTheDocument();
    expect(await screen.findByText('Nothing has happened here yet.')).toBeInTheDocument();
    expect(entries()).toEqual([]);
  });
});
