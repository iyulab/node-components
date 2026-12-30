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
import { CharsWidthController, charsCount } from "../../utilities/chars.js";
import {
  dateTextPattern, formatDateRangeText, formatDateTimeRangeText, parseDateRange, parseDateTimeRange,
  type DateTextFormat,
} from "../../utilities/format.js";
import { UCalendar, type CalendarRangeSelectDetail } from "../calendar/UCalendar.js";
import { DateTextController } from "../calendar/date-text-controller.js";
import { parseISODate, type DateDisabledFn } from "../calendar/dates.js";
import { normalizeTime, sameDateTime, splitDateTime, toDateTimeOffset, toLocalDateTime } from "../calendar/datetime.js";
import type { DatePickerMode } from "../date-picker/UDatePicker.js";

/** The range picker picks days, or days with a time — a month range is not one of its modes. */
export type DateRangePickerMode = Exclude<DatePickerMode, 'month'>;
import { styles as pickerStyles } from "../calendar/picker.styles.js";
import { UPopover } from "../popover/UPopover.js";
import { devWarnOnce } from "../../utilities/devWarning.js";
import { resolvePresets, type DateRangePresetOption, type ResolvedPreset } from "./presets.js";
import { styles } from "./UDateRangePicker.styles.js";

import { delegate } from "../../utilities/listenInShadow.js";
import { enumeratedValues } from "../../utilities/enumerated.js";
import { setCustomState } from "../../utilities/customState.js";
export type { DateRangePreset, DateRangePresetName, DateRangePresetOption } from "./presets.js";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
/** The end a range does not have, as ISO 8601-2 writes it. */
const OPEN = '..';

/** Splits `"start/end"` into its two halves — ISO dates, or in `mode="datetime"` ISO date-times read
 *  as this browser's wall clock (a half with an offset is an instant — `toLocalDateTime`), or as
 *  written with `local` off; `undefined` unless both halves have that shape. With `openEnded` one half may be `..`,
 *  and reads as `''`. */
function parseInterval(
  value: string | undefined, { mode, openEnded }: { mode: DateRangePickerMode; openEnded: boolean }, local = true,
): { start: string; end: string } | undefined {
  if (!value) return undefined;
  const [start = '', end = '', ...rest] = value.split('/');
  const shape = mode === 'datetime' ? ISO_DATE_TIME : ISO_DATE;
  const open = (half: string) => openEnded && half === OPEN;
  if (rest.length || (open(start) && open(end)) || ![start, end].every((half) => open(half) || shape.test(half))) return undefined;
  const read = (half: string) => (open(half) ? '' : mode === 'datetime' && local ? toLocalDateTime(half) : half);
  return { start: read(start), end: read(end) };
}

/** Whether `start` comes after `end` — by day in `date` mode, by instant in `datetime` mode. An open range cannot. */
function reversed(start: string, end: string, mode: DateRangePickerMode): boolean {
  if (!start || !end) return false;
  return mode === 'datetime' ? new Date(start).getTime() > new Date(end).getTime() : start > end;
}

/** The ISO day of a half (`YYYY-MM-DD` either way) — a half with an offset on this browser's wall clock. */
const dayPart = (half: string) => half && splitDateTime(half).day;


