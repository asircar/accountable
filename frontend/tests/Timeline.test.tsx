import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { TimelineEntry } from '../src/api/types';
import { Entry } from '../src/components/Timeline';
import { renderWithApp } from './render';

function entry(fields: Partial<TimelineEntry>): TimelineEntry {
  return {
    id: 1,
    kind: 'call',
    description: 'Pricing call. They asked for a three-year option.',
    from_stage: null,
    to_stage: null,
    occurred_at: '2026-11-24T15:30:00',
    follow_up_date: null,
    follow_up_done: false,
    follow_up_state: null,
    contact_id: null,
    contact_name: null,
    deal_id: 9,
    deal_name: 'Northgate renewal',
    ...fields,
  };
}

function show(e: TimelineEntry, showDeal = false, handlers: Partial<Record<'onToggle' | 'onEdit' | 'onDelete', any>> = {}) {
  return renderWithApp(
    <ol>
      <Entry entry={e} showDeal={showDeal} onToggle={handlers.onToggle ?? vi.fn()} onEdit={handlers.onEdit ?? vi.fn()} onDelete={handlers.onDelete ?? vi.fn()} />
    </ol>,
  );
}

describe('timeline entries', () => {
  it('shows the type, the description and when, US style', () => {
    show(entry({}));
    expect(screen.getByText('Call')).toBeInTheDocument();
    expect(screen.getByText('Pricing call. They asked for a three-year option.')).toBeInTheDocument();
    expect(screen.getByText('Nov 24, 2026, 3:30 PM')).toBeInTheDocument();
  });

  it('says "On deal: …" on a contact\'s timeline when the entry is from a deal (ACT-4)', () => {
    show(entry({}), true);
    expect(screen.getByText(/On deal:/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Northgate renewal' })).toHaveAttribute('href', '/deals/9');
  });

  it("doesn't say it on the deal's own timeline", () => {
    show(entry({}), false);
    expect(screen.queryByText(/On deal:/)).toBeNull();
  });

  it('shows a stage change with both stages, and no menu to edit or delete it (ACT-3)', () => {
    show(entry({ kind: 'stage_change', description: 'Moved from Proposal to Negotiation', from_stage: 'proposal', to_stage: 'negotiation' }));
    expect(screen.getByText('Proposal')).toBeInTheDocument();
    expect(screen.getByText('Negotiation')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Actions for/ })).toBeNull();
  });

  it('offers Edit and Delete for a logged entry', async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    show(entry({}), false, { onEdit, onDelete });
    await userEvent.click(screen.getByRole('button', { name: 'Actions for this call' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for this call' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalled();
  });

  it('marks an overdue follow-up "Overdue" in words, and the checkbox marks it done (ACT-6)', async () => {
    const onToggle = vi.fn();
    show(entry({ follow_up_date: '2026-11-20', follow_up_state: 'overdue' }), false, { onToggle });
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    expect(screen.getByText('Nov 20, 2026')).toBeInTheDocument();
    const box = screen.getByRole('checkbox', { name: /Follow-up done/ });
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    expect(onToggle).toHaveBeenCalledWith(true);
  });

  it('shows a done follow-up as done, and it can be marked not done', async () => {
    const onToggle = vi.fn();
    show(entry({ follow_up_date: '2026-11-20', follow_up_done: true, follow_up_state: null }), false, { onToggle });
    expect(screen.queryByText('Overdue')).toBeNull();
    const box = screen.getByRole('checkbox', { name: /Follow-up done/ });
    expect(box).toBeChecked();
    await userEvent.click(box);
    expect(onToggle).toHaveBeenCalledWith(false);
  });
});
