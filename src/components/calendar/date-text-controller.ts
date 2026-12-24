import type { ReactiveController, ReactiveControllerHost } from "lit";
import type { UCalendar } from "./UCalendar.js";
import type { UPopover } from "../popover/UPopover.js";
import { sameDateTime } from "./datetime.js";

/** What a picker with a typed-date text box gives the controller. */
export interface DateTextControllerOptions {
  /** The value to commit for the typed text — `undefined` for empty text, `null` when it is not readable. */
  toValue(text: string): string | undefined | null;
  /** The ISO day the typed text points at, so an open calendar can follow the typing; `null` when none. */
  dayOf(text: string): string | null;
  /** The value as the text box shows it when nothing is being typed. */
  shown(): string;
  /** Called after a commit that changed the value — the picker validates and fires `change`. */
  onChange(): void;
  /** Called after each keystroke has moved the value — the picker recomputes its validity, so a
   *  form check or submission in the middle of typing judges the typed text. */
  onTyped(): void;
  /** Called when a new typing begins (the first keystroke after a commit or a pick), before the value moves. */
  typingStarted(): void;
  /** Called when unreadable text is committed without a value change — the picker re-validates. */
  onBadText(): void;
  popover(): UPopover | undefined;
  calendar(): UCalendar | undefined;
  container(): HTMLElement | undefined;
  input(): HTMLInputElement | null;
  /** Whether the picker takes input now (not disabled, not read-only). */
  interactive(): boolean;
}

type Host = ReactiveControllerHost & HTMLElement & { value?: string };

/**
 * The typed-date text box shared by `u-date-picker` and `u-date-range-picker`: what is being typed
 * (`draft`), whether the last commit was unreadable (`badText`), committing on Enter and blur,
 * opening the calendar on a click (caret stays in the box) or ArrowDown (focus moves into the grid),
 * and following the typing in an open calendar.
 *
 * The value follows the typing (the native text and date inputs' contract): each keystroke that
 * leaves readable text moves `value`, and text that is not (yet) a date empties it and reports
 * `badInput`. `change` waits for the commit — Enter, leaving the field, a calendar pick — and
 * compares with the value the typing started from. So whatever reads the value without moving focus
 * (a button that takes no focus, `new FormData(form)`, a form submission) sees what is in the box.
 */
export class DateTextController implements ReactiveController {
  /** What the person is typing, until it is committed; `null` shows the value. */
  draft: string | null = null;
  /** The committed text was not readable — the field shows it as invalid (`aria-invalid`). */
  badText = false;
  /** The text in the box is not a date — validity reports `badInput` (while typing, too). */
  unreadable = false;
  /** The value when the typing began: `change` fires when a commit leaves a different one. */
  private committed: string | undefined;
  private focusGridOnOpen = false;

  constructor(private readonly host: Host, private readonly options: DateTextControllerOptions) {
    host.addController(this);
  }

  hostConnected(): void {}

  /** 상자의 글자 하한에 더할 단추 수 — 그려진 것만 센다. 앱이 `::part(calendar-button)` 을 감추면 그 폭도 돌려준다. */
  hostUpdated(): void {
    const box = this.options.container();
    if (!box) return;
    const count = () => {
      const shown = [...box.querySelectorAll<HTMLElement>('.suffix-item')].filter(el => !el.hidden && getComputedStyle(el).display !== 'none');
      box.style.setProperty('--_icons', String(shown.length));
    };
    count();
    // 첫 렌더에서는 u-field 가 아직 상자를 꽂지 않아 계산값이 비어 있다 — 꽂힌 뒤 다시 센다.
    if (!box.assignedSlot) void (box.parentElement as HTMLElement & { updateComplete?: Promise<unknown> }).updateComplete?.then(count);
  }

  /** The text box's current text. */
  get text(): string {
    return this.draft ?? this.options.shown();
  }

  /** Forget what was typed — after a calendar pick, a clear or a reset. */
  clear(): void {
    this.draft = null;
    this.badText = false;
    this.unreadable = false;
    this.host.requestUpdate();
  }