/**
 * A date-range form control — one field for a period such as "orders placed between".
 *
 * The value is an ISO 8601 time interval of two calendar days, `YYYY-MM-DD/YYYY-MM-DD`, start
 * first: one string, so it works as an attribute and submits with a form as a single field.
 * `start` and `end` read the two halves. The picker never holds a reversed range — choosing the
 * earlier day second makes it the start, and a reversed value set from code is put in order.
 *
 * The field is a text box: type `2026-10-01 ~ 2026-10-31` (also `–`, ` - `, the ISO interval with
 * `/`, a short second day such as `10-31`, or one day for a one-day range) and press Enter or leave
 * the field. It shows `YYYY-MM-DD – YYYY-MM-DD` whatever the browser language, or the locale's
 * numeric order with `format="locale"`. Clicking the field opens the calendar and keeps the caret
 * in the text box; ArrowDown (or Alt+ArrowDown) moves into the calendar. Text that is not a range
 * clears the value and reports `badInput`.
 *
 * `mode="datetime"` adds a start time and an end time: each half of the value is a complete
 * ISO-8601 `DateTimeOffset` (`2026-10-01T09:00:00+09:00/2026-10-31T18:00:00+09:00`), and the text
 * box reads `2026-10-01 09:00 ~ 2026-10-31 18:00` or `2026-10-01 09:00 ~ 18:00` (a time alone ends on
 * the first day). The first range picked covers its days whole (00:00 to 23:59); after that, picking
 * other days keeps the times set. `min`/`max` and `isDateDisabled` stay date-only.
 *
 * The calendar shows two months. The first day chosen is an anchor and the range previews up to
 * the day under the pointer or keyboard focus; the second day completes the range, fires
 * `change` and closes the calendar. Escape while an anchor is set drops it; Escape again closes.
 *
 * `presets` adds a list of quick ranges beside the calendar — built-in names (`today`, `yesterday`,
 * `last7Days`, `last30Days`, `last3Months`, `last6Months`, `thisWeek`, `lastWeek`, `thisMonth`, `lastMonth`, `thisYear`, which
 * can be written as a space-separated attribute) and app-defined `{ label, range }` objects, in the
 * order given. Picking one sets the range at once, fires `change` and closes the calendar. A preset
 * whose range reaches outside `min`/`max` is disabled; the one equal to the current range is
 * marked `aria-pressed="true"`. Relative ranges are computed when drawn.
 *
 * `open-ended` lets a period have one end only — «since …», «until …» (`2026-12-01/..`, `../2026-12-31`).
 *
 * The calendar week starts on the active locale's first day of the week (same as `u-date-picker`);
 * `thisWeek` and `lastWeek` follow it.
 *
 * Exposes a `:state(open)` custom state while the calendar is showing.
 *
 * @csspart field - the u-field element
 * @csspart input - the text box
 * @csspart container - the element wrapping the trigger area
 * @csspart clear-button - the button that clears the value (`clearable`)
 * @csspart calendar-button - the calendar picture at the end of the box — with `display: none` the box gives its room back;
 *   a press on the box or ArrowDown still opens the calendar
 * @csspart popover - the popover element showing the calendar
 * @csspart calendar - the calendar container
 * @csspart calendar-month - one month block
 * @csspart calendar-header - a month navigation header
 * @csspart calendar-title - a "Month Year" title
 * @csspart calendar-weekdays - a weekday header row
 * @csspart calendar-grid - a date grid
 * @csspart calendar-week - one week row inside a date grid
 * @csspart calendar-open-ends - the row of the two buttons that leave one end open (`open-ended`)
 * @csspart day - a date cell button
 * @csspart calendar-time - the row holding the start and end time inputs (`mode="datetime"` only)
 * @csspart time-input - a time-of-day input (`mode="datetime"` only)
 * @csspart calendar-footer - the row holding the "clear" quick action
 * @csspart presets - the list of quick ranges beside the calendar
 * @csspart preset - one quick-range button
 *
 * @cssprop --u-date-range-picker-display - host `display` (default: inline-block). Set `block` to
 *   fill the container width in forms and grid cells.
 * @cssprop --u-date-range-picker-width - host `width` (default: auto). Set `100%` where `block`
 *   alone does not stretch the host (e.g. inside a flex container).
 * @cssprop --date-range-picker-min-text - minimum width of the text area (default: 4ch). When the suffix buttons (clear · calendar) share a
 *   narrow box, the field overflows its host instead of folding the text to nothing.
 *
 * @event input - fires on each keystroke in the text box, after `value` has followed the typed text (empty while the
 *   text is not a range). Comes from the text box itself, so it carries no detail.
 * @event change - fires when the user completes a range, commits typed text (Enter or leaving the
 *   field — `value` itself follows the typing) or clears it (with `confirm`, when Apply
 *   commits a different value). Programmatic value
 *   assignment does not fire it (same contract as native form controls).
 */
