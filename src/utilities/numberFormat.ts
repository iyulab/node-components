/**
 * Number formats shared by the table, sheet and widget packages: spreadsheet format codes (the subset of
 * ECMA-376 §18.8.31 a list needs) and `Intl.NumberFormat` options — see {@link applyNumberFormat}.
 *
 * Format codes:
 *
 * Supported: up to four `;` sections (positive;negative;zero;text) · digit placeholders `0` `#` `?`
 * with `.` and grouping `,` · trailing `,` scaling (÷1000 each) · `%` · quoted literals `"…"` ·
 * escaped literals `\x` · alignment space `_x` · fill `*x` (ignored) · colors `[Red]` `[Green]`
 * `[Blue]` `[Yellow]` `[Black]` · currency `[$₩-412]` · `@` in the text section · any other
 * character as a literal (so `#,##0원` keeps its unit).
 *
 * Not supported (the caller shows the value unformatted): conditions `[>100]`, `[Color N]`,
 * scientific `E+`, fractions `# ?/?`.
 */

// 숫자 구분 기호는 앱이 정한 로캘을 따른다(`Locale.get()`) — 런타임 기본 로캘이 아니라. 호출자가 로캘을 주면 그것.
import { Locale, type LocaleTag } from './Locale.js';

/** The status tone a section color maps to — colors come from the theme, not from the format. */
export type FormatTone = 'danger' | 'success' | 'info' | 'warning';

export interface FormattedNumber {
  text: string;
  tone?: FormatTone;
}

// [Black] 은 «기본 글자색» 이라 톤이 없다. 흰·청록·자홍은 하우스 상태 색에 대응이 없어 지원 밖.
const COLOR_TONES: Record<string, FormatTone | null> = {
  red: 'danger',
  green: 'success',
  blue: 'info',
  yellow: 'warning',
  black: null,
};

type Token =
  | { kind: 'literal'; text: string }
  | { kind: 'number' }
  | { kind: 'text' };

interface Section {
  tokens: Token[];
  tone?: FormatTone;
  /** Digits before the decimal point that are `0` (minimum integer digits). */
  intZeros: number;
  minFraction: number;
  maxFraction: number;
  grouping: boolean;
  /** Divide by 1000 per trailing comma. */
  scale: number;
  percent: boolean;
  /** The section carries digit placeholders (a pure-literal section, e.g. `"-"`, does not). */
  hasNumber: boolean;
}

/** A parsed format — `null` when the code uses syntax this engine does not support. */
interface ParsedFormat {
  sections: Section[];
}

/** `Intl.NumberFormat` 의 `minimumIntegerDigits` 상한 · `maximumFractionDigits` 상한. */
const MAX_INTEGER_DIGITS = 21;
const MAX_FRACTION_DIGITS = 100;

const cache = new Map<string, ParsedFormat | null>();

