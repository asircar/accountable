import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Dashboard } from '../src/api/types';
import { makeActivity, makeDashboard } from './records';
import { fakeApi, renderAt } from './render';

async function showDashboard(fields: Partial<Dashboard> = {}) {
  fakeApi({ 'GET /api/dashboard': makeDashboard(fields) });
  renderAt('/');
  await screen.findByText('Wednesday, Nov 25, 2026');
  // The charts are drawn a moment after the rest, once they know their size.
  await waitFor(() => expect(screen.getAllByRole('application')).toHaveLength(2));
}

const panel = (name: string) => screen.getByRole('region', { name });
const chart = (name: RegExp) => screen.getByRole('figure', { name });

function listItemWith(list: HTMLElement, text: string): HTMLElement {
  return within(list).getByText(text).closest('li')!;
}

describe('the dashboard', () => {
  it("says it's loading, then what to do if it can't be loaded", async () => {
    fakeApi({ 'GET /api/dashboard': () => ({ status: 500 }) });
    renderAt('/');
    expect(screen.getByText('Loading the dashboard…')).toBeInTheDocument();
    expect(await screen.findByText(/^The dashboard couldn't be loaded/)).toBeInTheDocument();
    expect(screen.queryByText('Loading the dashboard…')).toBeNull();
  });

  it('adds a deal', async () => {
    await showDashboard();
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }));
    expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeInTheDocument();
  });
});

describe('the headline figures (DASH-1)', () => {
  it("shows this month's figures, each linking to the screen it comes from", async () => {
    await showDashboard();
    expect(panel('Revenue won this month')).toHaveTextContent("$60,00020% up on October's $50,000");
    const won = screen.getByRole('link', { name: /^Deals won this month/ });
    expect(won).toHaveTextContent('32 in October');
    expect(won).toHaveAttribute('href', '/deals?sort=close_date&dir=desc');
    const open = screen.getByRole('link', { name: /^Open pipeline/ });
    expect(open).toHaveTextContent('$48,0001 deal');
    expect(open).toHaveAttribute('href', '/pipeline');
    const expected = screen.getByRole('link', { name: /^Expected revenue/ });
    expect(expected).toHaveTextContent('$19,200');
    expect(expected).toHaveAttribute('href', '/pipeline');
  });

  it.each([
    ['a fall', 8_000_000, "25% down on October's $80,000"],
    ["last month's figure alone when nothing was won then", 0, 'October: $0'],
  ])('shows %s', async (_what, lastMonth, text) => {
    const { headline } = makeDashboard();
    await showDashboard({ headline: { ...headline, revenue_last_month_cents: lastMonth } });
    expect(panel('Revenue won this month')).toHaveTextContent(text);
  });
});

describe('the month charts (DASH-2, DASH-3)', () => {
  it('labels the months, with the year under January and the first month', async () => {
    await showDashboard();
    for (const name of [/^Line chart of revenue won/, /^Bar chart of deals won/]) {
      const months = within(chart(name)).getAllByText(/^[A-Z][a-z]{2}$/);
      expect(months.map((m) => m.textContent)).toEqual([
        'Dec',
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
      ]);
      expect(within(chart(name)).getByText('2025')).toBeInTheDocument();
      expect(within(chart(name)).getByText('2026')).toBeInTheDocument();
    }
  });

  it("labels the best month's revenue and this month's figures", async () => {
    await showDashboard();
    const revenue = within(chart(/^Line chart of revenue won/));
    // $60K is this month's label and a step on the axis.
    expect(revenue.getByText('$90K')).toBeInTheDocument();
    expect(revenue.getAllByText('$60K')).toHaveLength(2);
    expect(within(chart(/^Bar chart of deals won/)).getByText('3 so far')).toBeInTheDocument();
  });

  it.each([
    [/^Line chart of revenue won/, 'Jan 2026$20,000 from 1 deal', 'Dec 2025$10,000 from 1 deal'],
    [/^Bar chart of deals won/, 'Jan 20261 deal won, $20,000', 'Dec 20251 deal won, $10,000'],
  ])("reads out each month's figures with the arrow keys (%s)", async (name, second, first) => {
    await showDashboard();
    within(chart(name)).getByRole('application').focus();
    await userEvent.keyboard('{ArrowRight}');
    await waitFor(() => expect(chart(name)).toHaveTextContent(second));
    await userEvent.keyboard('{ArrowLeft}');
    await waitFor(() => expect(chart(name)).toHaveTextContent(first));
  });
});