@customElement('u-date-range-picker')
export class UDateRangePicker extends UFormControlElement<string> {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    size: enumeratedValues<FieldSize>()(['sm', 'md', 'lg']),
    appearance: enumeratedValues<FieldAppearance>()(['outlined', 'soft', 'underlined', 'plain']),
    format: enumeratedValues<DateTextFormat>()(['iso', 'locale']),
    mode: enumeratedValues<DateRangePickerMode>()(['date', 'datetime']),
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
   * 그보다 좁게 주면 넘친다(글자 영역 하한이 N자가 된다). 두 날짜와 구분자(`a – b`)를 담을 길이를 준다. `u-input` 의 `chars` 와 같은 축이다.
   * 폭을 준 칸에서는 하한으로만 쓴다.
   */
  @property({ type: Number, reflect: true }) chars?: number;
  /** `chars` 의 폭 — 그려지는 N자를 잰다(`ch` 는 글꼴 기능·자간을 빼고 잰다). */
  private readonly charsWidth = new CharsWidthController(this, {
    chars: () => this.chars,
    text: () => this.renderRoot.querySelector<HTMLElement>(".text-input"),
    box: () => this.renderRoot.querySelector<HTMLElement>('.container'),
  });
  /**
   * `chars` 가 없을 때의 자연 폭 — 자리표시와 범위 글(두 날짜 + 구분자) 중 긴 쪽을 그려 잰다. 입력의 기본 폭(`size` 20)은 범위
   * 자리표시보다 짧아 끝이 잘렸다. 치는 동안의 글자로는 늘리지 않는다(칸이 들썩이지 않게).
   */
  private readonly naturalWidth = new CharsWidthController(this, {
    chars: () => (charsCount(this.chars) ? undefined : this.naturalSample().length),
    sample: () => this.naturalSample(),
    text: () => this.renderRoot.querySelector<HTMLElement>(".text-input"),
    box: () => this.renderRoot.querySelector<HTMLElement>('.container'),
  });

  private textPattern(): string {
    return this.mode === 'datetime' ? `${dateTextPattern(this.format)} ${this.seconds ? 'HH:mm:ss' : 'HH:mm'}` : dateTextPattern(this.format);
  }

  /** 자연 폭을 정하는 글 — 자리표시, 또는 같은 꼴의 범위 값(패턴 글자 자리에 숫자) 중 긴 쪽. */
  private naturalSample(): string {
    const pattern = this.textPattern();
    const placeholder = this.placeholder ?? `${pattern} – ${pattern}`;
    const valueShape = `${pattern} – ${pattern}`.replace(/[A-Za-z]/g, '0');
    return placeholder.length >= valueShape.length ? placeholder : valueShape;
  }

  /** Earliest selectable day (ISO `YYYY-MM-DD`), inclusive. */
  @property({ type: String }) min?: string;
  /** Latest selectable day (ISO `YYYY-MM-DD`), inclusive. */
  @property({ type: String }) max?: string;
  /** Whether to show the clear button */
  @property({ type: Boolean, reflect: true }) clearable: boolean = false;
  /** App rule for days that cannot be chosen — receives the ISO day, returns `true` to disable it.
   *  Such a day cannot start or end a range, though a range may run across it (a week across a
   *  weekend); a preset that starts or ends on one is disabled. A typed or assigned range that starts
   *  or ends on one reports `stepMismatch`. Property only. */
  @property({ attribute: false }) isDateDisabled?: DateDisabledFn;
  /** Placeholder text (shown when there is no value). Defaults to the pattern to type. */
  @property({ type: String }) placeholder?: string;
  /** How the text box writes and reads each day: `iso` (default, `YYYY-MM-DD` in every language) or
   *  `locale` (the active locale's numeric order). ISO is read in both. The value is ISO either way. */
  @property({ type: String, reflect: true }) format: DateTextFormat = 'iso';
  /**
   * Quick ranges listed beside the calendar, in display order — built-in names and app-defined
   * `{ label, range }` presets. As an attribute: space-separated built-in names
   * (`presets="today last7Days thisMonth"`). Empty (default) shows no list.
   */
  @property({
    attribute: 'presets',
    converter: { fromAttribute: (v: string | null) => (v ?? '').split(/\s+/).filter(Boolean) },
  })
  presets: DateRangePresetOption[] = [];
  /** Picks in the calendar wait for an Apply button instead of committing at once. Completing a
   *  range, choosing a preset or "clear" inside the calendar only stages the choice; Apply commits
   *  it, fires `change` and closes; Cancel, Escape or closing the calendar any other way drops it.
   *  Typing in the text box still commits on Enter or leaving the field. */
  @property({ type: Boolean, reflect: true }) confirm: boolean = false;
  /** `date` (default) picks a period of days. `datetime` adds a start and an end time; each half of
   *  the value becomes a complete ISO-8601 `DateTimeOffset` (`…T09:00:00+09:00/…T18:00:00+09:00`). */
  @property({ type: String, reflect: true }) mode: DateRangePickerMode = 'date';
  /** `mode="datetime"`: times are entered to the second — the time inputs show seconds, the text box
   *  reads and shows `HH:mm:ss`, and a whole day ends at `23:59:59`. */
  @property({ type: Boolean, reflect: true }) seconds: boolean = false;

