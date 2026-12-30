import { html, PropertyValues } from "lit";
import type { FieldAppearance, FieldSize } from '../input/UInput.js';
import { customElement, property, query, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import '../button/UButton.js';
import '../calendar/UCalendar.js';
import '../field/UField.js';
import '../icon/UIcon.js';
import '../popover/UPopover.js';

import { UFormControlElement } from "../UFormControlElement.js";
import { Locale } from "../../utilities/Locale.js";
import { CharsWidthController } from "../../utilities/chars.js";
import { dateTextPattern, formatDateText, formatDateTimeText, formatMonthText, monthTextPattern, parseDate, parseDateTime, parseMonth, type DateTextFormat } from "../../utilities/format.js";
import { UCalendar } from "../calendar/UCalendar.js";
import { DateTextController } from "../calendar/date-text-controller.js";
import { isDayUnavailable, isMonthOutOfRange, parseISODate, parseISOMonth, toISODate, toISOMonth, type DateDisabledFn } from "../calendar/dates.js";
import { normalizeTime, splitDateTime, toDateTimeOffset } from "../calendar/datetime.js";
import { UPopover } from "../popover/UPopover.js";
import { styles as pickerStyles } from "../calendar/picker.styles.js";
import { styles } from "./UDatePicker.styles.js";

import { delegate } from "../../utilities/listenInShadow.js";
import { enumeratedValues } from "../../utilities/enumerated.js";
import { setCustomState } from "../../utilities/customState.js";
/** Builds the `value` for the given mode — `datetime` always emits seconds + local offset so
 *  the result is unconditionally a valid, unambiguous ISO-8601 `DateTimeOffset` regardless of
 *  how coarse the UI input was (this is the guarantee the datetime mode request asked for). */
function buildValue(date: Date, mode: DatePickerMode, time: string): string {
  if (mode === 'month') return toISOMonth(date);
  return mode === 'datetime' ? toDateTimeOffset(toISODate(date), time) : toISODate(date);
}

/** A month bound (`YYYY-MM`) as the ISO day the calendar compares with — the first of that month.
 *  An unreadable bound is dropped rather than guessed. */
function monthBoundDay(bound: string | undefined): string | undefined {
  const month = bound ? parseISOMonth(bound) : null;
  return month ? toISODate(month) : undefined;
}

/** Splits a `value` into its date portion (as a local-midnight `Date` — no timezone conversion)
 *  and its `HH:mm:ss` time-of-day (`'00:00:00'` if absent — covers both plain date-mode values and a
 *  datetime value with no time captured yet). Seconds are kept here whatever `seconds` says, so
 *  picking another day never drops seconds a value already has. */
function splitValue(value: string): { date: Date; time: string } {
  const { day, time } = splitDateTime(value, true);
  return { date: parseISODate(day), time };
}

export type DatePickerMode = 'date' | 'datetime' | 'month';
export type { DateDisabledFn } from "../calendar/dates.js";

/**
 * A single-date(-time)-selection form control. In `mode="date"` (default) the value follows
 * the same convention as the native `input[type=date]`: an ISO `YYYY-MM-DD` string. The field is a
 * text box in both modes — type `2026-10-02`, `20261002` or `10-02` (this year), plus a time
 * (`2026-10-02 14:30`) in `mode="datetime"`, and press Enter or leave the field; the calendar is a
 * helper. The text shows as `YYYY-MM-DD` (`YYYY-MM-DD HH:mm`) whatever the browser language, or in
 * the locale's numeric order with `format="locale"`. Clicking the field opens the calendar and keeps
 * typing in the field; ArrowDown (or Alt+ArrowDown) moves into the calendar. Text that is not a date
 * clears the value and reports `badInput`, like the native input. In
 * `mode="datetime"` the value is a complete ISO-8601 `DateTimeOffset` string
 * (`YYYY-MM-DDTHH:mm:ss±HH:mm`) — the component always fills in seconds and the browser's
 * local UTC offset, so the value is unconditionally valid regardless of how coarse the time
 * input was.
 *
 * In `mode="month"` the value is a month, `YYYY-MM` (the native `input[type=month]` convention), and
 * the calendar shows the twelve months of a year with year arrows. The text box shows `2026-12`, or the
 * locale's month and year with `format="locale"` (`2026년 12월`, `December 2026`), and reads `2026-12`,
 * `202612`, `2026년 12월`, `Dec 2026` or a month alone (this year). `min`/`max` are months too.
 *
 * The calendar week starts on the active locale's first day of the week — Monday for `de` `fr` `ru`,
 * Saturday for `fa` `ar-EG`, Sunday for `en` `ko` `ja` — read from `Intl.Locale`. The weekday row, the
 * empty cells before the 1st and the Home/End keys all follow it. A browser that does not report week
 * information gets Sunday.
 *
 * Exposes a `:state(open)` custom state (via `ElementInternals.states`) while the calendar
 * popover is showing — style with `u-date-picker:state(open)::part(container)`. Unlike
 * `mode`/`clearable`, this state is never reflected as a public attribute — it exists purely
 * as a CSS hook for consumers who want to react to the open/closed state from outside.
 *
 * @csspart field - the u-field element
 * @csspart input - the text box
 * @csspart container - the element wrapping the trigger area
 * @csspart clear-button - the button that clears the value (`clearable`)
 * @csspart calendar-button - the calendar picture at the end of the box — with `display: none` the box gives its room back;
 *   a press on the box or ArrowDown still opens the calendar
 * @csspart popover - the popover element showing the calendar
 * @csspart calendar - the calendar container
 * @csspart calendar-header - the month navigation header
 * @csspart calendar-title - the "Month Year" title
 * @csspart calendar-weekdays - the weekday header row
 * @csspart calendar-grid - the date grid
 * @csspart calendar-week - one week row inside the date grid
 * @csspart time-input - the time-of-day input (datetime mode only)
 * @csspart day - a date cell button
 * @csspart month - a month cell button (`mode="month"` only)
 * @csspart calendar-footer - the row holding the "today"/"clear" quick-action buttons
 * @csspart calendar-time - the row holding the time-of-day input (datetime mode only)
 *
 * @cssprop --u-date-picker-display - host `display` (default: inline-block). Set `block` to fill
 *   the container width in forms and grid cells.
 * @cssprop --u-date-picker-width - host `width` (default: auto). Set `100%` where `block` alone
 *   does not stretch the host (e.g. inside a flex container).
 * @cssprop --date-picker-min-text - minimum width of the text area (default: 4ch). When the suffix buttons (clear · calendar) share a
 *   narrow box, the field overflows its host instead of folding the text to nothing.
 * @cssprop --date-picker-popover-width - width of the calendar popover (default: 296px, independent of trigger width — a fixed-width calendar reads more naturally)
 *
 * @event input - fires on each keystroke in the text box, after `value` has followed the typed text (empty while the
 *   text is not a date). Comes from the text box itself, so it carries no detail.
 * @event change - fires when the user clicks a date cell, confirms via keyboard, commits typed
 *   text (Enter or leaving the field — `value` itself follows the typing), changes the
 *   time input (datetime mode, once a date is set), or clicks the clear button — with `confirm`,
 *   calendar picks fire it only when Apply commits a different value. Programmatic
 *   value assignment does not fire it (same contract as native form controls).
 */
@customElement('u-date-picker')
export class UDatePicker extends UFormControlElement<string> {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    size: enumeratedValues<FieldSize>()(['sm', 'md', 'lg']),
    appearance: enumeratedValues<FieldAppearance>()(['outlined', 'soft', 'underlined', 'plain']),
    mode: enumeratedValues<DatePickerMode>()(['date', 'datetime', 'month']),
    format: enumeratedValues<DateTextFormat>()(['iso', 'locale']),
  };

  static styles = [super.styles, pickerStyles, styles];
  protected static override fieldBox = true;

  /** 크기 — 다른 필드·버튼과 같은 세 단(`md` = `--u-density`(14px) · `sm` = 그 6/7(12px) · `lg` = 8/7(16px) — 밀도 단을 바꾸면 셋이 함께 움직인다). */
  /** 필드 상자의 외형 — `u-input` · `u-select` 와 같은 넷(`outlined` 기본 · `soft` · `underlined` · `plain`). `plain` 은 상자 없이 글자처럼 서서
   *  «‹ 2026년 12월 ›» 같은 이동 묶음 가운데에 얹을 수 있다(포커스 링은 그린다). */
  @property({ type: String, reflect: true }) appearance: FieldAppearance = 'outlined';
  @property({ type: String, reflect: true }) size: FieldSize = 'md';
  /**
   * 칸이 담을 글자 수 — 지정하면 폭을 정하지 않은 칸(기본 `inline-block`)이 «N자 + 지우기·달력 버튼 + 패딩» 폭으로 그려지고,
   * 그보다 좁게 주면 넘친다(글자 영역 하한이 N자가 된다). 값의 표시 형식(`format`)이 정하는 길이를 주면 칸이 꼭 그만큼이다. `u-input` 의 `chars` 와 같은 축이다.
   * 폭을 준 칸에서는 하한으로만 쓴다.
   */
  @property({ type: Number, reflect: true }) chars?: number;
  /** `chars` 의 폭 — 그려지는 N자를 잰다(`ch` 는 글꼴 기능·자간을 빼고 잰다). */
  private readonly charsWidth = new CharsWidthController(this, {
    chars: () => this.chars,
    text: () => this.renderRoot.querySelector<HTMLElement>(".text-input"),
    box: () => this.renderRoot.querySelector<HTMLElement>('.container'),
  });

  /** `date` (default) selects a calendar day only. `datetime` also captures a time-of-day and
   *  the value becomes a complete ISO-8601 `DateTimeOffset` string. `month` selects a month and the
   *  value is `YYYY-MM`. */
  @property({ type: String, reflect: true }) mode: DatePickerMode = 'date';
  /** `mode="datetime"`: the time is entered to the second — the time input shows seconds and the
   *  text box reads and shows `HH:mm:ss`. Without it the time is to the minute (the value always
   *  carries seconds either way). */
  @property({ type: Boolean, reflect: true }) seconds: boolean = false;
  /** Minimum value (ISO YYYY-MM-DD, or YYYY-MM in `mode="month"`) — dates before this cannot be
   *  selected. Date-only even in `mode="datetime"`; time-of-day is never range-checked. */
  @property({ type: String }) min?: string;
  /** Maximum value (ISO YYYY-MM-DD, or YYYY-MM in `mode="month"`) — dates after this cannot be
   *  selected. Date-only even in `mode="datetime"`; time-of-day is never range-checked. */
  @property({ type: String }) max?: string;
  /** Whether to show the clear button */
  @property({ type: Boolean, reflect: true }) clearable: boolean = false;
  /** App rule for days that cannot be chosen — receives the ISO day, returns `true` to disable it
   *  (weekends, holidays, fully booked days). Not used in `mode="month"`. Such days cannot be picked in the calendar ("Today" too);
   *  a typed or assigned value on one reports `stepMismatch`. Property only. */
  @property({ attribute: false }) isDateDisabled?: DateDisabledFn;
  /** Placeholder text (shown when there is no value). Defaults to the pattern to type
   *  (`YYYY-MM-DD`, `YYYY-MM-DD HH:mm` in `mode="datetime"`, `YYYY-MM` in `mode="month"`). */
  @property({ type: String }) placeholder?: string;
  /** How the text box writes and reads the date: `iso` (default, `YYYY-MM-DD` in every language)
   *  or `locale` (the active locale's numeric order, e.g. `10/02/2026` in `en-US`). ISO and
   *  `20261002` are read in both. The time, in `mode="datetime"`, is always `HH:mm`. The value is
   *  ISO either way. */
  @property({ type: String, reflect: true }) format: DateTextFormat = 'iso';
  /** Picks in the calendar wait for an Apply button instead of committing at once. Choosing a day,
   *  the time, "today" or "clear" inside the calendar only stages the choice; Apply commits it, fires
   *  `change` and closes; Cancel, Escape or closing the calendar any other way drops it. Typing in
   *  the text box still commits on Enter or leaving the field. */
  @property({ type: Boolean, reflect: true }) confirm: boolean = false;

  @query('.container', true) containerEl?: HTMLElement;
  @query('u-popover', true) popoverEl?: UPopover;
  @query('u-calendar') calendarEl?: UCalendar;

  /** Unique id wiring the combobox's `aria-controls` to the calendar dialog — mirrors USelect's `listboxId`. */
  private readonly calendarId = `u-date-picker-calendar-${Math.random().toString(36).slice(2, 8)}`;

  @state() private open: boolean = false;
  /** Time-of-day for the next selection while no `value` exists yet (`mode="datetime"` only) —
   *  once `value` is set, the time input reads/writes its time portion directly instead. */
  @state() private pendingTime: string = '00:00';
  /** With `confirm`, the choice made in the open calendar that Apply would commit. */
  @state() private staged?: string;
  /** The working value when the current typing began (see `timeSource`). */
  private typedFrom?: string;
  /** The typed-date text box — what is being typed, committing it, opening the calendar. */
  private readonly textEntry = new DateTextController(this, {
    toValue: (text) => {
      if (!text.trim()) return undefined;
      const typed = this.parseTyped(text);
      if (!typed) return null;
      if (this.mode === 'datetime') this.pendingTime = typed.time;
      return buildValue(parseISODate(typed.date), this.mode, typed.time);
    },
    dayOf: (text) => this.parseTyped(text)?.date ?? null,
    shown: () => this.shownText(),
    onChange: () => this.emitChange(),
    onTyped: () => this.setValidity(),
    typingStarted: () => { this.typedFrom = this.working; },
    onBadText: () => { if (!this.novalidate) this.validate(); },
    popover: () => this.popoverEl,
    calendar: () => this.calendarEl,
    container: () => this.containerEl,
    input: () => this.textInputEl,
    interactive: () => !this.effectivelyDisabled && !this.readonly,
  });

  protected shouldValidate(changed: PropertyValues): boolean {
    return super.shouldValidate(changed) || changed.has('min') || changed.has('max') || changed.has('isDateDisabled');
  }

  protected willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    // `confirm`: each opening starts from the value, and a value committed another way while the
    // calendar is open (typed text) replaces what was staged.
    if (this.open && (changed.has('open') || changed.has('value'))) this.staged = this.value;
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);

    if (changed.has('value')) {
      this.internals?.setFormValue(this.value ?? '');
    }
    // `open`은 `@state()`(비공개) — 공개 속성으로 반사하지 않고 `:state(open)`으로만
    // 노출한다. 캘린더가 열려 있을 때 트리거를 다르게 그리고 싶은 소비자는
    // `u-date-picker:state(open)::part(container)` 형태로 훅을 건다.
    if (changed.has('open')) {
      setCustomState(this.internals, 'open', this.open);
    }
    if (changed.has('open') && this.open) {
      // The calendar only renders while open, so it exists from this update on. The popover's
      // `open` attribute (and the `visibility: hidden -> visible` CSS it drives) reflects on the
      // popover's own update cycle, which runs after this one — focusing a day button before
      // that resolves is a no-op because it is still `visibility: hidden`.
      const day = this.dayOf(this.value);
      this.textEntry.calendarOpened(day ? toISODate(day) : new Date());
    }
  }

  /** Where the time of day comes from: the working value — or, while typing has emptied it (text that is
   *  not a date yet), the value the typing started from, so a day typed key by key keeps its time. */
  private get timeSource(): string | undefined {
    return this.working ?? (this.textEntry.draft !== null ? this.typedFrom : undefined);
  }

  /** The day a value points at as a local-midnight `Date` — the first of the month in `mode="month"`;
   *  `undefined` for no value or one that is not of this mode. */
  private dayOf(value: string | undefined): Date | undefined {
    if (!value) return undefined;
    if (this.mode === 'month') return parseISOMonth(value) ?? undefined;
    const date = splitValue(value).date;
    return Number.isNaN(date.getTime()) ? undefined : date;
  }

  /** `min`/`max` as the ISO days the calendar and the range check compare with. */
  private get minDay(): string | undefined { return this.mode === 'month' ? monthBoundDay(this.min) : this.min; }
  private get maxDay(): string | undefined { return this.mode === 'month' ? monthBoundDay(this.max) : this.max; }

  /** What the open calendar shows and edits: the staged choice with `confirm`, otherwise the value. */
  private get working(): string | undefined {
    return this.confirm && this.open ? this.staged : this.value;
  }

  /** The value as the text box shows it: `YYYY-MM-DD`, or `YYYY-MM-DD HH:mm` in `mode="datetime"`. */
  private shownText(): string {
    if (!this.value) return '';
    if (this.mode === 'month') return formatMonthText(this.value, this.format);
    const { date, time } = splitValue(this.value);
    return this.mode === 'datetime'
      ? formatDateTimeText(`${toISODate(date)}T${time}`, this.format, undefined, this.seconds)
      : formatDateText(toISODate(date), this.format);
  }

  render() {
    const chars = this.charsWidth.width;
    const datetime = this.mode === 'datetime';
    const month = this.mode === 'month';
    const chooseLabel = Locale.getValue(month ? 'chooseMonth' : 'chooseDate');
    return html`
      <u-field part="field"
        ?required=${this.required}
        ?disabled=${this.effectivelyDisabled}
        ?invalid=${this.invalid}
        .label=${this.label}
        .description=${this.description}
        .descriptionDisplay=${this.descriptionDisplay}
        .validationMessage=${this.validationMessage}
      >
        <div class="container" part="container" ${delegate('click', this.textEntry.handleContainerClick)}
          .style=${chars ? `--date-picker-min-text: ${chars}` : ''}>
          <input class="text-input" part="input"
            .style=${chars ? `inline-size: ${chars}` : ''}
            type="text"
            inputmode=${datetime || (month && this.format === 'locale') ? 'text' : 'numeric'}
            autocomplete="off"
            role="combobox"
            aria-haspopup="dialog"
            aria-expanded=${this.open}
            aria-controls=${this.calendarId}
            aria-label=${ifDefined(this.resolvedAriaLabel)}
            aria-description=${ifDefined(this.resolvedAriaDescription)}
            aria-invalid=${this.textEntry.badText ? 'true' : 'false'}
            placeholder=${this.placeholder ?? (month ? monthTextPattern() : datetime ? `${dateTextPattern(this.format)} ${this.seconds ? 'HH:mm:ss' : 'HH:mm'}` : dateTextPattern(this.format))}
            .value=${this.textEntry.text}
            ?disabled=${this.effectivelyDisabled}
            ?readonly=${this.readonly}
            @input=${this.textEntry.handleInput}
            @keydown=${this.textEntry.handleKeydown}
            @blur=${this.textEntry.commit}
          />
          <u-icon class="suffix-item" part="clear-button"
            ?hidden=${!this.clearable || !this.value || this.effectivelyDisabled || this.readonly}
            role="button"
            tabindex="0"
            aria-label=${Locale.getValue('clear')}
            lib="internal"
            name="x"
            ${delegate('click', this.handleClearClick)}
            @keydown=${this.handleClearKeydown}
          ></u-icon>
          <u-icon class="suffix-item calendar-button" part="calendar-button"
            role="button"
            tabindex="-1"
            aria-label=${chooseLabel}
            ?hidden=${this.effectivelyDisabled || this.readonly}
            lib="internal"
            name="calendar"
            ${delegate('click', this.textEntry.handleCalendarButtonClick)}
          ></u-icon>
        </div>
      </u-field>

      <u-popover part="popover"
        id=${this.calendarId}
        role="dialog"
        aria-label=${chooseLabel}
        for=".container"
        trigger="manual"
        strategy="fixed"
        placement="bottom-start"
        offset="4"
        @show=${this.handlePopoverShow}
        @hide=${this.handlePopoverHide}
      >
        ${this.open ? this.renderCalendar() : ''}
      </u-popover>
    `;
  }

  private renderCalendar() {
    return html`
      <div class="calendar" part="calendar" ${delegate('mousedown', this.textEntry.holdFocus)}>
        <u-calendar
          exportparts="calendar-header, calendar-title, calendar-weekdays, calendar-grid, calendar-week, day, month"
          .view=${this.mode === 'month' ? 'month' : 'day'}
          .value=${(() => { const day = this.dayOf(this.working); return day ? toISODate(day) : undefined; })()}
          .min=${this.minDay}
          .max=${this.maxDay}
          .isDateDisabled=${this.mode === 'month' ? undefined : this.isDateDisabled}
          @day-select=${this.handleDaySelect}
          @month-select=${this.handleMonthSelect}
          @keydown=${this.handleCalendarKeydown}
        ></u-calendar>
        ${this.renderTimeRow()}
        ${this.renderFooter()}
      </div>
    `;
  }

  private renderTimeRow() {
    if (this.mode !== 'datetime') return '';
    const source = this.timeSource;
    const time = source ? splitValue(source).time : this.pendingTime;
    return html`
      <div class="calendar-time" part="calendar-time">
        <input type="time" class="time-input" part="time-input"
          aria-label=${Locale.getValue('time')}
          step=${ifDefined(this.seconds ? '1' : undefined)}
          .value=${normalizeTime(time, this.seconds)}
          @change=${this.handleTimeChange}
        />
      </div>
    `;
  }

  private renderFooter() {
    const todayDisabled = this.unavailable(new Date());
    return html`
      <div class="calendar-footer" part="calendar-footer">
        <u-button appearance="plain" size="sm" ?disabled=${todayDisabled} ${delegate('click', this.handleTodayClick)}>${Locale.getValue(this.mode === 'month' ? 'thisMonth' : 'today')}</u-button>
        ${this.clearable && this.working ? html`
          <u-button appearance="plain" size="sm" ${delegate('click', this.handleFooterResetClick)}>${Locale.getValue('clear')}</u-button>
        ` : ''}
        ${this.confirm ? html`
          <span class="confirm-actions">
            <u-button appearance="plain" size="sm" ${delegate('click', this.handleCancelClick)}>${Locale.getValue('cancel')}</u-button>
            <u-button size="sm" ${delegate('click', this.handleApplyClick)}>${Locale.getValue('apply')}</u-button>
          </span>
        ` : ''}
      </div>
    `;
  }

  /** A day the calendar refuses — outside `min`/`max` or disabled by `isDateDisabled`. */
  private unavailable(date: Date): boolean {
    if (this.mode === 'month') return isMonthOutOfRange(date, this.minDay, this.maxDay);
    return isDayUnavailable(date, this.min, this.max, this.isDateDisabled);
  }

  /** `timeOverride` lets a caller force the time-of-day (the "today" quick action wants
   *  "right now", overriding whatever time was previously set) — a plain day-cell click omits
   *  it, which preserves the existing time-of-day (or `pendingTime`) so switching the date
   *  alone doesn't clobber a time the user already picked. */
  private selectDay(date: Date, timeOverride?: string): void {
    if (this.unavailable(date)) return;
    const source = this.mode === 'datetime' ? this.timeSource : undefined;
    const time = timeOverride ?? (source ? splitValue(source).time : this.pendingTime);
    const iso = buildValue(date, this.mode, time);
    if (this.mode === 'datetime') this.pendingTime = time;
    if (this.confirm) {
      this.staged = iso;
      return;
    }
    if (this.textEntry.settle(iso)) this.emitChange();
    this.popoverEl?.hide();
    (this.textInputEl ?? this.containerEl)?.focus();
  }

  /** Time input change — only commits into `value` once a date already exists (matches native
   *  `datetime-local`: a time alone isn't a complete value). Before that, it just remembers
   *  `pendingTime` for whenever a day gets picked. Doesn't close the popover or refocus the
   *  trigger — unlike selecting a day, adjusting the time doesn't conclude the interaction. */
  private handleTimeChange = (e: Event) => {
    const time = normalizeTime((e.target as HTMLInputElement).value || '00:00', this.seconds);
    this.pendingTime = time;
    if (this.confirm) {
      if (this.staged) this.staged = buildValue(splitValue(this.staged).date, this.mode, time);
      return;
    }
    if (!this.value) return;
    const iso = buildValue(splitValue(this.value).date, this.mode, time);
    if (this.textEntry.settle(iso)) this.emitChange();
  };

  private handleDaySelect = (e: CustomEvent<{ date: string }>) => {
    this.selectDay(parseISODate(e.detail.date));
  };

  private handleMonthSelect = (e: CustomEvent<{ month: string }>) => {
    const month = parseISOMonth(e.detail.month);
    if (month) this.selectDay(month);
  };

  private get textInputEl(): HTMLInputElement | null {
    return this.shadowRoot?.querySelector<HTMLInputElement>('.text-input') ?? null;
  }

  /** The typed text as a date (ISO) and, in `mode="datetime"`, a time — or `null` when it is not one.
   *  Typing only a date in `mode="datetime"` keeps the time already set (or the pending one). */
  private parseTyped(text: string): { date: string; time: string } | null {
    if (this.mode === 'month') {
      const month = parseMonth(text);
      return month ? { date: `${month}-01`, time: this.pendingTime } : null;
    }
    if (this.mode !== 'datetime') {
      const date = parseDate(text, { format: this.format });
      return date ? { date, time: this.pendingTime } : null;
    }
    const source = this.timeSource;
    const keep = source ? splitValue(source).time : this.pendingTime;
    const dt = parseDateTime(text, { format: this.format, defaultTime: keep, seconds: this.seconds });
    return dt ? { date: dt.slice(0, 10), time: dt.slice(11) } : null;
  }

  /** Escape inside the grid closes the calendar and returns focus to the trigger — the grid
   *  itself does not know it lives in a popover, so the picker owns this. */
  private handleCalendarKeydown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    this.popoverEl?.hide();
    (this.textInputEl ?? this.containerEl)?.focus();
  };

  private handlePopoverShow = () => {
    this.open = true;
  };

  private handlePopoverHide = () => {
    this.open = false;
  };

  private handleClearClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    this.resetValue();
    (this.textInputEl ?? this.containerEl)?.focus();
  };

  /** "오늘" 퀵액션 — 달력이 이미 `data-today` 로 표시 중인 날을 실제로 선택하는 것뿐이라
   *  `selectDay`를 그대로 탄다
   *  (범위 밖이면 `selectDay`가 조용히 no-op — 클릭 불가 상태인 day 셀과 동일 규약).
   *  datetime 모드에서는 "지금"을 통째로 채우는 것이 소비자 요청의 본질
   *  이라 시간까지 `now`로 덮어쓴다 — 평범한 day 셀 클릭과 달리 기존 시각을 보존하지 않는다. */
  private handleTodayClick = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const time = this.mode === 'datetime'
      ? `${pad(now.getHours())}:${pad(now.getMinutes())}${this.seconds ? `:${pad(now.getSeconds())}` : ''}`
      : undefined;
    this.selectDay(now, time);
  };

  /** 캘린더 팝오버 안 "초기화" 퀵액션 — 트리거의 clear 아이콘(`handleClearClick`)과 값을
   *  비우는 로직은 같지만, 팝오버가 열린 채로 눌렸으므로 선택 완료와 동일하게 닫아 준다. */
  private handleFooterResetClick = () => {
    if (this.confirm) {
      this.staged = undefined;
      return;
    }
    this.resetValue();
    this.popoverEl?.hide();
    (this.textInputEl ?? this.containerEl)?.focus();
  };

  /** `confirm` 모드의 «적용» — 달력에서 고른 것을 값으로 확정한다(비운 채면 값을 비운다). */
  private handleApplyClick = () => {
    const next = this.staged;
    if (this.textEntry.settle(next)) this.emitChange();
    this.popoverEl?.hide();
    (this.textInputEl ?? this.containerEl)?.focus();
  };

  /** `confirm` 모드의 «취소» — 고른 것은 다음에 열 때 값에서 다시 시작하므로 닫기만 하면 버려진다. */
  private handleCancelClick = () => {
    this.popoverEl?.hide();
    (this.textInputEl ?? this.containerEl)?.focus();
  };

  private resetValue(): void {
    if (this.textEntry.settle(undefined)) this.emitChange();
  }

  /** suffix `u-icon`은 순수 표시 요소(버튼 아님)라 네이티브 키보드 활성화가 없다 —
   *  `role="button"`+`tabindex="0"`로 포커스 가능하게 한 뒤, Enter/Space를 같은 클릭
   *  핸들러로 릴레이한다(`UInput`/`USelect`의 동일 패턴과 일치). */
  private handleClearKeydown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    this.handleClearClick(e as unknown as MouseEvent);
  };

  private emitChange(): void {
    if (!this.novalidate) this.validate();
    this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  }

  protected setValidity(): void {
    let flags: ValidityStateFlags = {};
    let message = '';
    const day = this.dayOf(this.value);
    const { minDay, maxDay } = this;

    if (this.textEntry.unreadable) {
      flags = { badInput: true };
      message = Locale.getValue('badInput');
    } else if (this.required && !this.value) {
      flags = { valueMissing: true };
      message = Locale.getValue('valueMissing');
    } else if (day && minDay && day.getTime() < parseISODate(minDay).getTime()) {
      flags = { rangeUnderflow: true };
      message = Locale.getValue('rangeUnderflow', { min: this.min! });
    } else if (day && maxDay && day.getTime() > parseISODate(maxDay).getTime()) {
      flags = { rangeOverflow: true };
      message = Locale.getValue('rangeOverflow', { max: this.max! });
    } else if (day && this.mode !== 'month' && this.isDateDisabled?.(toISODate(day))) {
      // The native analogue is a date input's `step`: a readable day the control does not allow.
      flags = { stepMismatch: true };
      message = Locale.getValue('dateUnavailable');
    }

    this.commit(flags, message, this.textInputEl ?? this.containerEl ?? undefined);
  }

  public reset(): void {
    this.value = undefined;
    this.textEntry.clear();
    this.invalid = false;
  }

  /** `.container`는 div라 네이티브 `disabled`가 없다 — disabled일 때 `tabindex="-1"`로만
   *  Tab 순서에서 빠지고 프로그램적 `.focus()`는 여전히 통과하므로, `UInput.focus()`가
   *  네이티브 `disabled` `<input>`에서 얻는 것과 같은 no-op을 여기서 직접 재현한다. */
  public override focus(options?: FocusOptions): void {
    this.renderForFocus();
    if (this.effectivelyDisabled) return;
    (this.textInputEl ?? this.containerEl)?.focus(options);
  }

  public blur(): void {
    (this.textInputEl ?? this.containerEl)?.blur();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-date-picker': UDatePicker;
  }
}