describe('the open pipeline and the funnel (DASH-4, DASH-5)', () => {
  it('shows the value, share, count and expected revenue at each open stage', async () => {
    await showDashboard({
      pipeline: [
        { stage: 'new', count: 0, value_cents: 0, expected_cents: 0 },
        { stage: 'qualified', count: 1, value_cents: 1_000_000, expected_cents: 200_000 },
        { stage: 'proposal', count: 2, value_cents: 3_000_000, expected_cents: 1_200_000 },
        { stage: 'negotiation', count: 0, value_cents: 0, expected_cents: 0 },
      ],
    });
    const bar = screen.getByRole('img', {
      name: 'Open pipeline by stage: New $0, Qualified $10,000, Proposal $30,000, Negotiation $0',
    });
    // Stages with nothing in them take up none of the bar.
    expect(
      within(bar)
        .getAllByTitle(/./)
        .map((part) => part.title),
    ).toEqual(['Qualified: $10,000', 'Proposal: $30,000']);
    const proposal = listItemWith(panel('Open pipeline'), 'Proposal');
    expect(proposal).toHaveTextContent('Proposal2 deals · 75%$30,000$12,000 expected at 40%');
    expect(screen.getByRole('link', { name: 'Open the board' })).toHaveAttribute('href', '/pipeline');
  });

  it('shows the value and count that reached each stage, and the share that went on', async () => {
    await showDashboard();
    const steps = within(screen.getByRole('list', { name: 'Sales funnel' })).getAllByRole('listitem');
    expect(steps.map((step) => step.textContent)).toEqual([
      'New$800,00040 deals',
      'Qualified$640,00030 deals, 75% went on from the stage before',
      'Proposal$520,00024 deals, 80% went on from the stage before',
      'Negotiation$460,00023 deals, 96% went on from the stage before',
      'Won$460,00023 deals, 100% went on from the stage before',
    ]);
  });

  it("shows a stage's figures when the mouse is over it in the funnel", async () => {
    await showDashboard();
    const shapes = panel('Sales funnel').querySelectorAll('.recharts-trapezoid');
    fireEvent.mouseOver(shapes[1]);
    await waitFor(() => expect(panel('Sales funnel')).toHaveTextContent('Qualified$640,000 from 30 deals'));
  });
});