  /** A period may have one end only, «since …» or «until …»: the value is then `2026-12-01/..` or `../2026-12-31`
   *  (ISO 8601-2). Type `2026-12-01 ~` or `~ 2026-12-31`, or pick a day in the calendar and one of the two buttons under it. */
  @property({ type: Boolean, reflect: true, attribute: 'open-ended' }) openEnded: boolean = false;

  /** Start of the range — the ISO day, or in `mode="datetime"` the ISO date-time; `undefined` when
   *  there is no range, or it is open there. */
  get start(): string | undefined {
    return parseInterval(this.value, this, false)?.start || undefined;
  }

  /** End of the range — the ISO day, or in `mode="datetime"` the ISO date-time; `undefined` when
   *  there is no range, or it is open there. */
  get end(): string | undefined {
    return parseInterval(this.value, this, false)?.end || undefined;
  }

  @query('.container', true) containerEl?: HTMLElement;
  @query('u-popover', true) popoverEl?: UPopover;
  @query('u-calendar') calendarEl?: UCalendar;

  private readonly calendarId = `u-date-range-picker-calendar-${Math.random().toString(36).slice(2, 8)}`;

  @state() private open: boolean = false;
  /** With `confirm`, the range chosen in the open calendar that Apply would commit. */
  @state() private staged?: string;
  /** The working value when the current typing began (see `timeSource`). */
  private typedFrom?: string;
  /** `mode="datetime"`: the times the next range takes while there is none yet — once a range
   *  exists, the time inputs read and write its halves instead. */
  @state() private pendingTimes?: { start: string; end: string };

