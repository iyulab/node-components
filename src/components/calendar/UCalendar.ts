import { html, PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import '../icon-button/UIconButton.js';

import { UElement } from "../UElement.js";
import { Locale, type LocaleTag } from "../../utilities/Locale.js";
import { formatDate } from "../../utilities/format.js";
import {
  addDays, addMonths, dayOfWeekIndex, daysInMonth, isDayUnavailable, isMonthOutOfRange, isSameDay, monthDiff, parseISODate,
  startOfMonth, toISODate, toISOMonth, weekStartDay, type DateDisabledFn,
} from "./dates.js";
import { styles } from "./UCalendar.styles.js";

import { delegate } from "../../utilities/listenInShadow.js";
import { enumeratedValues } from "../../utilities/enumerated.js";
/** Cells to render for one month — leading `null`s pad the previous month's offset from the locale's first day of the week. */
function buildMonthGrid(month: Date, weekStart: number): (Date | null)[] {
  const first = startOfMonth(month);
  const cells: (Date | null)[] = [];
  for (let i = 0; i < dayOfWeekIndex(first, weekStart); i++) cells.push(null);
  for (let d = 1; d <= daysInMonth(month); d++) cells.push(new Date(month.getFullYear(), month.getMonth(), d));
  return cells;
}

/** Splits the flat cell list into 7-day weeks — the `role="row"` grouping the APG grid pattern expects. */
function chunkWeeks<T>(cells: T[]): T[][] {
  const weeks: T[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** The two days earliest-first — a range is never stored or reported reversed. */
function ordered(a: Date, b: Date): [Date, Date] {
  return a.getTime() <= b.getTime() ? [a, b] : [b, a];
}

/** 2023-01-01 was a Sunday — a fixed reference date, so the labels never depend on today; the row starts at the locale's first day. */
function getWeekdayLabels(weekStart: number, locale?: LocaleTag): string[] {
  const formatter = new Intl.DateTimeFormat(locale ?? Locale.get(), { weekday: 'narrow' });
  const sunday = new Date(2023, 0, 1);
  return Array.from({ length: 7 }, (_, i) => formatter.format(addDays(sunday, weekStart + i)));
}

export interface CalendarDaySelectDetail {
  /** The chosen day as ISO `YYYY-MM-DD`. */
  date: string;
}

export interface CalendarRangeSelectDetail {
  /** First day of the chosen range (ISO), never after `end`. */
  start: string;
  /** Last day of the chosen range (ISO), never before `start`. */
  end: string;
}

export interface CalendarMonthSelectDetail {
  /** The chosen month as ISO `YYYY-MM`. */
  month: string;
}

export type CalendarSelection = 'single' | 'range';
/** `day` draws a month of days; `month` draws a year of months (`selection="single"` only). */
export type CalendarView = 'day' | 'month';

/** A month cell's full name (`December 2026`) — Gregorian, the value's calendar. */
const MONTH_LABEL: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', calendar: 'gregory' };

/** Months per row in the `month` view — a year is four rows of three. */
const MONTHS_PER_ROW = 3;

/** The first of each month of `year`, January first. */
function monthsOfYear(year: number): Date[] {
  return Array.from({ length: 12 }, (_, i) => new Date(year, i, 1));
}

/**
 * 날짜 피커들이 공유하는 달력 격자 — **내부 요소**다(배럴에서 내보내지 않는다).
 *
 * 격자 조립, 키보드 이동(APG grid), `min`/`max` 비활성, 오늘 표시, 여러 달 나란히 보기를
 * 소유한다. 값을 «확정»하지는 않는다 — 무엇을 골랐는지만 알리고, 그것을 값으로 삼을지는
 * 감싸는 피커가 정한다(피커마다 확정 규칙이 다르다: 단일은 즉시, 범위·일시는 [적용]일 수 있다).
 *
 * `selection="range"` 에서는 두 번 고른다 — 첫 날이 «앵커» 가 되고, 포인터나 키보드 초점이
 * 머무는 날까지가 미리 표시된다. 두 번째 날을 고르면 둘 중 앞선 날이 시작이 되어
 * `range-select` 가 난다(순서는 구성으로 보장된다 — 뒤집힌 범위는 만들어지지 않는다).
 * 앵커가 있는 동안 Escape 는 앵커만 지운다(그 Escape 는 감싸는 피커로 가지 않는다).
 * 앵커를 고른 순간은 화면 밖 상태 영역(`role="status"`)이 «시작일 … 종료일을 고르세요» 로
 * 알린다 — 화면에서는 띠가 보이지만 보조기술에는 «선택됨» 하나만 들린다.
 *
 * 감싸는 피커의 공개 `::part` 를 지키기 위해 파트 이름은 종전 `u-date-picker` 의 것을
 * 그대로 쓰고, 피커가 `exportparts` 로 다시 내보낸다.
 *
 * @csspart calendar-month - one month block (header + weekdays + grid)
 * @csspart calendar-header - the month navigation header
 * @csspart calendar-title - the "Month Year" title
 * @csspart calendar-weekdays - the weekday header row
 * @csspart calendar-grid - the date grid
 * @csspart calendar-week - one week row inside the date grid
 * @csspart day - a date cell button
 * @csspart month - a month cell button (`view="month"`)
 *
 * `view="month"` draws one year as twelve month cells (four rows of three) under a year header —
 * the arrows move by a month, up and down by a row, PageUp/PageDown by a year — and reports the pick
 * with `month-select`. `min`/`max` stay ISO days: a month is refused when it holds no day inside them.
 *
 * @event day-select - a day cell was activated (click, Enter, Space) in `selection="single"`.
 *   `detail.date` is ISO. Never fires for an out-of-range day.
 * @event range-select - the second day of a range was activated in `selection="range"`.
 *   `detail.start` ≤ `detail.end`, both ISO; the same day twice gives a one-day range.
 * @event month-select - a month cell was activated in `view="month"`. `detail.month` is ISO `YYYY-MM`.
 *   Never fires for a month with no day inside `min`/`max`.
 *
 * @internal
 */
@customElement('u-calendar')
export class UCalendar extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    selection: enumeratedValues<CalendarSelection>()(['single', 'range']),
    view: enumeratedValues<CalendarView>()(['day', 'month']),
  };

  static styles = [super.styles, styles];

  /** `single` picks one day (`value`); `range` picks two (`start`/`end`). */
  @property({ type: String }) selection: CalendarSelection = 'single';
  /** `day` (default) shows days; `month` shows the months of one year. */
  @property({ type: String }) view: CalendarView = 'day';
  /** Selected day (ISO `YYYY-MM-DD`) — drawn as `aria-selected`. `selection="single"` only. */
  @property({ type: String }) value?: string;
  /** First day of the selected range (ISO). `selection="range"` only. */
  @property({ type: String }) start?: string;
  /** Last day of the selected range (ISO). `selection="range"` only. */
  @property({ type: String }) end?: string;
  /** Earliest selectable day (ISO), inclusive. */
  @property({ type: String }) min?: string;
  /** Latest selectable day (ISO), inclusive. */
  @property({ type: String }) max?: string;
  /** App rule for days that cannot be chosen (ISO in, `true` = unavailable) — drawn and refused like
   *  a day outside `min`/`max`. */
  @property({ attribute: false }) isDateDisabled?: DateDisabledFn;
  /** How many consecutive months to show side by side. */
  @property({ type: Number, attribute: 'visible-months' }) visibleMonths: number = 1;

  /** First visible month (always the 1st of a month). */
  @state() private viewDate: Date = startOfMonth(new Date());
  /** The one day cell in the tab order (roving tabindex). */
  @state() private focusedDate: Date = new Date();
  /** First day of a range being picked (`selection="range"`), until the second day is chosen. */
  @state() private anchor?: Date;
  /** The day the pointer rests on — previews the range while an anchor is set. */
  @state() private hoverDate?: Date;

  // Distinguishes "focusedDate changed because the user is navigating the grid with arrow
  // keys" from "focusedDate changed because a header's prev/next-month button was clicked".
  // Only the former should yank focus into the grid — the latter would steal focus back off
  // the header button the user just activated.
  private grabFocusOnUpdate = false;

  /** Writes a day-of-month in the active locale's digits — rebuilt every render, so a locale change is picked up. */
  private dayNumber: Intl.NumberFormat = new Intl.NumberFormat(Locale.get(), { useGrouping: false });
  /** 이 렌더에서 쓰는 주의 첫 요일(0 = 일 … 6 = 토) — 머리글 · 격자 앞 빈 칸 · Home/End 가 한 값을 읽는다. */
  private weekStart = 0;

  /**
   * Shows the month containing `date` (ISO or `Date`) as the first visible month and makes
   * that day the roving-tabindex target. Does not move DOM focus — call `focusDay()` for that.
   */
  public showDate(date: string | Date): void {
    const d = typeof date === 'string' ? parseISODate(date) : date;
    this.viewDate = this.view === 'month' ? new Date(d.getFullYear(), 0, 1) : startOfMonth(d);
    this.focusedDate = this.view === 'month' ? startOfMonth(d) : d;
  }

  /** Moves DOM focus to the roving-tabindex day cell once the current render has settled. */
  public async focusDay(): Promise<void> {
    await this.updateComplete;
    this.dayButton(this.focusedDate)?.focus();
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('focusedDate') && this.grabFocusOnUpdate) {
      this.grabFocusOnUpdate = false;
      this.dayButton(this.focusedDate)?.focus();
    }
  }

  render() {
    if (this.view === 'month') return this.renderYear();
    const months = Array.from({ length: Math.max(1, this.visibleMonths) }, (_, i) => addMonths(this.viewDate, i));
    // 한 주는 로케일이 여는 요일에서 시작한다(`fa` 토 · `de` 월 · `en` 일) — 머리글 · 앞 빈 칸 · Home/End 가 같은 값을 읽는다.
    this.weekStart = weekStartDay(Locale.get());
    const weekdayLabels = getWeekdayLabels(this.weekStart);
    const range = this.shownRange();
    // 날짜 숫자는 로케일의 숫자 체계로 쓴다(`fa` ۵ · `ar-EG` ٥ · `bn` ৫) — 날짜 입력 칸이 이미 그 숫자로 쓰고 읽으므로 한 화면의 두 표기를 없앤다.
    // `Intl.DateTimeFormat` 의 `day` 는 `ko` 에서 «5일» 이 되므로 숫자만 내는 `NumberFormat` 으로. 한 번 만들어 모든 셀이 쓴다.
    this.dayNumber = new Intl.NumberFormat(Locale.get(), { useGrouping: false });
    return html`
      <div class="months" @pointerleave=${this.handlePointerLeave}>
        ${months.map((month, i) => this.renderMonth(month, weekdayLabels, i === 0, i === months.length - 1, range))}
      </div>
      <span class="status" role="status">${this.anchor
        ? Locale.getValue('rangeStartChosen', { date: formatDate(this.anchor, { dateStyle: 'long', calendar: 'gregory' }) })
        : ''}</span>
    `;
  }

  private renderMonth(month: Date, weekdayLabels: string[], first: boolean, last: boolean, range?: [Date, Date]) {
    // 격자는 그레고리력이다(`value` 는 그레고리력 ISO) — 제목도 같은 달력으로 읽어야 한다. 로케일 기본 달력(`fa` 페르시아력 · `th` 불교력)이면
    // 제목이 격자와 다른 달 · 다른 연도를 말한다(사람과 화면 낭독기 둘 다).
    const monthLabel = formatDate(month, { year: 'numeric', month: 'long', calendar: 'gregory' });
    return html`
      <div class="month" part="calendar-month">
        <div class="calendar-header" part="calendar-header">
          ${first
            ? html`<u-icon-button lib="internal" name="chevron-left" aria-label=${Locale.getValue('previousMonth')} ${delegate('click', this.handlePrevMonth)}></u-icon-button>`
            : html`<span class="nav-spacer"></span>`}
          <span class="calendar-title" part="calendar-title">${monthLabel}</span>
          ${last
            ? html`<u-icon-button lib="internal" name="chevron-right" aria-label=${Locale.getValue('nextMonth')} ${delegate('click', this.handleNextMonth)}></u-icon-button>`
            : html`<span class="nav-spacer"></span>`}
        </div>
        <div class="calendar-weekdays" part="calendar-weekdays" role="row">
          ${weekdayLabels.map(w => html`<span class="weekday" role="columnheader">${w}</span>`)}
        </div>
        <div class="calendar-grid" part="calendar-grid" role="grid" aria-label=${monthLabel}
          aria-multiselectable=${ifDefined(this.selection === 'range' ? 'true' : undefined)}>
          ${chunkWeeks(buildMonthGrid(month, this.weekStart)).map(week => html`
            <div class="calendar-week" part="calendar-week" role="row">
              ${week.map(date => date ? this.renderDay(date, range) : html`<span class="day-empty" role="gridcell" aria-hidden="true"></span>`)}
            </div>
          `)}
        </div>
      </div>
    `;
  }

  /** The range to draw: the preview while an anchor is set, otherwise the selected range. */
  private shownRange(): [Date, Date] | undefined {
    if (this.selection !== 'range') return undefined;
    if (this.anchor) return ordered(this.anchor, this.hoverDate ?? this.focusedDate);
    if (this.start && this.end) return ordered(parseISODate(this.start), parseISODate(this.end));
    return undefined;
  }

  private renderDay(date: Date, range?: [Date, Date]) {
    const unavailable = isDayUnavailable(date, this.min, this.max, this.isDateDisabled);
    const t = date.getTime();
    const inRange = !!range && t >= range[0].getTime() && t <= range[1].getTime();
    const selected = this.selection === 'range'
      ? (this.anchor ? isSameDay(date, this.anchor) : inRange)
      : (this.value ? isSameDay(date, parseISODate(this.value)) : false);
    return html`
      <button type="button" class="day" part="day"
        role="gridcell"
        data-iso=${toISODate(date)}
        tabindex=${isSameDay(date, this.focusedDate) ? 0 : -1}
        aria-selected=${selected}
        aria-disabled=${unavailable}
        ?data-today=${isSameDay(date, new Date())}
        ?data-in-range=${inRange}
        ?data-range-start=${!!range && isSameDay(date, range[0])}
        ?data-range-end=${!!range && isSameDay(date, range[1])}
        ?data-preview=${inRange && !!this.anchor}
        ${delegate('click', () => this.activate(date))}
        @keydown=${(e: KeyboardEvent) => this.handleDayKeydown(e, date)}
        @focus=${() => { this.focusedDate = date; }}
        @pointerenter=${() => { if (this.anchor) this.hoverDate = date; }}
      >${this.dayNumber.format(date.getDate())}</button>
    `;
  }

  /** `view="month"` — one year of month cells under a year header. */
  private renderYear() {
    const year = this.viewDate.getFullYear();
    const yearLabel = formatDate(this.viewDate, { year: 'numeric', calendar: 'gregory' });
    const months = monthsOfYear(year);
    const rows = Array.from({ length: 12 / MONTHS_PER_ROW }, (_, i) => months.slice(i * MONTHS_PER_ROW, (i + 1) * MONTHS_PER_ROW));
    const selected = this.value ? parseISODate(this.value) : undefined;
    const now = new Date();
    return html`
      <div class="month" part="calendar-month">
        <div class="calendar-header" part="calendar-header">
          <u-icon-button lib="internal" name="chevron-left" aria-label=${Locale.getValue('previousYear')} ${delegate('click', this.handlePrevYear)}></u-icon-button>
          <span class="calendar-title" part="calendar-title">${yearLabel}</span>
          <u-icon-button lib="internal" name="chevron-right" aria-label=${Locale.getValue('nextYear')} ${delegate('click', this.handleNextYear)}></u-icon-button>
        </div>
        <div class="calendar-grid months-grid" part="calendar-grid" role="grid" aria-label=${yearLabel}>
          ${rows.map(row => html`
            <div class="calendar-week" part="calendar-week" role="row">
              ${row.map(month => {
                const unavailable = isMonthOutOfRange(month, this.min, this.max);
                const monthName = formatDate(month, MONTH_LABEL);
                return html`
                  <button type="button" class="month-cell" part="month"
                    role="gridcell"
                    data-iso=${toISODate(month)}
                    tabindex=${monthDiff(month, this.focusedDate) === 0 ? 0 : -1}
                    aria-label=${monthName}
                    aria-selected=${!!selected && monthDiff(month, selected) === 0}
                    aria-disabled=${unavailable}
                    ?data-today=${monthDiff(month, now) === 0}
                    ${delegate('click', () => this.activateMonth(month))}
                    @keydown=${(e: KeyboardEvent) => this.handleMonthKeydown(e, month)}
                    @focus=${() => { this.focusedDate = month; }}
                  >${formatDate(month, { month: 'short', calendar: 'gregory' })}</button>
                `;
              })}
            </div>
          `)}
        </div>
      </div>
    `;
  }

  private activateMonth(month: Date): void {
    if (isMonthOutOfRange(month, this.min, this.max)) return;
    this.fire<CalendarMonthSelectDetail>('month-select', { detail: { month: toISOMonth(month) } });
  }

  private handlePrevYear = () => this.navigateYear(-1);
  private handleNextYear = () => this.navigateYear(1);

  private navigateYear(delta: number): void {
    this.grabFocusOnUpdate = false;
    this.viewDate = new Date(this.viewDate.getFullYear() + delta, 0, 1);
    this.focusedDate = new Date(this.viewDate.getFullYear(), this.focusedDate.getMonth(), 1);
  }

  private handleMonthKeydown = (e: KeyboardEvent, month: Date) => {
    const forward = this.isRtl ? -1 : 1;
    const column = month.getMonth() % MONTHS_PER_ROW;
    const deltas: Record<string, number> = {
      ArrowRight: forward, ArrowLeft: -forward, ArrowDown: MONTHS_PER_ROW, ArrowUp: -MONTHS_PER_ROW,
      Home: -column, End: MONTHS_PER_ROW - 1 - column, PageUp: -12, PageDown: 12,
    };
    if (e.key in deltas) {
      e.preventDefault();
      this.grabFocusOnUpdate = true;
      const next = addMonths(month, deltas[e.key]);
      this.viewDate = new Date(next.getFullYear(), 0, 1);
      this.focusedDate = next;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.activateMonth(month);
    }
  };

  private dayButton(date: Date): HTMLButtonElement | null {
    // 달 보기에서 «날» 은 그 달의 1일 — 달 칸도 1일의 ISO 를 단다.
    const iso = toISODate(this.view === 'month' ? startOfMonth(date) : date);
    return this.renderRoot.querySelector<HTMLButtonElement>(`button[data-iso="${iso}"]`);
  }

  private activate(date: Date): void {
    if (isDayUnavailable(date, this.min, this.max, this.isDateDisabled)) return;
    if (this.selection !== 'range') {
      this.fire<CalendarDaySelectDetail>('day-select', { detail: { date: toISODate(date) } });
      return;
    }
    if (!this.anchor) {
      this.anchor = date;
      this.hoverDate = undefined;
      return;
    }
    const [start, end] = ordered(this.anchor, date);
    this.anchor = undefined;
    this.hoverDate = undefined;
    this.fire<CalendarRangeSelectDetail>('range-select', {
      detail: { start: toISODate(start), end: toISODate(end) },
    });
  }

  private handlePointerLeave = () => {
    this.hoverDate = undefined;
  };

  private handlePrevMonth = () => this.navigateMonth(-1);
  private handleNextMonth = () => this.navigateMonth(1);

  private navigateMonth(delta: number): void {
    this.grabFocusOnUpdate = false;
    const next = addMonths(this.viewDate, delta);
    this.viewDate = next;
    const clampedDay = Math.min(this.focusedDate.getDate(), daysInMonth(next));
    this.focusedDate = new Date(next.getFullYear(), next.getMonth(), clampedDay);
  }

  private handleDayKeydown = (e: KeyboardEvent, date: Date) => {
    // 격자는 읽는 방향으로 흐른다 — RTL 은 «다음 날» 이 화면의 왼쪽이다.
    const forward = this.isRtl ? -1 : 1;
    const column = dayOfWeekIndex(date, this.weekStart); // Home/End 는 «그 주»의 처음/끝 — 주가 여는 요일은 로케일이 정한다
    const deltas: Record<string, number> = {
      ArrowRight: forward, ArrowLeft: -forward, ArrowDown: 7, ArrowUp: -7,
      Home: -column, End: 6 - column,
    };
    if (e.key in deltas) {
      e.preventDefault();
      // A keyboard user previews with focus, not the pointer — drop a stale pointer preview.
      this.hoverDate = undefined;
      this.moveFocus(date, deltas[e.key]);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.activate(date);
    } else if (e.key === 'Escape' && this.anchor) {
      // The first Escape abandons the half-picked range; the next one reaches the picker.
      e.preventDefault();
      e.stopPropagation();
      this.anchor = undefined;
      this.hoverDate = undefined;
    }
  };

  private moveFocus(from: Date, deltaDays: number): void {
    this.grabFocusOnUpdate = true;
    const next = addDays(from, deltaDays);
    // Scroll the visible window only when the target leaves it — in a multi-month view,
    // moving from the first month into the second must not shift the months.
    const offset = monthDiff(this.viewDate, next);
    if (offset < 0) this.viewDate = startOfMonth(next);
    else if (offset >= this.visibleMonths) this.viewDate = addMonths(next, -(this.visibleMonths - 1));
    this.focusedDate = next;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-calendar': UCalendar;
  }
  interface HTMLElementEventMap {
    'day-select': CustomEvent<CalendarDaySelectDetail>;
    'range-select': CustomEvent<CalendarRangeSelectDetail>;
    'month-select': CustomEvent<CalendarMonthSelectDetail>;
  }
}