/** Split on `;` outside quotes, brackets and escapes. */
function splitSections(code: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  let bracket = false;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (quoted) {
      cur += ch;
      if (ch === '"') quoted = false;
    } else if (bracket) {
      cur += ch;
      if (ch === ']') bracket = false;
    } else if (ch === '\\' || ch === '_' || ch === '*') {
      cur += ch + (code[i + 1] ?? '');
      i++;
    } else if (ch === '"') {
      quoted = true;
      cur += ch;
    } else if (ch === '[') {
      bracket = true;
      cur += ch;
    } else if (ch === ';') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function parseSection(src: string): Section | null {
  const tokens: Token[] = [];
  let literal = '';
  let tone: FormatTone | undefined;
  let intZeros = 0;
  let minFraction = 0;
  let maxFraction = 0;
  let grouping = false;
  let scale = 0;
  let percent = false;
  let numberSeen = false;
  let inFraction = false;
  // 숫자 자리표시 묶음이 끝났는가 — 끝난 뒤의 쉼표는 배율, 사이의 쉼표는 자릿수 구분.
  let numberClosed = false;
  let pendingCommas = 0;

  const flushLiteral = () => {
    if (literal) tokens.push({ kind: 'literal', text: literal });
    literal = '';
  };
  const closeNumber = () => {
    if (numberSeen && !numberClosed) {
      scale += pendingCommas;
      pendingCommas = 0;
      numberClosed = true;
    }
  };

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '"') {
      closeNumber();
      const end = src.indexOf('"', i + 1);
      literal += src.slice(i + 1, end === -1 ? src.length : end);
      i = end === -1 ? src.length : end;
    } else if (ch === '\\') {
      closeNumber();
      literal += src[i + 1] ?? '';
      i++;
    } else if (ch === '_') {
      closeNumber();
      // 정렬용 공백 — 그 글자의 폭만큼. 문장부호 폭에 가까운 공백으로 근사한다.
      literal += ' ';
      i++;
    } else if (ch === '*') {
      i++; // 채움 — 칸 폭을 모르는 목록에서는 의미가 없다
    } else if (ch === '[') {
      const end = src.indexOf(']', i);
      if (end === -1) return null;
      const inner = src.slice(i + 1, end);
      i = end;
      if (inner.startsWith('$')) {
        // [$₩-412] — 기호만 쓴다(로캘 id 는 앱 로캘이 대신한다).
        closeNumber();
        const dash = inner.indexOf('-');
        literal += inner.slice(1, dash === -1 ? undefined : dash);
        continue;
      }
      const key = inner.toLowerCase();
      if (key in COLOR_TONES) {
        tone = COLOR_TONES[key] ?? undefined;
        continue;
      }
      return null; // 조건 · [Color N] · 경과 시간 등
    } else if (ch === '0' || ch === '#' || ch === '?') {
      if (numberClosed) return null; // 자리표시 묶음이 둘(분수 등)
      if (!numberSeen) {
        flushLiteral();
        tokens.push({ kind: 'number' });
        numberSeen = true;
      }
      if (pendingCommas) {
        grouping = true;
        pendingCommas = 0;
      }
      if (inFraction) {
        maxFraction++;
        if (ch === '0') minFraction++;
      } else if (ch === '0') {
        intZeros++;
      }
    } else if (ch === '.' && numberSeen && !numberClosed && !inFraction) {
      inFraction = true;
    } else if (ch === '.' && !numberSeen && /[0#?]/.test(src[i + 1] ?? '')) {
      // `.00` — 정수 자리 없는 숫자
      flushLiteral();
      tokens.push({ kind: 'number' });
      numberSeen = true;
      inFraction = true;
    } else if (ch === ',' && numberSeen && !numberClosed) {
      pendingCommas++;
    } else if (ch === '%') {
      closeNumber();
      percent = true;
      literal += '%';
    } else if ((ch === 'E' || ch === 'e') && /[+-]/.test(src[i + 1] ?? '')) {
      return null; // 지수 표기
    } else if (ch === '/' && numberSeen) {
      return null; // 분수
    } else if (ch === '@') {
      closeNumber();
      flushLiteral();
      tokens.push({ kind: 'text' });
    } else {
      closeNumber();
      literal += ch;
    }
  }
  closeNumber();
  flushLiteral();
  // `Intl.NumberFormat` 이 받는 자리 수는 정수 1–21 · 소수 0–100 — 넘는 코드는 쓸 수 없는 코드다(던지지 않고 `null`).
  // 자르면 코드가 말하는 것과 다른 글자를 쓴다.
  if (intZeros > MAX_INTEGER_DIGITS || maxFraction > MAX_FRACTION_DIGITS) return null;
  return { tokens, tone, intZeros, minFraction, maxFraction, grouping, scale, percent, hasNumber: numberSeen };
}

function parseFormat(code: string): ParsedFormat | null {
  if (cache.has(code)) return cache.get(code)!;
  const parts = splitSections(code);
  let parsed: ParsedFormat | null = null;
  if (parts.length <= 4) {
    const sections: Section[] = [];
    for (const p of parts) {
      const s = parseSection(p);
      if (!s) {
        sections.length = 0;
        break;
      }
      sections.push(s);
    }
    if (sections.length === parts.length) parsed = { sections };
  }
  cache.set(code, parsed);
  return parsed;
}

