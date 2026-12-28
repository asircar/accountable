import { describe, expect, it } from 'vitest';
import {
  addDaysISO,
  centsToDollarsInput,
  dollarsToCents,
  formatDate,
  formatDateTime,
  formatMoney,
  formatMoneyShort,
  formatPercent,
  formatTime,
  initials,
  parseDate,
  plural,
  todayISO,
} from '../src/lib/format';

describe('dates and times, US style (GEN-10)', () => {
  it('runs in a time zone west of UTC, where date bugs show', () => {
    expect(new Date(2026, 0, 15).getTimezoneOffset()).toBe(480);
  });

  it('shows a date as Nov 24, 2026', () => {
    expect(formatDate('2026-11-24')).toBe('Nov 24, 2026');
    expect(formatDate('2026-01-01')).toBe('Jan 1, 2026');
  });

  it("doesn't move a date by a day west of UTC", () => {
    // new Date('2026-11-24') would be Nov 23 here.
    expect(parseDate('2026-11-24').getDate()).toBe(24);
    expect(formatDate('2026-12-31')).toBe('Dec 31, 2026');
  });

  it('shows a time as 3:30 PM, with a plain space', () => {
    expect(formatTime('2026-11-24T15:30:00')).toBe('3:30 PM');
    expect(formatTime('2026-11-24T09:05:00')).toBe('9:05 AM');
    expect(formatTime('2026-11-24T00:00:00')).toBe('12:00 AM');
  });

  it('shows both together as Nov 24, 2026, 3:30 PM', () => {
    expect(formatDateTime('2026-11-24T15:30:00')).toBe('Nov 24, 2026, 3:30 PM');
  });

  it("reads times without an offset as the computer's own time", () => {
    expect(formatDateTime('2026-03-08T02:30:00')).toMatch(/^Mar 8, 2026, /);
  });

  it('keeps the clock time as it is when there is an offset', () => {
    expect(formatDateTime('2026-11-24T15:30:00Z')).toBe('Nov 24, 2026, 3:30 PM');
    expect(formatDateTime('2026-11-24T15:30:00.250+05:30')).toBe('Nov 24, 2026, 3:30 PM');
  });

  it('adds days across a month end and a daylight saving change', () => {
    expect(addDaysISO('2026-11-25', 30)).toBe('2026-12-25');
    expect(addDaysISO('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDaysISO('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDaysISO('2028-02-28', 1)).toBe('2028-02-29');
  });

  it("knows today's date in the computer's time zone", () => {
    expect(todayISO(new Date(2026, 10, 25, 23, 30))).toBe('2026-11-25');
  });
});

describe('money (GEN-11)', () => {
  it('shows dollars, with cents only when there are any', () => {
    expect(formatMoney(1_250_000)).toBe('$12,500');
    expect(formatMoney(1_250_050)).toBe('$12,500.50');
    expect(formatMoney(0)).toBe('$0');
    expect(formatMoney(15_000_000_00)).toBe('$15,000,000');
  });

  it('shortens chart axes', () => {
    expect(formatMoneyShort(1_250_000)).toBe('$12.5K');
    expect(formatMoneyShort(120_000_000)).toBe('$1.2M');
    expect(formatMoneyShort(15_000_000)).toBe('$150K');
    expect(formatMoneyShort(90_000)).toBe('$900');
    expect(formatMoneyShort(0)).toBe('$0');
    expect(formatMoneyShort(-1_250_000)).toBe('-$12.5K');
  });

  it('turns typed dollars into cents exactly', () => {
    expect(dollarsToCents('12500')).toBe(1_250_000);
    expect(dollarsToCents('$12,500.50')).toBe(1_250_050);
    expect(dollarsToCents('0.1')).toBe(10);
    expect(dollarsToCents('19.99')).toBe(1999);
    expect(dollarsToCents('1,234,567.89')).toBe(123_456_789);
    expect(dollarsToCents(' 42 ')).toBe(4200);
  });

  it("refuses what isn't an amount", () => {
    for (const bad of ['', 'abc', '-5', '12.345', '1.2.3', '$']) expect(dollarsToCents(bad)).toBeNull();
  });

  it('puts cents back into a form field', () => {
    expect(centsToDollarsInput(1_250_000)).toBe('12500');
    expect(centsToDollarsInput(1_250_005)).toBe('12500.05');
  });
});

describe('small helpers', () => {
  it('shows percentages, initials and counts', () => {
    expect(formatPercent(40)).toBe('40%');
    expect(initials('Dana Ortiz')).toBe('DO');
    expect(initials('Cher')).toBe('C');
    expect(initials('Mary Ann de Silva')).toBe('MS');
    expect(initials(null)).toBe('');
    expect(plural(1, 'contact')).toBe('1 contact');
    expect(plural(3, 'activity', 'activities')).toBe('3 activities');
    expect(plural(1200, 'deal')).toBe('1,200 deals');
  });
});