  /** Times a whole-day range takes in `mode="datetime"` — a preset or a first calendar pick: from
   *  the first minute (or second, with `seconds`) to the last. */
  private get wholeDay(): { start: string; end: string } {
    return this.seconds ? { start: '00:00:00', end: '23:59:59' } : { start: '00:00', end: '23:59' };
  }
  /** The typed-range text box — what is being typed, committing it, opening the calendar. */
  private readonly textEntry = new DateTextController(this, {
    toValue: (text) => {
      if (!text.trim()) return undefined;
      const range = this.parseTyped(text);
      if (!range) return null;
      return this.build(dayPart(range.start), dayPart(range.end), {
        start: range.start.slice(11) || this.wholeDay.start,
        end: range.end.slice(11) || this.wholeDay.end,
      });
    },
    dayOf: (text) => {
      const range = this.parseTyped(text);
      return range ? dayPart(range.start || range.end) : null;
    },
    shown: () => {
      const range = parseInterval(this.value, this);
      if (!range) return this.value ?? '';
      return this.mode === 'datetime'
        ? formatDateTimeRangeText(range.start, range.end, this.format, undefined, this.seconds)
        : formatDateRangeText(range.start, range.end, this.format);
    },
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

  protected willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    // A reversed range set from code is put in order — the picker never holds end < start.
    // Not a user action, so no `change` (same as any programmatic assignment).
    if (changed.has('value')) {
      const range = parseInterval(this.value, this);
      if (range && reversed(range.start, range.end, this.mode)) this.value = `${range.end}/${range.start}`;
    }
    // `confirm`: each opening starts from the value, and a value committed another way while the
    // calendar is open (typed text) replaces what was staged.
    if (this.open && (changed.has('open') || changed.has('value'))) this.staged = this.value;
  }

  /** What the open calendar shows and edits: the staged range with `confirm`, otherwise the value. */
  /** Where the time of day comes from: the working value — or, while typing has emptied it (text that is
   *  not a date yet), the value the typing started from, so days typed key by key keep their times. */
  private get timeSource(): string | undefined {
    return this.working ?? (this.textEntry.draft !== null ? this.typedFrom : undefined);
  }

  private get working(): string | undefined {
    return this.confirm && this.open ? this.staged : this.value;
  }

  /** The times the working range has — or, without one, the ones the next range takes. */
  private workingTimes(): { start: string; end: string } {
    const range = parseInterval(this.timeSource, this);
    if (this.mode !== 'datetime' || !range) return this.pendingTimes ?? this.wholeDay;
    const whole = this.pendingTimes ?? this.wholeDay;
    return {
      start: range.start ? splitDateTime(range.start, true).time : whole.start,
      end: range.end ? splitDateTime(range.end, true).time : whole.end,
    };
  }

  /** The value for two days (and, in `mode="datetime"`, two times), earlier first. */
  private build(startDay: string, endDay: string, times: { start: string; end: string }): string {
    const half = (day: string, time: string) => (day && this.mode === 'datetime' ? toDateTimeOffset(day, time) : day);
    const start = half(startDay, times.start);
    const end = half(endDay, times.end);
    return reversed(start, end, this.mode) ? `${end}/${start}` : `${start || OPEN}/${end || OPEN}`;
  }

  /** Typed text as a range — days, or in `mode="datetime"` local date-times. A day typed without a
   *  time keeps the working range's time at that end. */
  private parseTyped(text: string): { start: string; end: string } | null {
    const { format, openEnded, seconds } = this;
    if (this.mode !== 'datetime') return parseDateRange(text, { format, openEnded });
    const times = this.workingTimes();
    return parseDateTimeRange(text, { format, openEnded, seconds, startTime: times.start, endTime: times.end });
  }

  protected shouldValidate(changed: PropertyValues): boolean {
    return super.shouldValidate(changed) || changed.has('min') || changed.has('max') || changed.has('isDateDisabled')
      || changed.has('openEnded');
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('value')) {
      this.internals?.setFormValue(this.value ?? '');
    }
    if (changed.has('open')) {
      setCustomState(this.internals, 'open', this.open);
    }
    if (changed.has('open') && this.open) {
      // The calendar renders only while open, so a stale half-picked range never survives a
      // reopen. Focus waits for the popover's own update (it is `visibility: hidden` until then).
      this.textEntry.calendarOpened(dayPart(this.start ?? this.end ?? '') || new Date());
    }
  }