  /** Sets `next` as the value by another way than the text (a calendar pick, Apply, the clear
   *  button), dropping what was typed. Returns whether it differs from the value the typing started
   *  from — the caller fires `change` then, even when the typing already moved the value there. */
  settle(next: string | undefined): boolean {
    const before = this.draft !== null ? this.committed : this.host.value;
    this.clear();
    if (!sameDateTime(next, this.host.value)) this.host.value = next;
    return !sameDateTime(next, before);
  }

  /** Called when the calendar has opened: show the typed (or current) month and, if the opening
   *  came from the keyboard, move focus into the grid. */
  calendarOpened(fallbackDay: string | Date): void {
    const calendar = this.options.calendar();
    const typed = this.draft !== null ? this.options.dayOf(this.draft) : null;
    calendar?.showDate(typed ?? fallbackDay);
    const moveFocus = this.focusGridOnOpen;
    this.focusGridOnOpen = false;
    if (moveFocus) this.options.popover()?.updateComplete.then(() => calendar?.focusDay());
  }

  open(focusGrid: boolean): void {
    if (!this.options.interactive()) return;
    if (this.options.popover()?.open) {
      if (focusGrid) void this.options.calendar()?.focusDay();
      return;
    }
    this.focusGridOnOpen = focusGrid;
    const container = this.options.container();
    if (container) void this.options.popover()?.show(container);
  }

  handleInput = (e: Event): void => {
    if (this.draft === null) {
      this.committed = this.host.value;
      this.options.typingStarted();
    }
    this.draft = (e.target as HTMLInputElement).value;
    const next = this.options.toValue(this.draft);
    this.unreadable = next === null;
    const value = next ?? undefined;
    if (!sameDateTime(value, this.host.value)) this.host.value = value;
    this.host.requestUpdate();
    this.options.onTyped();
    const day = this.options.dayOf(this.draft);
    if (day && this.options.popover()?.open) this.options.calendar()?.showDate(day);
  };

  /** ArrowDown / Alt+ArrowDown opens the calendar and moves into it (the combobox convention);
   *  Enter commits what was typed. Escape belongs to the popover layer — it closes the calendar. */
  handleKeydown = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.commit();
      this.open(true);
    } else if (e.key === 'Enter' && !e.isComposing) {
      this.commit();
    }
  };

  /** A click on the field (not on its clear or calendar button) opens the calendar and keeps the
   *  caret in the text box — the person can pick a day or keep typing. */
  handleContainerClick = (e: MouseEvent): void => {
    if ((e.target as HTMLElement).closest?.('u-icon')) return;
    const input = this.options.input();
    const root = this.host.shadowRoot;
    if (input && root && root.activeElement !== input) input.focus();
    this.open(false);
  };

  /** A press on a part of the calendar that takes no focus — the month title, the weekday row, the
   *  gaps — keeps focus where it is, inside the control. Without this the browser moves focus to the
   *  page: the control loses its place for the keyboard, and a host that ends an edit on `blur`
   *  (a table cell editor) ends it in the middle of choosing. Presses on controls are untouched. */
  holdFocus = (e: MouseEvent, boundary: EventTarget | null = e.currentTarget): void => {
    for (const node of e.composedPath()) {
      if (node === boundary) break;
      if (node instanceof HTMLElement && (node.tabIndex >= 0 || node.matches('button, input, select, textarea'))) return;
    }
    e.preventDefault();
  };

  handleCalendarButtonClick = (e: MouseEvent): void => {
    e.stopPropagation();
    if (this.options.popover()?.open) {
      void this.options.popover()?.hide();
      this.options.input()?.focus();
    } else {
      this.open(true);
    }
  };

  /** Turns the typed text into the value. Empty text clears it; unreadable text also clears it and
   *  reports `badInput` while the text stays to be fixed (the native date input does the same). */
  commit = (): void => {
    if (this.draft === null) return;
    const text = this.draft;
    const next = this.options.toValue(text);
    this.badText = next === null;
    this.unreadable = this.badText;
    const value = next ?? undefined;
    if (!sameDateTime(value, this.host.value)) this.host.value = value;
    const changed = !sameDateTime(value, this.committed);
    // Unreadable text stays to be fixed; what it committed (no value) is the new starting point.
    this.committed = value;
    this.draft = this.badText ? text : null;
    this.host.requestUpdate();
    if (changed) this.options.onChange();
    else if (this.badText) this.options.onBadText();
  };
}
