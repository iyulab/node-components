import { Locale, type LocaleTag } from './Locale.js';
import { calendarDays, relativeDistance, resolveMoment } from './relativeTime.js';

/**
 * Wraps `Intl.NumberFormat` with the active locale (`Locale.get()` if omitted).
 */
export function formatNumber(
  value: number,
  options?: Intl.NumberFormatOptions,
  locale?: LocaleTag,
): string {
  return new Intl.NumberFormat(locale ?? Locale.get(), options).format(value);
}

/**
 * Formats a number as currency. The `currency` code is **required and has no default** —
 * the caller must always specify it (e.g. `'KRW'`, `'USD'`). Currency selection is domain knowledge,
 * and this utility does not assume a default.
 *
 * @note If `options` contains `currency` or `style`, they will override the explicit `currency` argument.
 */
export function formatCurrency(
  value: number,
  currency: string,
  options?: Intl.NumberFormatOptions,
  locale?: LocaleTag,
): string {
  return new Intl.NumberFormat(locale ?? Locale.get(), {
    style: 'currency',
    currency,
    ...options,
  }).format(value);
}

/**
 * Wraps `Intl.DateTimeFormat` with the active locale. Accepts a Date object or
 * an ISO `YYYY-MM-DD` date string (parsed as local time, not UTC).
 *
 * A value that can't be resolved to a real date (malformed string, or an
 * already-Invalid `Date`) degrades to `String(value)` rather than throwing —
 * `Intl.DateTimeFormat.format()` throws `RangeError` on an Invalid Date, and this
 * utility is called from render paths where an uncaught throw blanks the whole
 * component.
 *
 * ⚠This degrade is **deliberately not symmetric** with {@link formatCurrency}, which
 * throws `RangeError` on an invalid currency code. A date arrives as *data* — from an
 * API, a user, a stale cache — so a bad one is an expected runtime state. A currency
 * code is written by the developer at the call site, so a bad one is a bug that should
 * surface at the first render rather than be papered over with a wrong-looking amount.
 */
export function formatDate(
  value: Date | string,
  options?: Intl.DateTimeFormatOptions,
  locale?: LocaleTag,
): string {
  const date = resolveMoment(value).date;
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(locale ?? Locale.get(), options).format(date);
}

/**
 * Formats a date range with the active locale, via `Intl.DateTimeFormat#formatRange` — the
 * locale decides the separator and drops the parts the two ends share (`Mar 6 – Apr 3, 2026`,
 * `2026. 3. 6. ~ 4. 3.`). Accepts Date objects or ISO `YYYY-MM-DD` strings (local time).
 *
 * Like {@link formatDate}, an end that can't be resolved to a real date degrades instead of
 * throwing: both invalid → the two raw values joined with ` – `; one invalid → that raw value
 * stands in for its formatted side.
 */
export function formatDateRange(
  start: Date | string,
  end: Date | string,
  options?: Intl.DateTimeFormatOptions,
  locale?: LocaleTag,
): string {
  const a = resolveMoment(start).date;
  const b = resolveMoment(end).date;
  const okA = !Number.isNaN(a.getTime());
  const okB = !Number.isNaN(b.getTime());
  const formatter = new Intl.DateTimeFormat(locale ?? Locale.get(), options);
  if (okA && okB) return a.getTime() <= b.getTime() ? formatter.formatRange(a, b) : formatter.formatRange(b, a);
  return `${okA ? formatter.format(a) : String(start)} – ${okB ? formatter.format(b) : String(end)}`;
}

export interface RelativeTimeOptions {
  /** The moment to count from. Defaults to the current time. */
  now?: Date | number;
  /**
   * Relative words only within this many calendar days of `now`; beyond it the date itself is written. Unset, the words go on
   * into months and years. `0` keeps them for today.
   */
  maxDays?: number;
  /** How the date is written beyond `maxDays`. Defaults to `{ dateStyle: 'medium' }`. */
  absolute?: Intl.DateTimeFormatOptions;
}

