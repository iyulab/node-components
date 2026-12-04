import { describe, expect, it } from 'vitest';
import { formatRelativeTime } from '../../src/utilities/format.js';
import { relativeChangesIn } from '../../src/utilities/relativeTime.js';

const now = new Date(2026, 11, 4, 15, 30, 0); // local Friday afternoon
const MIN = 60_000;
const HOUR = 60 * MIN;
const at = (ms: number) => new Date(now.getTime() + ms);
const en = (value: Date | string, options = {}) => formatRelativeTime(value, { now, ...options }, 'en');

describe('formatRelativeTime', () => {
  it('is "now" under a minute, on either side', () => {
    expect(en(at(-59_000))).toBe('now');
    expect(en(at(0))).toBe('now');
    expect(en(at(59_000))).toBe('now');
  });

  it('counts whole minutes and hours, past and future', () => {
    expect(en(at(-MIN))).toBe('1 minute ago');
    expect(en(at(-59 * MIN - 59_000))).toBe('59 minutes ago');
    expect(en(at(-HOUR))).toBe('1 hour ago');
    expect(en(at(3 * HOUR))).toBe('in 3 hours');
    expect(en(at(-23 * HOUR))).toBe('23 hours ago');
  });

  it('goes by the calendar from a day on', () => {
    expect(en(new Date(2026, 11, 3, 0, 5))).toBe('yesterday');          // 39 hours
    expect(en(new Date(2026, 11, 2, 23, 50))).toBe('2 days ago');       // 39 hours and a quarter
    expect(en(new Date(2026, 11, 5, 23, 0))).toBe('tomorrow');
  });

  it('counts months and years instead of naming the last one', () => {
    expect(en(new Date(2026, 10, 5))).toBe('29 days ago');
    expect(en(new Date(2026, 10, 4))).toBe('1 month ago');
    expect(en(new Date(2025, 11, 5))).toBe('11 months ago');
    expect(en(new Date(2025, 11, 4))).toBe('1 year ago');
    expect(en(new Date(2029, 0, 1))).toBe('in 2 years');
  });

  it('reads a YYYY-MM-DD value as a day, not as midnight', () => {
    expect(en('2026-12-04')).toBe('today');
    expect(en('2026-12-03')).toBe('yesterday');
    expect(en('2026-12-07')).toBe('in 3 days');
  });

  it('writes the date beyond maxDays', () => {
    expect(en(new Date(2026, 10, 27, 23, 0), { maxDays: 7 })).toBe('7 days ago');
    expect(en(new Date(2026, 10, 26, 23, 0), { maxDays: 7 })).toBe('Nov 26, 2026');
    expect(en(new Date(2026, 10, 26), { maxDays: 7, absolute: { month: 'numeric', day: 'numeric' } })).toBe('11/26');
    expect(en(new Date(2026, 11, 3, 23, 0), { maxDays: 0 })).toBe('Dec 3, 2026');
  });

  it('speaks the locale and degrades on a value that is no date', () => {
    expect(formatRelativeTime(at(-3 * MIN), { now }, 'ko')).toBe('3분 전');
    expect(en('2026-02-30')).toBe('2026-02-30');
    expect(en('soon')).toBe('soon');
  });
});

describe('relativeChangesIn', () => {
  /** The wording stays the same until just before the wait is over and may differ right after it. */
  const cases: [string, number, string][] = [
    ['seconds ago', -20_000, '1 minute ago'],
    ['minutes ago', -(5 * MIN + 10_000), '6 minutes ago'],
    ['the last minute before an hour', -(59 * MIN + 10_000), '1 hour ago'],
    ['hours ago', -(2 * HOUR + 10 * MIN), '3 hours ago'],
    ['seconds ahead', 20_000, '1 minute ago'],
    ['minutes ahead', 5 * MIN + 10_000, 'in 4 minutes'],
    ['exactly an hour ahead', HOUR, 'in 59 minutes'],
    ['a day and a bit ahead', 25 * HOUR, 'in 23 hours'],
  ];
  it.each(cases)('%s', (_name, offset, after) => {
    const when = at(offset);
    const wait = relativeChangesIn(when, false, now);
    const text = (ms: number) => formatRelativeTime(when, { now: now.getTime() + ms }, 'en');
    expect(wait).toBeGreaterThan(0);
    expect(text(wait - 1)).toBe(text(0));
    expect(text(wait)).toBe(after);
  });

  it('waits for midnight when the wording is a day', () => {
    const midnight = new Date(2026, 11, 5).getTime() - now.getTime();
    expect(relativeChangesIn(new Date(2026, 11, 1), false, now)).toBe(midnight);
    expect(relativeChangesIn(new Date(2026, 11, 4), true, now)).toBe(midnight);
  });
});
