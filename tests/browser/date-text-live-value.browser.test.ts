import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/date-picker/UDatePicker.js';
import '../../src/components/date-range-picker/UDateRangePicker.js';
import type { UDatePicker } from '../../src/components/date-picker/UDatePicker.js';
import type { UDateRangePicker } from '../../src/components/date-range-picker/UDateRangePicker.js';
import { Locale } from '../../src/utilities/Locale.js';
import { toDateTimeOffset } from '../../src/components/calendar/datetime.js';

/**
 * The typed-date text box keeps `value` (and the form's value and validity) in step with the typing,
 * as the native text and date inputs do; `change` waits for the commit. Measured with real key input
 * and with presses that do not move focus — a programmatic `click()`, `new FormData(form)`,
 * `form.requestSubmit()` — because those are the paths where a value that only moved on blur was
 * stale (Safari does not move focus to a pressed `<button>` either).
 */

type Picker = UDatePicker | UDateRangePicker;

async function settle(el: Picker) {
  await el.updateComplete;
  await new Promise(r => setTimeout(r, 30));
  await el.updateComplete;
}

async function mount(html: string): Promise<{ form: HTMLFormElement; el: Picker; button: HTMLButtonElement }> {
  document.body.innerHTML = `<form>${html}<button type="button">Search</button></form>`;
  const form = document.querySelector('form')!;
  const el = form.querySelector<Picker>('u-date-picker, u-date-range-picker')!;
  await settle(el);
  return { form, el, button: form.querySelector('button')! };
}

const input = (el: Picker) => el.shadowRoot!.querySelector<HTMLInputElement>('.text-input')!;

describe('typed date text — the value follows the typing', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    Locale.set('en');
  });
  afterEach(() => Locale.set('en'));

  it('u-date-picker: a press that keeps focus in the field reads the typed date; change waits for the commit', async () => {
    const { el, button } = await mount('<u-date-picker name="d" label="Order date"></u-date-picker>');
    let changes = 0;
    el.addEventListener('change', () => changes++);
    let read: string | undefined = 'not read';
    button.addEventListener('click', () => { read = el.value; });

    await userEvent.click(input(el));
    await userEvent.keyboard('2026-10-02');
    button.click();

    expect(el.shadowRoot!.activeElement).toBe(input(el));
    expect(read).toBe('2026-10-02');
    expect(changes).toBe(0);

    await userEvent.keyboard('{Enter}');
    await settle(el);
    expect(el.value).toBe('2026-10-02');
    expect(changes).toBe(1);
  });

  it('u-date-range-picker: the typed period is the value before any commit', async () => {
    const { el, button } = await mount('<u-date-range-picker name="p" label="Period"></u-date-range-picker>');
    let changes = 0;
    el.addEventListener('change', () => changes++);
    let read: string | undefined = 'not read';
    button.addEventListener('click', () => { read = el.value; });

    await userEvent.click(input(el));
    await userEvent.keyboard('2026-01-01~2026-03-31');
    button.click();

    expect(read).toBe('2026-01-01/2026-03-31');
    expect(changes).toBe(0);

    await userEvent.keyboard('{Enter}');
    await settle(el);
    expect(changes).toBe(1);
  });

  it('an input listener on the element reads the value the keystroke made — the event for state that follows the field', async () => {
    const { el } = await mount('<u-date-picker name="d" label="Order date"></u-date-picker>');
    const seen: (string | undefined)[] = [];
    el.addEventListener('input', () => seen.push(el.value));

    await userEvent.click(input(el));
    await userEvent.keyboard('2026-10-02');

    expect(seen.at(-1)).toBe('2026-10-02');
  });

  it('new FormData(form) in the same task as the press carries the typed date', async () => {
    const { form, el, button } = await mount('<u-date-picker name="d" label="Order date"></u-date-picker>');
    let sent: FormDataEntryValue | null = 'not read';
    button.addEventListener('click', () => { sent = new FormData(form).get('d'); });

    await userEvent.click(input(el));
    await userEvent.keyboard('2026-10-02');
    button.click();

    expect(sent).toBe('2026-10-02');
  });

  it('a required field holding typed text passes the form check and submits it — no blur needed', async () => {
    const { form, el } = await mount('<u-date-picker name="d" label="Order date" required></u-date-picker>');
    let submitted: FormDataEntryValue | null = 'not submitted';
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      submitted = new FormData(form).get('d');
    });

    await userEvent.click(input(el));
    await userEvent.keyboard('2026-10-02');
    form.requestSubmit();

    expect(submitted).toBe('2026-10-02');
  });

  it('text that is not a date reports badInput while typing, without marking the field before the commit', async () => {
    const { form, el } = await mount('<u-date-picker name="d" label="Order date" value="2026-02-15"></u-date-picker>');

    await userEvent.tripleClick(input(el));
    await userEvent.keyboard('2026-02-30');
    await settle(el);

    expect(el.value).toBeUndefined();
    expect(el.validity!.badInput).toBe(true);
    expect(form.checkValidity()).toBe(false);
    expect(input(el).getAttribute('aria-invalid')).toBe('false');

    await userEvent.keyboard('{Enter}');
    await settle(el);
    expect(input(el).getAttribute('aria-invalid')).toBe('true');
  });

  it('u-date-picker mode="datetime": a day typed key by key keeps the time of the value the typing started from', async () => {
    const start = toDateTimeOffset('2026-02-15', '09:30:00');
    const { el } = await mount(`<u-date-picker name="d" label="Visit" mode="datetime" value="${start}"></u-date-picker>`);

    await userEvent.tripleClick(input(el));
    await userEvent.keyboard('20261003{Enter}');
    await settle(el);

    expect(el.value).toBe(toDateTimeOffset('2026-10-03', '09:30:00'));
  });

  it('u-date-range-picker mode="datetime": days typed key by key keep the times of the range the typing started from', async () => {
    const start = `${toDateTimeOffset('2026-10-01', '09:00:00')}/${toDateTimeOffset('2026-10-01', '18:00:00')}`;
    const { el } = await mount(`<u-date-range-picker name="p" label="Shift" mode="datetime" value="${start}"></u-date-range-picker>`);

    await userEvent.tripleClick(input(el));
    await userEvent.keyboard('2026-10-02~2026-10-03{Enter}');
    await settle(el);

    expect(el.value).toBe(`${toDateTimeOffset('2026-10-02', '09:00:00')}/${toDateTimeOffset('2026-10-03', '18:00:00')}`);
  });

  it('typing a day and then picking the same day in the calendar still announces the change once', async () => {
    const { el } = await mount('<u-date-picker name="d" label="Order date" value="2026-10-01"></u-date-picker>');
    let changes = 0;
    el.addEventListener('change', () => changes++);

    await userEvent.tripleClick(input(el));
    await userEvent.keyboard('2026-10-02');
    await settle(el);
    const day = el.shadowRoot!.querySelector('u-calendar')!.shadowRoot!
      .querySelector<HTMLElement>('button.day[data-iso="2026-10-02"]')!;
    await userEvent.click(day);
    await settle(el);

    expect(el.value).toBe('2026-10-02');
    expect(changes).toBe(1);
  });
});