/**
 * How long ago — or how far ahead — a moment is, in the words of the active locale: `now`, `3 minutes ago`,
 * `in 2 hours`, `yesterday`, `5 months ago`.
 *
 * Less than a minute either way is `now`, so a moment slightly ahead of the viewer's clock does not read as the future.
 * From a day on the local calendar decides, not the hours. A `YYYY-MM-DD` value is a calendar day and reads `today`,
 * `yesterday`, `in 3 days`. A value that names no real date degrades to `String(value)`, like {@link formatDate}.
 */
export function formatRelativeTime(
  value: Date | string,
  options: RelativeTimeOptions = {},
  locale?: LocaleTag,
): string {
  const { date, dayOnly } = resolveMoment(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const now = new Date(options.now ?? Date.now());
  if (options.maxDays !== undefined && Math.abs(calendarDays(date, now)) > options.maxDays) {
    return formatDate(date, options.absolute ?? { dateStyle: 'medium' }, locale);
  }
  const { value: distance, unit } = relativeDistance(date, dayOnly, now);
  // "last month" names a calendar month, and 45 days ago can be the one before it — months and years are counted.
  const numeric = unit === 'month' || unit === 'year' ? 'always' : 'auto';
  return new Intl.RelativeTimeFormat(locale ?? Locale.get(), { numeric }).format(distance, unit);
}

/**
 * Writes a length of time in the locale's words, to the minute — `4 hours 52 minutes`, `2 days 3 hours`, `0 minutes`.
 *
 * The two largest units only, and a unit that is zero is left out. Part of a minute is dropped, and the sign too: how far
 * apart two moments are, not which comes first — for that use {@link formatRelativeTime}.
 */
export function formatDuration(ms: number, locale?: LocaleTag): string {
  if (!Number.isFinite(ms)) return String(ms);
  const minutes = Math.floor(Math.abs(ms) / 60_000);
  const parts: [number, 'day' | 'hour' | 'minute'][] = [
    [Math.floor(minutes / 1440), 'day'],
    [Math.floor(minutes / 60) % 24, 'hour'],
    [minutes % 60, 'minute'],
  ];
  const from = parts.findIndex(([value]) => value > 0);
  const shown = from < 0 ? [parts[2]] : parts.slice(from, from + 2).filter(([value]) => value > 0);
  const tag = locale ?? Locale.get();
  return new Intl.ListFormat(tag, { type: 'unit', style: 'narrow' }).format(
    shown.map(([value, unit]) => new Intl.NumberFormat(tag, { style: 'unit', unit, unitDisplay: 'long' }).format(value)),
  );
}

/** The decimal separator `Intl.NumberFormat` writes for `locale` (`.` or `,` in practice). */
function decimalSeparatorOf(locale: LocaleTag): string {
  return new Intl.NumberFormat(locale).formatToParts(1.1).find(p => p.type === 'decimal')?.value ?? '.';
}

/** Space-like characters and apostrophes that locales use to group digits (fr/ru NBSP, de-CH ’). */
const GROUP_MARKS = /[\s\u00A0\u202F\u2009'\u2019]/;

/** The direction marks a formatted number can carry (`formatNumber` in Arabic and Hebrew puts one before the minus sign). */
const DIRECTION_MARKS = /[‎‏؜‪-‮⁦-⁩]/g;

const DECIMAL_DIGIT = /^\p{Nd}$/u;

/**
 * The value `0`–`9` of a decimal digit written in any script. Unicode lays every script's ten digits out in one run, zero
 * first, and runs that touch are still whole multiples of ten, so the distance from the start of the run decides it — no
 * table of scripts to keep.
 */
function digitValue(digit: string): string {
  const code = digit.codePointAt(0)!;
  if (code < 0x80) return digit;
  let start = code;
  while (start > 0 && DECIMAL_DIGIT.test(String.fromCodePoint(start - 1))) start--;
  return String((code - start) % 10);
}

/**
 * Text as a person types or pastes it, brought to the ASCII digits the readers below know: the digits of any script
 * (Arabic-Indic `٠`–`٩`, Persian `۰`–`۹`, Bengali, Devanagari, full-width `０`–`９` from an IME …) become `0`–`9`, and the
 * direction marks a formatted Arabic or Hebrew text carries are dropped. Text without any of these comes back unchanged.
 */
function asciiDigits(text: string): string {
  return text.replace(DIRECTION_MARKS, '').replace(/\p{Nd}/gu, digitValue);
}

/**
 * {@link asciiDigits}, and the separators of an Arabic keyboard brought to the ones the number reader below knows: the Arabic
 * decimal separator `٫` becomes `.` and the Arabic thousands separator `٬` the apostrophe group mark (kept as a mark, so a
 * leading one is still an error).
 */
function readableDigits(text: string): string {
  return asciiDigits(text)
    .replace(/٫/g, '.')
    .replace(/٬/g, "'");
}

/**
 * Reads a number the way a person types it, in any locale — the inverse of {@link formatNumber}.
 * Returns `null` for text that is not a number; never a partial number (`"1,5x"` is `null`, not 1.5).
 *
 * Which separator is the decimal one:
 * - `.` and `,` both present → the **last** one is decimal, the other groups (`1.234,5` and
 *   `1,234.5` are both 1234.5).
 * - one separator, repeated → it groups (`1.234.567` → 1234567).
 * - a single `.` → decimal (`0.125` stays 0.125 on a comma-decimal page — people type dots).
 * - a single `,` → decimal, except when the locale writes decimals with `.` and exactly three
 *   digits follow (`1,234` on an English page → 1234).
 *
 * Grouping (by either separator, spaces or apostrophes) must come in threes after a first group of
 * one to three digits — `1,23,4` is `null`. A leading `+`, `-` or `−` sets the sign.
 *
 * An exponent may follow, as in a native number input: `e` or `E`, an optional sign, digits
 * (`1e7`, `1.5e-6`, `2E+3`). The separator rules above apply to the part before it (`1,5e3` on a
 * comma-decimal page is 1500); the exponent is never grouped. `e5`, `1e` and `1e+` are `null`.
 * Reading exponents also lets every string `String(number)` writes come back (`1e-7`, `1e+21`).
 * `locale` defaults to the active `Locale`.
 */
export function parseNumber(text: string, locale?: LocaleTag): number | null {
  const trimmed = readableDigits(text).trim();
  const signed = trimmed.match(/^([+\-\u2212]?)(.*)$/s)!;
  const negative = signed[1] === '-' || signed[1] === '\u2212';
  const scientific = signed[2].match(/^(.*?)[eE]([+-]?)(\d+)$/s);
  const body = scientific ? scientific[1] : signed[2];
  const exponent = scientific ? `${scientific[2]}${scientific[3]}` : '0';
  if (!body || !/^[\d.,\s\u00A0\u202F\u2009'\u2019]+$/.test(body) || !/\d/.test(body)) return null;
  if (GROUP_MARKS.test(body[0]) || GROUP_MARKS.test(body[body.length - 1])) return null;

  const dots = body.split('.').length - 1;
  const commas = body.split(',').length - 1;
  let decimal: '.' | ',' | undefined;
  if (dots && commas) {
    decimal = body.lastIndexOf('.') > body.lastIndexOf(',') ? '.' : ',';
    if ((decimal === '.' ? dots : commas) > 1) return null;
  } else if (dots === 1) {
    decimal = '.';
  } else if (commas === 1) {
    const after = body.slice(body.indexOf(',') + 1);
    const dotDecimalLocale = decimalSeparatorOf(locale ?? Locale.get()) === '.';
    decimal = dotDecimalLocale && /^\d{3}$/.test(after) && /\d/.test(body.slice(0, body.indexOf(','))) ? undefined : ',';
  }

  const cut = decimal ? body.lastIndexOf(decimal) : body.length;
  const intPart = body.slice(0, cut);
  const fracPart = decimal ? body.slice(cut + 1) : '';
  if (!/^\d*$/.test(fracPart)) return null;

  const groups = intPart.split(/[.,\s\u00A0\u202F\u2009'\u2019]/);
  if (groups.length > 1) {
    if (!/^\d{1,3}$/.test(groups[0]) || groups.slice(1).some(g => !/^\d{3}$/.test(g))) return null;
  } else if (!/^\d*$/.test(intPart)) {
    return null;
  }
  const digits = groups.join('');
  if (!digits && !fracPart) return null;

  const value = Number(`${negative ? '-' : ''}${digits || '0'}.${fracPart || '0'}e${exponent}`);
  return Number.isFinite(value) ? value : null;
}

/** How a date is written in a text field: ISO `YYYY-MM-DD`, or the locale's numeric order (`10/02/2026`, `02.10.2026`). */
export type DateTextFormat = 'iso' | 'locale';

type DatePart = 'year' | 'month' | 'day';

/**
 * A date in a text field is always Gregorian, whatever calendar the locale prefers (`fa` writes the Persian year 1405, `th` the
 * Buddhist 2569): the value is a Gregorian ISO date and the calendar next to the field is Gregorian, so a text in another
 * calendar would read back as a different day.
 */
const TEXT_DATE_OPTIONS = { calendar: 'gregory', year: 'numeric', month: '2-digit', day: '2-digit' } as const;

/** The year/month/day order and separator the locale's numeric date uses (`en-US` → month/day/year · `/`). */
function numericDateLayout(locale: LocaleTag): { order: DatePart[]; separator: string } {
  const parts = new Intl.DateTimeFormat(locale, TEXT_DATE_OPTIONS)
    .formatToParts(new Date(2026, 9, 2));
  const order = parts.filter(p => p.type === 'year' || p.type === 'month' || p.type === 'day').map(p => p.type as DatePart);
  const separator = parts.find(p => p.type === 'literal')?.value ?? '-';
  return { order, separator };
}

/**
 * Writes an ISO `YYYY-MM-DD` date the way {@link parseDate} reads it back: `iso` keeps it as is;
 * `locale` uses the locale's numeric order with two-digit month and day (`10/02/2026` in `en-US`,
 * `02.10.2026` in `de`). A string that is not an ISO date is returned unchanged.
 */
export function formatDateText(iso: string, format: DateTextFormat = 'iso', locale?: LocaleTag): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m || format === 'iso') return iso;
  return new Intl.DateTimeFormat(locale ?? Locale.get(), TEXT_DATE_OPTIONS)
    .format(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

/** The pattern a person should type for `format` — `YYYY-MM-DD`, or e.g. `MM/DD/YYYY` for `locale` in `en-US`. */
export function dateTextPattern(format: DateTextFormat = 'iso', locale?: LocaleTag): string {
  if (format === 'iso') return 'YYYY-MM-DD';
  const { order, separator } = numericDateLayout(locale ?? Locale.get());
  const token: Record<DatePart, string> = { year: 'YYYY', month: 'MM', day: 'DD' };
  return order.map(p => token[p]).join(separator);
}

/**
 * Reads a date the way people type it into a field and returns it as ISO `YYYY-MM-DD`, or `null`
 * when the text is not a real date (`2026-02-30` is `null`). Accepted, whatever `format` is:
 * - `2026-10-02`, `2026/10/02`, `2026.10.02`, `2026. 10. 2.` — a four-digit first part is year-month-day;
 * - `20261002` — eight digits are year, month, day.
 *
 * `format` decides the rest: with `iso`, three parts are year-month-day and two parts (`10-02`)
 * are month-day; with `locale`, both follow the locale's numeric order (`10/02/2026` and `10/02`
 * in `en-US`, `02.10.2026` and `2.10` in `de`). Two parts take the year of `referenceDate`
 * (today by default). Two-digit years are not read.
 */
export function parseDate(
  text: string,
  options: { format?: DateTextFormat; locale?: LocaleTag; referenceDate?: Date } = {},
): string | null {
  const t = asciiDigits(text).trim().replace(/\.$/, '');
  if (!t) return null;
  let y: number, mo: number, d: number;
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(t);
  const parts = compact ? null : t.split(/\s*[-/.]\s*|\s+/);
  if (compact) {
    [y, mo, d] = [Number(compact[1]), Number(compact[2]), Number(compact[3])];
  } else {
    if (!parts || parts.some(p => !/^\d{1,4}$/.test(p))) return null;
    const order: DatePart[] = options.format === 'locale'
      ? numericDateLayout(options.locale ?? Locale.get()).order
      : ['year', 'month', 'day'];
    let layout: DatePart[];
    if (parts.length === 3) layout = parts[0].length === 4 ? ['year', 'month', 'day'] : order;
    else if (parts.length === 2) layout = order.filter(p => p !== 'year');
    else return null;
    const read: Partial<Record<DatePart, string>> = {};
    layout.forEach((p, i) => { read[p] = parts[i]; });
    if (read.year !== undefined && read.year.length !== 4) return null;
    if (read.month!.length > 2 || read.day!.length > 2) return null;
    y = read.year !== undefined ? Number(read.year) : (options.referenceDate ?? new Date()).getFullYear();
    mo = Number(read.month);
    d = Number(read.day);
  }
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Writes a month (ISO `YYYY-MM`) for a text box: `YYYY-MM` for `iso`, or the active locale's month and
 * year for `locale` (`2026년 12월`, `December 2026`) — always in the Gregorian calendar, the value's.
 * Text that is not a month is returned as given.
 */
export function formatMonthText(iso: string, format: DateTextFormat = 'iso', locale?: LocaleTag): string {
  const m = /^(\d{4})-(\d{2})$/.exec(iso);
  if (!m || format === 'iso') return iso;
  return new Intl.DateTimeFormat(locale ?? Locale.get(), { year: 'numeric', month: 'long', calendar: 'gregory' })
    .format(new Date(Number(m[1]), Number(m[2]) - 1, 1));
}

/** The pattern a person should type for a month — `YYYY-MM` (`locale` reads it too, and the locale's own text). */
export function monthTextPattern(): string {
  return 'YYYY-MM';
}

/** The month names of `locale`, long and short, lower-cased, with their month (1–12) — longest first. */
function monthNames(locale: LocaleTag): Array<[string, number]> {
  const names: Array<[string, number]> = [];
  for (const month of ['long', 'short'] as const) {
    const fmt = new Intl.DateTimeFormat(locale, { month, calendar: 'gregory' });
    for (let i = 0; i < 12; i++) names.push([fmt.format(new Date(2024, i, 1)).toLocaleLowerCase(locale).replace(/\.$/, ''), i + 1]);
  }
  return names.filter(([name]) => !/\d/.test(name)).sort((a, b) => b[0].length - a[0].length);
}

/**
 * Reads a month the way people type it and returns ISO `YYYY-MM`, or `null`: `2026-12`, `2026/12`,
 * `2026.12`, `202612`, a year and a month in either order with any words around them (`2026년 12월`),
 * a month name of the locale with a year (`December 2026`, `Dec 2026`), or a month alone, which is in
 * the year of `referenceDate` (today unless given). Digits of the locale's numbering system are read too.
 */
export function parseMonth(
  text: string,
  options: { locale?: LocaleTag; referenceDate?: Date } = {},
): string | null {
  const t = asciiDigits(text).trim();
  if (!t) return null;
  const locale = options.locale ?? Locale.get();
  const write = (y: number, mo: number) =>
    mo >= 1 && mo <= 12 ? `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}` : null;
  const compact = /^(\d{4})(\d{2})$/.exec(t);
  if (compact) return write(Number(compact[1]), Number(compact[2]));
  const numbers = t.match(/\d+/g) ?? [];
  const lower = t.toLocaleLowerCase(locale);
  const named = monthNames(locale).find(([name]) => lower.includes(name))?.[1];
  const thisYear = (options.referenceDate ?? new Date()).getFullYear();
  if (named !== undefined) {
    if (numbers.length === 0) return write(thisYear, named);
    return numbers.length === 1 && numbers[0].length === 4 ? write(Number(numbers[0]), named) : null;
  }
  if (numbers.length === 1) return numbers[0].length <= 2 ? write(thisYear, Number(numbers[0])) : null;
  if (numbers.length !== 2) return null;
  const [a, b] = numbers;
  if (a.length === 4 && b.length <= 2) return write(Number(a), Number(b));
  if (b.length === 4 && a.length <= 2) return write(Number(b), Number(a));
  return null;
}

/**
 * Reads a date and a time of day as people type them and returns local `YYYY-MM-DDTHH:mm`, or `null`.
 * The date part is anything {@link parseDate} reads; the time follows a space or `T` as `HH:mm`
 * (`9:05`, `09:05`, `09:05:30` — seconds are dropped). With `seconds`, the result is
 * `YYYY-MM-DDTHH:mm:ss` and typed seconds are kept (`:00` when none are typed). Text with only a date
 * takes `defaultTime` (`00:00` unless given). An hour above 23, or a minute or second above 59, is `null`.
 */
export function parseDateTime(
  text: string,
  options: { format?: DateTextFormat; locale?: LocaleTag; referenceDate?: Date; defaultTime?: string; seconds?: boolean } = {},
): string | null {
  const t = asciiDigits(text).trim();
  const words = meridiemWords(options.locale ?? Locale.get());
  // The time follows a space or `T` — or directly, when it opens with a word that is not Latin
  // letters (`2026-10-01午後3:00`; after a date, the `a` of `am` would read as text).
  const joined = words.unspaced ? `|(?=${words.unspaced})` : '';
  const m = new RegExp(`^(.*?)(?:(?:[T\\s]+${joined})(${words.timeOfDay}))?$`, 'iu').exec(t);
  if (!m) return null;
  const date = parseDate(m[1], options);
  if (!date) return null;
  const time = readTimeOfDay(m[2] ?? options.defaultTime ?? '00:00', words);
  return time ? `${date}T${timeText(time.h, time.m, time.s, options.seconds)}` : null;
}

interface MeridiemWords {
  /** Lower-cased, dot-less morning words → `false`, afternoon words → `true`. */
  pm: Map<string, boolean>;
  /** Alternation of every word (as typed — case-insensitive, dots optional in Latin ones). */
  any: string;
  /** Alternation of the words that may follow a date with no space, or `''`. */
  unspaced: string;
  /** A time of day: `H:mm`, `H:mm:ss`, optionally with a word before or after. */
  timeOfDay: string;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The morning/afternoon words read around a time: the locale's own (`timeAm`/`timePm` in its locale
 * table — `오전`/`오후`, `午前`/`午後`, `上午`/`下午` …) and English `AM`/`PM` (also `a.m.`/`p.m.`).
 * Not `Intl`'s day period: engines disagree on it (Node's ICU writes `PM` for `ko`, Chromium `오후`).
 */
function meridiemWords(locale: LocaleTag): MeridiemWords {
  const pm = new Map<string, boolean>([['am', false], ['pm', true]]);
  for (const [key, isPm] of [['timeAm', false], ['timePm', true]] as const) {
    const word = Locale.getValue(key, undefined, locale).trim().toLowerCase().replace(/\./g, '');
    if (word) pm.set(word, isPm);
  }
  const latin = (w: string) => /^[a-z]+$/.test(w);
  // A Latin word may carry dots after each letter (`p.m.`); others are matched as written.
  const pattern = (w: string) => latin(w) ? w.split('').map(c => `${escapeRegExp(c)}\\.?`).join('') : escapeRegExp(w);
  const any = [...pm.keys()].map(pattern).join('|');
  const unspaced = [...pm.keys()].filter(w => !latin(w)).map(escapeRegExp).join('|');
  return {
    pm, any, unspaced,
    timeOfDay: String.raw`(?:(?:${any})\s*)?\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:${any}))?`,
  };
}

/**
 * Reads a time of day — `9:05`, `09:05:30`, and the 12-hour forms `3:00 PM`, `3:00pm`, `p.m. 3:00`, or
 * the locale's own words before or after (`Intl` day periods) — as 24-hour parts, or `null`. With a
 * morning/afternoon word the hour must be 1–12 (`12 AM` is midnight, `12 PM` noon); without one 0–23.
 */
function readTimeOfDay(text: string, words: MeridiemWords): { h: string; m: string; s?: string } | null {
  const r = new RegExp(String.raw`^(?:(${words.any})\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(${words.any}))?$`, 'iu')
    .exec(text.trim());
  if (!r || (r[1] && r[5])) return null;
  const marker = r[1] ?? r[5];
  let h = Number(r[2]);
  if (marker) {
    const pm = words.pm.get(marker.toLowerCase().replace(/\./g, ''));
    if (pm === undefined || h < 1 || h > 12) return null;
    h = (h % 12) + (pm ? 12 : 0);
  }
  if (h > 23 || Number(r[3]) > 59 || Number(r[4] ?? 0) > 59) return null;
  return { h: String(h), m: r[3], s: r[4] };
}

/** `HH:mm`, or `HH:mm:ss` with `seconds` (`:00` when there are none). */
function timeText(h: string, min: string, s: string | undefined, seconds?: boolean): string {
  const hm = `${h.padStart(2, '0')}:${min}`;
  return seconds ? `${hm}:${(s ?? '00').padStart(2, '0')}` : hm;
}

/**
 * Writes local `YYYY-MM-DDTHH:mm` (or a longer ISO date-time) as `{date} HH:mm`, the date part as
 * {@link formatDateText} writes it — `{date} HH:mm:ss` with `seconds`.
 */
export function formatDateTimeText(isoLocal: string, format: DateTextFormat = 'iso', locale?: LocaleTag, seconds = false): string {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(:\d{2})?/.exec(isoLocal);
  if (!m) return isoLocal;
  return `${formatDateText(m[1], format, locale)} ${m[2]}${seconds ? m[3] ?? ':00' : ''}`;
}

/** Separators read between the two days of a typed range: `~`, en/em dash, or ` - ` with spaces. */
const RANGE_SEPARATOR = /\s*[~–—]\s*|\s+-\s+/;

/**
 * Reads a period of days as people type it — `2026-10-01 ~ 2026-10-31`, `2026-10-01 – 10-31`,
 * the ISO interval `2026-10-01/2026-10-31`, or a single day (a one-day range) — and returns
 * `{ start, end }` as ISO dates, earlier first, or `null`. Each day is read by {@link parseDate}; a
 * short second day (`10-31`) takes the first day's year, or the next year when it would otherwise
 * fall before the first day (`2025-12-20 ~ 01-05`).
 */
export function parseDateRange(
  text: string,
  options: { format?: DateTextFormat; locale?: LocaleTag; referenceDate?: Date; openEnded?: boolean } = {},
): { start: string; end: string } | null {
  const t = asciiDigits(text).trim();
  if (!t) return null;
  let parts = t.split(RANGE_SEPARATOR);
  if (parts.length === 1) {
    const iso = /^(\d{4}-\d{2}-\d{2})\/(\d{4}-\d{2}-\d{2})$/.exec(t);
    if (iso) parts = [iso[1], iso[2]];
  }
  const side = options.openEnded ? openSide(t, parts) : undefined;
  if (side) {
    const day = parseDate(side.text, options);
    return day ? { start: '', end: '', [side.at]: day } : null;
  }
  if (parts.length > 2) return null;
  const start = parseDate(parts[0], options);
  if (!start) return null;
  if (parts.length === 1) return { start, end: start };
  const [y, m, d] = start.split('-').map(Number);
  let end = parseDate(parts[1], { ...options, referenceDate: new Date(y, m - 1, d) });
  if (!end) return null;
  // A second day typed without a year that falls before the first runs into the next year
  // (`2025-12-20 ~ 01-05` ends on 2026-01-05) — read that way, not as a reversed range.
  if (end < start && !/\d{4}/.test(parts[1])) {
    end = parseDate(parts[1], { ...options, referenceDate: new Date(y + 1, 0, 1) });
    if (!end) return null;
  }
  return start <= end ? { start, end } : { start: end, end: start };
}

/** The one day of a period open at the other end — `2026-12-01 ~`, `~ 2026-12-31`, `2026-12-01/..`, `../2026-12-31`. */
function openSide(text: string, parts: string[]): { at: 'start' | 'end'; text: string } | undefined {
  const iso = /^(?:([^/]+)\/\.\.|\.\.\/([^/]+))$/.exec(text);
  if (iso) return iso[1] ? { at: 'start', text: iso[1] } : { at: 'end', text: iso[2] };
  if (parts.length !== 2 || (parts[0] === '') === (parts[1] === '')) return undefined;
  return parts[0] ? { at: 'start', text: parts[0] } : { at: 'end', text: parts[1] };
}

const joinRange = (start: string, end: string) => `${start} – ${end}`.trim();

/** Writes a period as `{start} – {end}`, each day as {@link formatDateText} writes it. An empty end is an open one: `{start} –`. */
export function formatDateRangeText(start: string, end: string, format: DateTextFormat = 'iso', locale?: LocaleTag): string {
  return joinRange(start && formatDateText(start, format, locale), end && formatDateText(end, format, locale));
}

/**
 * Reads a period with times of day — `2026-10-01 09:00 ~ 2026-10-31 18:00`, `2026-10-01 09:00 ~ 18:00`
 * (a time alone ends on the first day), the ISO interval `2026-10-01T09:00/2026-10-31T18:00`, or the
 * day forms {@link parseDateRange} reads — and returns `{ start, end }` as local `YYYY-MM-DDTHH:mm`,
 * earlier first, or `null`. A day typed without a time takes `startTime` (default `00:00`) at the
 * start and `endTime` (default `23:59`) at the end, so a period of days covers them whole; one day
 * alone runs from `startTime` to `endTime` that day. A short second day takes the first day's year,
 * or the next year when it would otherwise fall before the first day. With `seconds`, both ends are
 * `YYYY-MM-DDTHH:mm:ss` (see {@link parseDateTime}). With `openEnded`, one end may be missing, as in {@link parseDateRange}.
 */
export function parseDateTimeRange(
  text: string,
  options: {
    format?: DateTextFormat; locale?: LocaleTag; referenceDate?: Date; startTime?: string; endTime?: string; seconds?: boolean; openEnded?: boolean;
  } = {},
): { start: string; end: string } | null {
  const t = asciiDigits(text).trim();
  if (!t) return null;
  const startTime = options.startTime ?? '00:00';
  const endTime = options.endTime ?? '23:59';
  let parts = t.split(RANGE_SEPARATOR);
  if (parts.length === 1 && t.includes('/')) {
    const iso = /^(\d{4}-\d{2}-\d{2}(?:T[\d:]+)?)[^/]*\/(\d{4}-\d{2}-\d{2}(?:T[\d:]+)?)/.exec(t);
    if (iso) parts = [iso[1], iso[2]];
  }
  const side = options.openEnded ? openSide(t, parts) : undefined;
  if (side) {
    const moment = parseDateTime(side.text, { ...options, defaultTime: side.at === 'start' ? startTime : endTime });
    return moment ? { start: '', end: '', [side.at]: moment } : null;
  }
  if (parts.length > 2) return null;
  const start = parseDateTime(parts[0], { ...options, defaultTime: startTime });
  if (!start) return null;
  const startDay = start.slice(0, 10);
  if (parts.length === 1) {
    const sameDayEnd = parseDateTime(startDay, { ...options, defaultTime: endTime });
    if (!sameDayEnd) return null;
    return { start, end: sameDayEnd < start ? start : sameDayEnd };
  }
  let end: string | null;
  const timeOnly = new RegExp(`^${meridiemWords(options.locale ?? Locale.get()).timeOfDay}$`, 'iu').test(parts[1].trim());
  if (timeOnly) {
    end = parseDateTime(`${startDay} ${parts[1].trim()}`, options);
  } else {
    const [y, m, d] = startDay.split('-').map(Number);
    end = parseDateTime(parts[1], { ...options, referenceDate: new Date(y, m - 1, d), defaultTime: endTime });
    // A second day typed without a year that falls before the first runs into the next year.
    if (end && end.slice(0, 10) < startDay && !/\d{4}/.test(parts[1])) {
      end = parseDateTime(parts[1], { ...options, referenceDate: new Date(y + 1, 0, 1), defaultTime: endTime });
    }
  }
  if (!end) return null;
  return start <= end ? { start, end } : { start: end, end: start };
}

/** Writes a period with times as `{start} – {end}`, each as {@link formatDateTimeText} writes it. */
export function formatDateTimeRangeText(start: string, end: string, format: DateTextFormat = 'iso', locale?: LocaleTag, seconds = false): string {
  return joinRange(start && formatDateTimeText(start, format, locale, seconds), end && formatDateTimeText(end, format, locale, seconds));
}
