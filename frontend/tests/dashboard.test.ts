import { describe, expect, it } from 'vitest';
import type { Dashboard, TimelineEntry } from '../src/api/types';
import { bestMonth, byDay, change, followUpGroups, monthSeries, niceAxis, stageShares } from '../src/lib/dashboard';

const months: Dashboard['months'] = [
  { month: '2025-12-01', revenue_cents: 300_000, deals_won: 1 },
  { month: '2026-01-01', revenue_cents: 0, deals_won: 0 },
  { month: '2026-02-01', revenue_cents: 900_000, deals_won: 3 },
  { month: '2026-11-01', revenue_cents: 1_500_000, deals_won: 2 },
];

function entry(id: number, fields: Partial<TimelineEntry>): TimelineEntry {
  return {
    id,
    kind: 'call',
    description: `Entry ${id}`,
    from_stage: null,
    to_stage: null,
    occurred_at: '2026-11-25T10:00:00',
    follow_up_date: null,
    follow_up_done: false,
    follow_up_state: null,
    contact_id: 1,
    contact_name: 'Dana',
    deal_id: null,
    deal_name: null,
    ...fields,
  };
}

describe("the dashboard's data", () => {
  it('turns the months into chart points, with this month marked and years under January and the first month', () => {
    const points = monthSeries(months);
    expect(points.map((p) => [p.label, p.year, p.revenue, p.won, p.current, p.showYear])).toEqual([
      ['Dec', 2025, 3000, 1, false, true],
      ['Jan', 2026, 0, 0, false, true],
      ['Feb', 2026, 9000, 3, false, false],
      ['Nov', 2026, 15000, 2, true, false],
    ]);
    expect(bestMonth(points)).toBe(3);
  });

  it('puts the chart axes in round steps, with room above the highest value', () => {
    expect(niceAxis(248_000, 6)).toEqual({
      max: 300_000,
      ticks: [0, 50_000, 100_000, 150_000, 200_000, 250_000, 300_000],
    });
    expect(niceAxis(353_000, 6)).toEqual({ max: 400_000, ticks: [0, 100_000, 200_000, 300_000, 400_000] });
    expect(niceAxis(6)).toEqual({ max: 8, ticks: [0, 2, 4, 6, 8] });
    expect(niceAxis(19)).toEqual({ max: 25, ticks: [0, 5, 10, 15, 20, 25] });
    // Nothing won: whole-number steps, never fractions of a deal or a dollar.
    expect(niceAxis(0)).toEqual({ max: 2, ticks: [0, 1, 2] });
  });

  it('compares this month with last month', () => {
    expect(change(1_500_000, 1_000_000)).toEqual({ percent: 50, up: true });
    expect(change(500_000, 1_000_000)).toEqual({ percent: 50, up: false });
    expect(change(500_000, 0)).toBeNull();
  });

  it("works out each open stage's share of the pipeline", () => {
    const shares = stageShares([
      { stage: 'new', count: 2, value_cents: 100_000, expected_cents: 5_000 },
      { stage: 'qualified', count: 1, value_cents: 300_000, expected_cents: 60_000 },
      { stage: 'proposal', count: 0, value_cents: 0, expected_cents: 0 },
      { stage: 'negotiation', count: 0, value_cents: 0, expected_cents: 0 },
    ]);
    expect(shares.map((s) => [s.name, s.share, s.probability])).toEqual([
      ['New', 25, 5],
      ['Qualified', 75, 20],
      ['Proposal', 0, 40],
      ['Negotiation', 0, 70],
    ]);
    expect(shares[0].color).toBe('#06D6A0');
  });

  it('gives every stage a share of 0 when there are no open deals', () => {
    const shares = stageShares([
      { stage: 'new', count: 0, value_cents: 0, expected_cents: 0 },
      { stage: 'qualified', count: 0, value_cents: 0, expected_cents: 0 },
    ]);
    expect(shares.map((s) => s.share)).toEqual([0, 0]);
  });

  it('groups follow-ups into Overdue, Today and Next 7 days, leaving out empty groups (DASH-6)', () => {
    const groups = followUpGroups([
      entry(1, { follow_up_state: 'overdue', follow_up_date: '2026-11-20' }),
      entry(2, { follow_up_state: 'soon', follow_up_date: '2026-11-28' }),
      entry(3, { follow_up_state: 'overdue', follow_up_date: '2026-11-24' }),
    ]);
    expect(groups.map((g) => [g.title, g.items.map((i) => i.id)])).toEqual([
      ['Overdue', [1, 3]],
      ['Next 7 days', [2]],
    ]);
  });

  it('groups recent activity by day, newest first', () => {
    const days = byDay([
      entry(1, { occurred_at: '2026-11-25T15:00:00' }),
      entry(2, { occurred_at: '2026-11-25T09:00:00' }),
      entry(3, { occurred_at: '2026-11-24T17:00:00' }),
    ]);
    expect(days.map((d) => [d.day, d.items.map((i) => i.id)])).toEqual([
      ['2026-11-25', [1, 2]],
      ['2026-11-24', [3]],
    ]);
  });
});
