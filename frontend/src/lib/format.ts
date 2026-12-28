// Money, dates and times, shown US style (GEN-10, GEN-11).
//
// Dates from the API are calendar dates ("2026-11-24"). `new Date("2026-11-24")`
// would read that as midnight UTC, which is Nov 23 in the US, so dates are read
// here as local calendar dates instead. Times come without an offset and mean the
// computer's own local time.

const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const DATE_NO_YEAR = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const WEEKDAY_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const TIME = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short' });
const MONTH_LONG = new Intl.DateTimeFormat('en-US', { month: 'long' });
const MONTH_YEAR = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });

/** Newer browsers put a narrow no-break space before AM and PM. Plain spaces read the same and copy better. */
function plainSpaces(text: string): string {
  return text.replace(/[\u202f\u00a0]/g, ' ');
}

/** "2026-11-24" as a local calendar date. */
export function parseDate(iso: string): Date {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** "2026-11-24T15:30:00" as a local time. */
export function parseDateTime(iso: string): Date {
  const [datePart, timePart = '00:00:00'] = iso.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute, second] = timePart
    .replace(/(Z|[+-]\d\d:?\d\d)$/, '')
    .split(':')
    .map(Number);
  return new Date(year, month - 1, day, hour || 0, minute || 0, Math.floor(second || 0));
}

function asDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  return value.length > 10 ? parseDateTime(value) : parseDate(value);
}

/** Nov 24, 2026 */
export function formatDate(value: string | Date): string {
  return DATE.format(asDate(value));
}

/** Nov 24 */
export function formatDateShort(value: string | Date): string {
  return DATE_NO_YEAR.format(asDate(value));
}

/** Wednesday, Nov 25, 2026 */
export function formatLongDate(value: string | Date): string {
  return WEEKDAY_DATE.format(asDate(value));
}

/** 3:30 PM */
export function formatTime(value: string | Date): string {
  return plainSpaces(TIME.format(asDate(value)));
}

/** Nov 24, 2026, 3:30 PM */
export function formatDateTime(value: string | Date): string {
  return `${formatDate(value)}, ${formatTime(value)}`;
}

/** Nov, for chart axes */
export function formatMonth(value: string | Date): string {
  return MONTH.format(asDate(value));
}

/** November */
export function formatMonthLong(value: string | Date): string {
  return MONTH_LONG.format(asDate(value));
}

/** November 2026 */
export function formatMonthYear(value: string | Date): string {
  return MONTH_YEAR.format(asDate(value));
}

/** $12,500, or $12,500.50 when there are cents. */
export function formatMoney(cents: number): string {
  const hasCents = Math.round(cents) % 100 !== 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(Math.round(cents) / 100);
}

/** $12.5K, $1.2M, for chart axes only. */
export function formatMoneyShort(cents: number): string {
  const dollars = Math.round(cents / 100);
  const sign = dollars < 0 ? '-' : '';
  const abs = Math.abs(dollars);
  const trim = (n: number) => n.toFixed(1).replace(/\.0$/, '');
  if (abs >= 1_000_000) return `${sign}$${trim(abs / 1_000_000)}M`;
  if (abs >= 1_000) return `${sign}$${trim(abs / 1_000)}K`;
  return `${sign}$${abs}`;
}

/** 40% */
export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

/** 12,345 */
export function formatCount(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

/**
 * Dollars as typed into a form ("$12,500.50", "12500") to cents, exactly, with no
 * floating-point rounding. Returns null when it isn't an amount.
 */
export function dollarsToCents(typed: string): number | null {
  const cleaned = typed.trim().replace(/^\$/, '').replace(/,/g, '').trim();
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return null;
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? '').padEnd(2, '0'));
  if (!Number.isSafeInteger(whole * 100 + fraction)) return null;
  return whole * 100 + fraction;
}

/** Cents to what goes in a form field: "12500" or "12500.50". */
export function centsToDollarsInput(cents: number): string {
  const whole = Math.floor(cents / 100);
  const fraction = cents % 100;
  return fraction ? `${whole}.${String(fraction).padStart(2, '0')}` : String(whole);
}

/** Today's date in the computer's time zone, as "2026-11-25". Only for filling in forms. */
export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** A calendar date some days later, as "2026-12-25". */
export function addDaysISO(iso: string, days: number): string {
  const date = parseDate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** Initials for an avatar: "Dana Ortiz" is "DO". */
export function initials(name: string | null | undefined): string {
  if (!name) return '';
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

/** "1 contact", "3 contacts" */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${formatCount(count)} ${count === 1 ? one : many}`;
}