function renderDigits(abs: number, s: Section, locale: LocaleTag): string {
  let n = abs;
  if (s.percent) n *= 100;
  if (s.scale) n /= 1000 ** s.scale;
  const format = new Intl.NumberFormat(locale, {
    minimumIntegerDigits: Math.max(1, s.intZeros),
    minimumFractionDigits: s.minFraction,
    maximumFractionDigits: s.maxFraction,
    useGrouping: s.grouping,
  });
  if (s.intZeros > 0) return format.format(n);
  // `#.##` 는 0.5 를 «.5» 로 — 정수 자리에 `0` 이 없으면 앞의 0 을 쓰지 않는다. 0 은 로케일의 숫자로 견준다(`ar-EG` ٠).
  const zero = new Intl.NumberFormat(locale).format(0);
  return format.formatToParts(n).filter(p => p.type !== 'integer' || p.value !== zero).map(p => p.value).join('');
}

function renderSection(s: Section, abs: number, text: string, locale: LocaleTag): string {
  let out = '';
  for (const t of s.tokens) {
    if (t.kind === 'literal') out += t.text;
    else if (t.kind === 'number') out += renderDigits(abs, s, locale);
    else out += text;
  }
  return out;
}

function formatCode(value: unknown, code: string, locale: LocaleTag): FormattedNumber | null {
  const parsed = parseFormat(code);
  if (!parsed) return null;
  const { sections } = parsed;
  const num = toNumber(value);

  if (Number.isNaN(num)) {
    // 텍스트 섹션(넷째)이 있으면 그것으로, 없으면 글자 그대로.
    const textSection = sections[3];
    if (!textSection) return { text: String(value) };
    return { text: renderSection(textSection, 0, String(value), locale), tone: textSection.tone };
  }

  let section = sections[0];
  let sign = '';
  if (num < 0 && sections.length >= 2) section = sections[1];
  else if (num === 0 && sections.length >= 3) section = sections[2];
  else if (num < 0) sign = '-';

  // 한 섹션이면 Excel 처럼 부호가 접두(통화 기호)보다 앞에 선다: -₩1,234.
  const body = renderSection(section, Math.abs(num), String(value), locale);
  // 반올림해 0 이 된 음수는 부호를 붙이지 않는다(Excel 은 «-0» 을 쓰지 않는다).
  // 0 의 글과 견준다 — 숫자 글자로 찾으면 다른 숫자 체계(`ar-EG` · `fa`)와 ∞ 가 0 으로 읽혀 부호를 잃는다.
  const roundsToZero = sign && section.hasNumber && renderDigits(Math.abs(num), section, locale) === renderDigits(0, section, locale);
  return { text: (roundsToZero ? '' : sign) + body, tone: section.tone };
}

function toNumber(value: unknown): number {
  return typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
}

/** A number format: a spreadsheet format code (`#,##0.00`, `0.0%`, `[Red]-#,##0`) or `Intl.NumberFormat` options. */
export type NumberFormat = string | Intl.NumberFormatOptions;

/**
 * Formats `value` with a {@link NumberFormat} — the one number-format vocabulary the table, sheet and
 * widget packages share. A format code keeps its section color as a theme {@link FormatTone}.
 *
 * - `null` / `undefined` → empty text.
 * - A number or numeric text is formatted; other text goes through a code's text section, or is shown as is.
 * - Neither path writes a signed zero: a negative that rounds to zero reads `0`, as in Excel. For options,
 *   that is `signDisplay: 'negative'` unless the options set `signDisplay` themselves.
 * - Returns `null` when a format code uses syntax this engine does not support (conditions `[>100]`,
 *   `[Color N]`, scientific `E+`, fractions) or more digit placeholders than `Intl.NumberFormat` takes (21 integer,
 *   100 fraction) — the caller decides how to show the value then.
 *
 * Separators follow `locale`, or the app locale (`Locale.get()`) when omitted.
 */
export function applyNumberFormat(value: unknown, format: NumberFormat, locale?: LocaleTag): FormattedNumber | null {
  if (value == null) return { text: '' };
  const loc = locale ?? Locale.get();
  if (typeof format === 'string') return formatCode(value, format, loc);
  const num = toNumber(value);
  if (Number.isNaN(num)) return { text: String(value) };
  return { text: new Intl.NumberFormat(loc, { signDisplay: 'negative', ...format }).format(num) };
}
