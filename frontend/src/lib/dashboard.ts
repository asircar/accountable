// Turns the dashboard's reply into what each chart and list shows, as plain
// functions so they can be tested.

import type { Dashboard, TimelineEntry } from '../api/types';
import { formatMonth, parseDate } from './format';
import { stageOf, type Stage } from './stages';

export interface MonthPoint {
  key: string;
  label: string;
  year: number;
  /** Dollars, for the axis. */
  revenue: number;
  revenueCents: number;
  won: number;
  current: boolean;
  /** Show the year under January and the first month, as the mockup does. */
  showYear: boolean;
}

export function monthSeries(months: Dashboard['months']): MonthPoint[] {
  return months.map((m, i) => {
    const date = parseDate(m.month);
    const label = formatMonth(m.month);
    return {
      key: m.month,
      label,
      year: date.getFullYear(),
      revenue: m.revenue_cents / 100,
      revenueCents: m.revenue_cents,
      won: m.deals_won,
      current: i === months.length - 1,
      showYear: i === 0 || date.getMonth() === 0,
    };
  });
}

/** This month against last month, as a whole percentage. Null when last month had nothing. */
export function change(current: number, previous: number): { percent: number; up: boolean } | null {
  if (previous === 0) return null;
  const percent = Math.round(((current - previous) / previous) * 100);
  return { percent: Math.abs(percent), up: percent >= 0 };
}

/**
 * The top of a chart's axis and its gridlines, in round steps (1, 2, 2.5 or 5
 * times a power of ten), with at most maxSteps of them, as the mockup works it
 * out. The top sits at least 8% above the largest value, so the label over the
 * highest point fits. Steps are never under 1, so counts stay whole numbers.
 */
export function niceAxis(largest: number, maxSteps = 5): { max: number; ticks: number[] } {
  const target = Math.max(largest, 1) * 1.08;
  const magnitude = Math.pow(10, Math.floor(Math.log10(target / maxSteps)));
  let step = 1;
  let steps = 1;
  for (const m of [1, 2, 2.5, 5, 10, 20]) {
    step = Math.max(m * magnitude, 1);
    steps = Math.ceil(target / step);
    if (steps <= maxSteps) break;
  }
  return { max: steps * step, ticks: Array.from({ length: steps + 1 }, (_, i) => i * step) };
}

/** The month with the most revenue, for its label on the line. */
export function bestMonth(points: MonthPoint[]): number {
  return points.reduce((best, p, i) => (p.revenueCents > points[best].revenueCents ? i : best), 0);
}

export interface StageShare {
  stage: Stage;
  name: string;
  color: string;
  count: number;
  valueCents: number;
  expectedCents: number;
  probability: number;
  /** Share of the open pipeline's value, 0 to 100. */
  share: number;
}

export function stageShares(pipeline: Dashboard['pipeline']): StageShare[] {
  const total = pipeline.reduce((sum, s) => sum + s.value_cents, 0);
  return pipeline.map((s) => ({
    stage: s.stage,
    name: stageOf(s.stage).name,
    color: stageOf(s.stage).color,
    count: s.count,
    valueCents: s.value_cents,
    expectedCents: s.expected_cents,
    probability: stageOf(s.stage).probability,
    share: total ? (s.value_cents / total) * 100 : 0,
  }));
}

export interface FollowUpGroup {
  key: 'overdue' | 'today' | 'soon';
  title: string;
  items: TimelineEntry[];
}

/** Overdue first, then today, then the next 7 days (DASH-6). Empty groups are left out. */
export function followUpGroups(followUps: TimelineEntry[]): FollowUpGroup[] {
  const groups: FollowUpGroup[] = [
    { key: 'overdue', title: 'Overdue', items: followUps.filter((f) => f.follow_up_state === 'overdue') },
    { key: 'today', title: 'Today', items: followUps.filter((f) => f.follow_up_state === 'today') },
    { key: 'soon', title: 'Next 7 days', items: followUps.filter((f) => f.follow_up_state === 'soon') },
  ];
  return groups.filter((g) => g.items.length > 0);
}

/** Recent activity grouped by day, newest first. */
export function byDay(entries: TimelineEntry[]): { day: string; items: TimelineEntry[] }[] {
  const days: { day: string; items: TimelineEntry[] }[] = [];
  for (const entry of entries) {
    const day = entry.occurred_at.slice(0, 10);
    const last = days[days.length - 1];
    if (last && last.day === day) last.items.push(entry);
    else days.push({ day, items: [entry] });
  }
  return days;
}