  render() {
    const chars = this.charsWidth.width;
    const pattern = this.textPattern();
    const placeholder = this.placeholder ?? `${pattern} – ${pattern}`;
    const width = chars ?? this.naturalWidth.width;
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
          .style=${chars ? `--date-range-picker-min-text: ${chars}` : ''}>
          <input class="text-input" part="input"
            .style=${width ? `inline-size: ${width}` : ''}
            type="text"
            autocomplete="off"
            role="combobox"
            aria-haspopup="dialog"
            aria-expanded=${this.open}
            aria-controls=${this.calendarId}
            aria-label=${ifDefined(this.resolvedAriaLabel)}
            aria-description=${ifDefined(this.resolvedAriaDescription)}
            aria-invalid=${this.textEntry.badText ? 'true' : 'false'}
            placeholder=${placeholder}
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
            aria-label=${Locale.getValue('chooseDateRange')}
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
        aria-label=${Locale.getValue('chooseDateRange')}
        for=".container"
        trigger="manual"
        strategy="fixed"
        placement="bottom-start"
        offset="4"
        shift
        @show=${this.handlePopoverShow}
        @hide=${this.handlePopoverHide}
      >
        ${this.open ? this.renderCalendar() : ''}
      </u-popover>
    `;
  }

  private renderCalendar() {
    const presets = resolvePresets(this.presets, new Date(), name =>
      devWarnOnce(`date-range-preset:${name}`, `u-date-range-picker: unknown preset "${name}" — it is not listed.`));
    const working = parseInterval(this.working, this);
    const showClear = this.clearable && !!this.working;
    return html`
      <div class="body">
        ${presets.length ? this.renderPresets(presets) : ''}
        <div class="calendar" part="calendar" ${delegate('mousedown', this.textEntry.holdFocus)}>
          <u-calendar
            exportparts="calendar-month, calendar-header, calendar-title, calendar-weekdays, calendar-grid, calendar-week, calendar-open-ends, day"
            selection="range"
            ?open-ended=${this.openEnded}
            visible-months="2"
            .start=${working && (dayPart(working.start) || undefined)}
            .end=${working && (dayPart(working.end) || undefined)}
            .min=${this.min}
            .max=${this.max}
            .isDateDisabled=${this.isDateDisabled}
            @range-select=${this.handleRangeSelect}
            @keydown=${this.handleCalendarKeydown}
          ></u-calendar>
          ${this.renderTimeRow()}
          ${showClear || this.confirm ? html`
            <div class="calendar-footer" part="calendar-footer">
              ${showClear ? html`
                <u-button appearance="plain" size="sm" ${delegate('click', this.handleFooterResetClick)}>${Locale.getValue('clear')}</u-button>
              ` : ''}
              ${this.confirm ? html`
                <span class="confirm-actions">
                  <u-button appearance="plain" size="sm" ${delegate('click', this.handleCancelClick)}>${Locale.getValue('cancel')}</u-button>
                  <u-button size="sm" ${delegate('click', this.handleApplyClick)}>${Locale.getValue('apply')}</u-button>
                </span>
              ` : ''}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  private renderTimeRow() {
    if (this.mode !== 'datetime') return '';
    const times = this.workingTimes();
    const range = parseInterval(this.working, this);
    return html`
      <div class="calendar-time" part="calendar-time">
        <label class="time-field">${Locale.getValue('startTime')}
          <input type="time" class="time-input" part="time-input"
            step=${ifDefined(this.seconds ? '1' : undefined)}
            .value=${normalizeTime(times.start, this.seconds)}
            ?disabled=${!!range && !range.start}
            @change=${(e: Event) => this.handleTimeChange('start', e)}
          />
        </label>
        <label class="time-field">${Locale.getValue('endTime')}
          <input type="time" class="time-input" part="time-input"
            step=${ifDefined(this.seconds ? '1' : undefined)}
            .value=${normalizeTime(times.end, this.seconds)}
            ?disabled=${!!range && !range.end}
            @change=${(e: Event) => this.handleTimeChange('end', e)}
          />
        </label>
      </div>
    `;
  }

  /** A time input changed — with a range, that end moves (committed at once, or staged with
   *  `confirm`; the calendar stays open); without one, the next range takes it. A start time set
   *  after the end on the same day swaps the two, as a reversed range always is. */
  private handleTimeChange(which: 'start' | 'end', e: Event): void {
    const time = normalizeTime((e.target as HTMLInputElement).value || this.wholeDay[which], this.seconds);
    const times = { ...this.workingTimes(), [which]: time };
    this.pendingTimes = times;
    const range = parseInterval(this.working, this);
    if (!range) return;
    const next = this.build(dayPart(range.start), dayPart(range.end), times);
    if (this.confirm) {
      this.staged = next;
      return;
    }
    if (this.textEntry.settle(next)) this.emitChange();
  }

  private renderPresets(presets: ResolvedPreset[]) {
    return html`
      <div class="presets" part="presets" role="group" aria-label=${Locale.getValue('quickRanges')}>
        ${presets.map(p => html`
          <button type="button" class="preset" part="preset"
            aria-pressed=${sameDateTime(this.build(p.start, p.end, this.wholeDay), this.working)}
            ?disabled=${this.unavailable(p)}
            @click=${() => this.commitRange(p.start, p.end, this.wholeDay)}
          >${p.label}</button>
        `)}
      </div>
    `;
  }

  /** A preset that reaches outside `min`/`max`, or starts or ends on a disabled day, is not
   *  offered — its label would promise a range the calendar itself refuses. */
  private unavailable(p: { start: string; end: string }): boolean {
    if (!p.start && !p.end) return true;
    return (!this.openEnded && (!p.start || !p.end)) || (!!this.min && (p.start || p.end) < this.min)
      || (!!this.max && (p.end || p.start) > this.max) || this.endpointDisabled(p);
  }

  /** Whether `isDateDisabled` refuses either end of the range (the days between may be disabled). */
  private endpointDisabled(p: { start: string; end: string }): boolean {
    return [p.start, p.end].some((half) => !!half && !!this.isDateDisabled?.(dayPart(half)));
  }

  private handleRangeSelect = (e: CustomEvent<CalendarRangeSelectDetail>) => {
    this.commitRange(e.detail.start, e.detail.end, this.workingTimes());
  };

  /** A user-chosen range of days (calendar or preset) at `times` (`mode="datetime"`): set it,
   *  announce it, close the calendar — or, with `confirm`, stage it for Apply. A calendar pick keeps
   *  the times already set; a preset covers its days whole. */
  private commitRange(start: string, end: string, times: { start: string; end: string }): void {
    const next = this.build(start, end, times);
    if (this.confirm) {
      this.staged = next;
      return;
    }
    this.commitValue(next);
  }

  /** Commits `next` as the value (firing `change` when it differs), closes the calendar and
   *  returns focus to the text box. */
  private commitValue(next: string | undefined): void {
    if (this.textEntry.settle(next)) this.emitChange();
    this.popoverEl?.hide();
    this.textInputEl?.focus();
  }

  private get textInputEl(): HTMLInputElement | null {
    return this.shadowRoot?.querySelector<HTMLInputElement>('.text-input') ?? null;
  }

  /** Escape that reaches the picker closes the calendar — the calendar keeps the first Escape
   *  for itself while a range is half picked. */
  private handleCalendarKeydown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    this.popoverEl?.hide();
    this.textInputEl?.focus();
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
    this.textInputEl?.focus();
  };

  private handleFooterResetClick = () => {
    if (this.confirm) {
      this.staged = undefined;
      return;
    }
    this.resetValue();
    this.popoverEl?.hide();
    this.textInputEl?.focus();
  };

  /** `confirm` 모드의 «적용» — 달력에서 고른 범위를 값으로 확정한다(비운 채면 값을 비운다). */
  private handleApplyClick = () => {
    this.commitValue(this.staged);
  };

  /** `confirm` 모드의 «취소» — 고른 것은 다음에 열 때 값에서 다시 시작하므로 닫기만 하면 버려진다. */
  private handleCancelClick = () => {
    this.popoverEl?.hide();
    this.textInputEl?.focus();
  };

  private resetValue(): void {
    if (this.textEntry.settle(undefined)) this.emitChange();
  }

  /** The clear icon is a display element — relay Enter/Space to its click handler
   *  (same pattern as `u-date-picker`, `u-input`, `u-select`). */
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
    const parsed = parseInterval(this.value, this);
    // An open range is held to the limits by the end it has.
    const range = parsed && { start: dayPart(parsed.start || parsed.end), end: dayPart(parsed.end || parsed.start) };

    if (this.textEntry.unreadable) {
      flags = { badInput: true };
      message = Locale.getValue('badInput');
    } else if (this.required && !this.value) {
      flags = { valueMissing: true };
      message = Locale.getValue('valueMissing');
    } else if (this.value && !range) {
      flags = { badInput: true };
      message = Locale.getValue('badInput');
    } else if (range && this.min && parseISODate(range.start) < parseISODate(this.min)) {
      flags = { rangeUnderflow: true };
      message = Locale.getValue('rangeUnderflow', { min: this.min });
    } else if (range && this.max && parseISODate(range.end) > parseISODate(this.max)) {
      flags = { rangeOverflow: true };
      message = Locale.getValue('rangeOverflow', { max: this.max });
    } else if (range && this.endpointDisabled(range)) {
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

  public override focus(options?: FocusOptions): void {
    this.renderForFocus();
    if (this.effectivelyDisabled) return;
    this.textInputEl?.focus(options);
  }

  public blur(): void {
    this.textInputEl?.blur();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-date-range-picker': UDateRangePicker;
  }
}
