import { Locale, type LocaleMessageKey } from "../../utilities/Locale.js";
import { addDays, addMonths, daysInMonth, parseISODate, startOfWeek, toISODate, weekStartDay } from "../calendar/dates.js";

/** A built-in quick range, named so it can be listed in the `presets` attribute. */
export type DateRangePresetName =
  | 'today' | 'yesterday'
  | 'last7Days' | 'last30Days'
  | 'last3Months' | 'last6Months'
  | 'thisWeek' | 'lastWeek'
  | 'thisMonth' | 'lastMonth'
  | 'thisYear';

/**
 * A quick range the app defines — a fiscal quarter, "since the last release". `range` runs when
 * the preset is drawn and when it is picked, so a relative range stays current. It returns the
 * two ends as `Date`s (local calendar days) or ISO `YYYY-MM-DD` strings, in either order. `null` leaves that end
 * open — «since the last release» — in a picker with `open-ended`; in another picker such a preset is disabled.
 */
export interface DateRangePreset {
  label: string;
  range: () => [Date | string | null, Date | string | null];
}

/** What the `presets` property takes — built-in names and app-defined presets, in display order. */
export type DateRangePresetOption = DateRangePresetName | DateRangePreset;

/** A preset ready to draw: its label and its two ISO ends, earliest first (`''` = open). */
export interface ResolvedPreset {
  label: string;
  start: string;
  end: string;
}

/** `weekStart` is the locale's first day of the week (0 = Sunday … 6 = Saturday) — the same value the calendar grid draws. */
type Builtin = { key: LocaleMessageKey; range: (today: Date, weekStart: number) => [Date, Date] };

const endOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), daysInMonth(d));
/**
 * The first day of the `n` months ending `d`: the same day `n` months back, plus one. A day the earlier month lacks
 * clamps to its last day — the 3 months ending May 31 start on March 1, not on a "February 31".
 */
const monthsEnding = (d: Date, n: number) => {
  const back = addMonths(d, -n);
  return addDays(new Date(back.getFullYear(), back.getMonth(), Math.min(d.getDate(), daysInMonth(back))), 1);
};

/** Built-in ranges as pure functions of "today" (a local calendar day). Both ends are inclusive. */
export const BUILTIN_PRESETS: Record<DateRangePresetName, Builtin> = {
  today: { key: 'today', range: t => [t, t] },
  yesterday: { key: 'yesterday', range: t => [addDays(t, -1), addDays(t, -1)] },
  last7Days: { key: 'last7Days', range: t => [addDays(t, -6), t] },
  last30Days: { key: 'last30Days', range: t => [addDays(t, -29), t] },
  last3Months: { key: 'last3Months', range: t => [monthsEnding(t, 3), t] },
  last6Months: { key: 'last6Months', range: t => [monthsEnding(t, 6), t] },
  thisWeek: { key: 'thisWeek', range: (t, w) => [startOfWeek(t, w), addDays(startOfWeek(t, w), 6)] },
  lastWeek: { key: 'lastWeek', range: (t, w) => [addDays(startOfWeek(t, w), -7), addDays(startOfWeek(t, w), -1)] },
  thisMonth: { key: 'thisMonth', range: t => [addMonths(t, 0), endOfMonth(t)] },
  lastMonth: { key: 'lastMonth', range: t => [addMonths(t, -1), endOfMonth(addMonths(t, -1))] },
  thisYear: { key: 'thisYear', range: t => [new Date(t.getFullYear(), 0, 1), new Date(t.getFullYear(), 11, 31)] },
};

const toISO = (v: Date | string | null) => (v === null ? '' : typeof v === 'string' ? toISODate(parseISODate(v)) : toISODate(v));

/**
 * Resolves the `presets` list against `today` — labels through the active locale, ends as ISO
 * days earliest first. An unknown name is skipped and reported through `onUnknown`.
 */
export function resolvePresets(
  options: readonly DateRangePresetOption[],
  today: Date,
  onUnknown?: (name: string) => void,
): ResolvedPreset[] {
  const out: ResolvedPreset[] = [];
  const weekStart = weekStartDay(Locale.get());
  for (const option of options) {
    if (typeof option === 'string') {
      const builtin = BUILTIN_PRESETS[option as DateRangePresetName];
      if (!builtin) { onUnknown?.(option); continue; }
      const [a, b] = builtin.range(today, weekStart);
      out.push(ordered(Locale.getValue(builtin.key), toISODate(a), toISODate(b)));
    } else {
      const [a, b] = option.range();
      out.push(ordered(option.label, toISO(a), toISO(b)));
    }
  }
  return out;
}

function ordered(label: string, a: string, b: string): ResolvedPreset {
  return a <= b || !b ? { label, start: a, end: b } : { label, start: b, end: a };
}
