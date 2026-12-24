import { readDateValue } from './dateValue.js';

/**
 * How far a moment is from now, in the unit a person would say it in, and when that wording next changes.
 * Shared by `formatRelativeTime` and `u-relative-time`; not part of the public entry.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Resolves a Date or date string to a Date (and whether it names a whole day) — through {@link readDateValue}, so a `YYYY-MM-DD` day is local
 * midnight (not UTC midnight, which is the previous day west of Greenwich), a date-time without an offset is
 * local wall clock, and one with an offset is that instant. ISO-shaped text that names no real day
 * (`2026-02-30`) is an invalid `Date` — not March 2. Other text goes to the platform parser, as it always did.
 */
export function resolveMoment(value: Date | string): { date: Date; dayOnly: boolean } {
  const read = readDateValue(value);
  if (read) return { date: read.date, dayOnly: read.kind === 'plainDate' };
  const date = typeof value === 'string' && !/^\d{4}-\d{2}-\d{2}/.test(value.trim()) ? new Date(value) : new Date(NaN);
  return { date, dayOnly: false };
}

export interface RelativeDistance {
  /** Signed: negative is the past. */
  value: number;
  unit: 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year';
}

/** Calendar days from `now` to `when` in local time — signed, so yesterday is `-1` whatever the hour. */
export function calendarDays(when: Date, now: Date): number {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((day(when) - day(now)) / DAY);
}

/** Whole calendar months between two moments, unsigned. */
function fullMonths(a: Date, b: Date): number {
  const [from, to] = a <= b ? [a, b] : [b, a];
  const months = (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth();
  return to.getDate() < from.getDate() ? months - 1 : months;
}

/**
 * Under a minute either way is "now" (a server's clock is rarely exactly the viewer's), then whole minutes and hours,
 * and from a day on the calendar decides: 47 hours can be yesterday or two days ago. A calendar day (`dayOnly`) has no
 * hour to count from.
 */
export function relativeDistance(when: Date, dayOnly: boolean, now: Date): RelativeDistance {
  const days = calendarDays(when, now);
  if (!dayOnly) {
    const diff = when.getTime() - now.getTime();
    const size = Math.abs(diff);
    if (size < MINUTE) return { value: 0, unit: 'second' };
    if (size < HOUR) return { value: Math.trunc(diff / MINUTE), unit: 'minute' };
    if (size < DAY || days === 0) return { value: Math.trunc(diff / HOUR), unit: 'hour' };
  }
  const months = fullMonths(when, now);
  if (months < 1) return { value: days, unit: 'day' };
  const sign = days < 0 ? -1 : 1;
  return months < 12 ? { value: sign * months, unit: 'month' } : { value: sign * Math.floor(months / 12), unit: 'year' };
}

/** Milliseconds until `relativeDistance` can give another answer. Never more than the rest of the local day. */
export function relativeChangesIn(when: Date, dayOnly: boolean, now: Date): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();
  if (dayOnly) return midnight;
  const diff = when.getTime() - now.getTime();
  const size = Math.abs(diff);
  const unit = size < HOUR ? MINUTE : HOUR;
  let wait: number;
  if (diff <= 0) wait = size < DAY ? unit - (size % unit) : midnight;
  else if (size < MINUTE) wait = size + MINUTE;
  else if (size < DAY) wait = (size % unit) + 1;
  else wait = size - DAY + 1;
  return Math.min(wait, midnight);
}

/** Milliseconds until a distance counted in whole minutes reads differently — up to a minute. */
export function minuteChangesIn(when: Date, now: Date): number {
  const diff = when.getTime() - now.getTime();
  return diff > 0 ? diff % MINUTE || MINUTE : MINUTE - (-diff % MINUTE);
}