describe('follow-ups (DASH-6)', () => {
  const overdue = makeActivity({
    id: 21,
    description: 'Send the revised quote',
    follow_up_date: '2026-11-20',
    follow_up_state: 'overdue',
  });
  const today = makeActivity({
    id: 22,
    description: 'Call about the site visit',
    follow_up_date: '2026-11-25',
    follow_up_state: 'today',
    deal_id: null,
    deal_name: null,
    contact_id: 7,
    contact_name: 'Dana Ortiz',
  });
  const soon = makeActivity({
    id: 23,
    description: 'Check the contract',
    follow_up_date: '2026-11-30',
    follow_up_state: 'soon',
  });

  it('groups them by when they are due, each linking to its deal or contact', async () => {
    await showDashboard({ follow_ups: [overdue, today, soon] });
    const followUps = panel('Follow-ups this week');
    expect(
      within(followUps)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['Overdue1', 'Today1', 'Next 7 days1']);
    expect(listItemWith(followUps, 'Send the revised quote')).toHaveTextContent(
      'Deal: Northgate renewalNov 20, 2026Overdue',
    );
    expect(within(followUps).getAllByRole('link', { name: 'Northgate renewal' })[0]).toHaveAttribute(
      'href',
      '/deals/9',
    );
    expect(listItemWith(followUps, 'Call about the site visit')).toHaveTextContent(
      'Contact: Dana OrtizNov 25, 2026Today',
    );
    expect(within(followUps).getByRole('link', { name: 'Dana Ortiz' })).toHaveAttribute('href', '/contacts/7');
    expect(listItemWith(followUps, 'Check the contract')).toHaveTextContent(/Nov 30, 2026$/);
  });

  it('marks one done, and it leaves the list', async () => {
    let followUps = [overdue, soon];
    const requests = fakeApi({
      'GET /api/dashboard': () => ({ status: 200, body: makeDashboard({ follow_ups: followUps }) }),
      'PATCH /api/activities/21': () => {
        followUps = [soon];
        return { status: 200, body: { ...overdue, follow_up_done: true } };
      },
    });
    renderAt('/');
    await userEvent.click(await screen.findByRole('button', { name: 'Mark done: Send the revised quote' }));
    expect(await screen.findByText('Marked done: Send the revised quote')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Mark done: Send the revised quote' })).toBeNull());
    expect(screen.getByRole('button', { name: 'Mark done: Check the contract' })).toBeInTheDocument();
    expect(requests).toContainEqual({
      method: 'PATCH',
      path: '/api/activities/21',
      query: {},
      body: { follow_up_done: true },
    });
  });

  it("says why when one can't be marked done, and keeps it in the list", async () => {
    fakeApi({
      'GET /api/dashboard': makeDashboard({ follow_ups: [overdue] }),
      'PATCH /api/activities/21': () => ({ status: 404, body: { detail: "This activity doesn't exist." } }),
    });
    renderAt('/');
    await userEvent.click(await screen.findByRole('button', { name: 'Mark done: Send the revised quote' }));
    expect(await screen.findByText("This activity doesn't exist.")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark done: Send the revised quote' })).toBeEnabled();
  });

  it('says when there are none', async () => {
    await showDashboard({ follow_ups: [] });
    expect(screen.getByText('No follow-ups due in the next 7 days.')).toBeInTheDocument();
  });
});

describe('recent activity (DASH-7)', () => {
  it('lists the newest entries by day, each linking to its deal or contact', async () => {
    await showDashboard({
      recent: [
        makeActivity({
          id: 33,
          kind: 'stage_change',
          description: 'Moved from Proposal to Negotiation',
          from_stage: 'proposal',
          to_stage: 'negotiation',
          occurred_at: '2026-11-25T10:05:00',
        }),
        makeActivity({
          id: 32,
          kind: 'note',
          description: 'Prefers email.',
          deal_id: null,
          deal_name: null,
          contact_id: 7,
          contact_name: 'Dana Ortiz',
          occurred_at: '2026-11-25T09:00:00',
        }),
        makeActivity({ id: 31, description: 'Pricing call.', occurred_at: '2026-11-24T15:30:00' }),
      ],
    });
    const recent = panel('Recent activity');
    expect(
      within(recent)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['Nov 25, 2026', 'Nov 24, 2026']);
    expect(
      within(recent)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      '10:05 AMNorthgate renewalProposal to Negotiation',
      '9:00 AMNote with Dana OrtizPrefers email.',
      '3:30 PMCall on Northgate renewalPricing call.',
    ]);
    expect(within(recent).getAllByRole('link', { name: 'Northgate renewal' })[0]).toHaveAttribute('href', '/deals/9');
    expect(within(recent).getByRole('link', { name: 'Dana Ortiz' })).toHaveAttribute('href', '/contacts/7');
  });

  it('says when nothing has happened yet', async () => {
    await showDashboard({ recent: [] });
    expect(screen.getByText('Nothing has happened yet.')).toBeInTheDocument();
  });
});
