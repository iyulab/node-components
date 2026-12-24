import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/date-picker/UDatePicker.js';
import type { UDatePicker } from '../../src/components/date-picker/UDatePicker.js';
import { Locale } from '../../src/utilities/Locale.js';

/** `u-date-picker mode="month"` — 값은 `YYYY-MM`, 달력은 한 해의 열두 달. */
const cal = (el: HTMLElement) => el.shadowRoot!.querySelector('u-calendar')!.shadowRoot!;
const input = (el: UDatePicker) => el.shadowRoot!.querySelector('.text-input') as HTMLInputElement;
const months = (el: UDatePicker) => [...cal(el).querySelectorAll<HTMLButtonElement>('button.month-cell')];

async function settle(el: UDatePicker) {
  for (let i = 0; i < 3; i++) {
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 20));
  }
}

async function mount(attrs: string): Promise<UDatePicker> {
  document.body.innerHTML = `<button id="before">before</button><u-date-picker mode="month" ${attrs}></u-date-picker>`;
  const el = document.querySelector('u-date-picker') as UDatePicker;
  await settle(el);
  return el;
}

/** 실제 Tab 으로 칸에 들어가 ArrowDown 으로 달력에 들어간다. */
async function openByKeyboard(el: UDatePicker) {
  (document.getElementById('before') as HTMLButtonElement).focus();
  await userEvent.keyboard('{Tab}');
  await userEvent.keyboard('{ArrowDown}');
  await settle(el);
}

const focusedMonth = (el: UDatePicker) => (cal(el).activeElement as HTMLElement | null)?.dataset.iso;

describe('u-date-picker mode="month"', () => {
  beforeEach(() => Locale.set('en'));
  afterEach(() => { Locale.set('en'); document.body.replaceChildren(); });

  it('shows the year of the value as twelve months, the value\'s month selected and focused', async () => {
    const el = await mount('value="2026-12"');
    expect(input(el).value).toBe('2026-12');
    await openByKeyboard(el);
    expect(months(el).map((b) => b.textContent!.trim())).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
    expect(cal(el).querySelector('.calendar-title')!.textContent!.trim()).toBe('2026');
    expect(months(el).filter((b) => b.getAttribute('aria-selected') === 'true').map((b) => b.dataset.iso)).toEqual(['2026-12-01']);
    expect(focusedMonth(el)).toBe('2026-12-01');
  });

  it('arrows move by a month, up and down by a row, PageUp by a year; Enter picks and fires change once', async () => {
    const el = await mount('value="2026-05"');
    let changes = 0;
    el.addEventListener('change', () => changes++);
    await openByKeyboard(el);
    await userEvent.keyboard('{ArrowRight}');
    expect(focusedMonth(el)).toBe('2026-06-01');
    await userEvent.keyboard('{ArrowDown}');
    expect(focusedMonth(el)).toBe('2026-09-01');
    await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
    expect(focusedMonth(el)).toBe('2025-12-01');
    expect(cal(el).querySelector('.calendar-title')!.textContent!.trim()).toBe('2025');
    await userEvent.keyboard('{PageDown}{Home}');
    expect(focusedMonth(el)).toBe('2026-10-01');
    await userEvent.keyboard('{Enter}');
    await settle(el);
    expect(el.value).toBe('2026-10');
    expect(changes).toBe(1);
    expect(input(el).value).toBe('2026-10');
    expect(el.shadowRoot!.activeElement).toBe(input(el));
  });

  it('a click on a month picks it; the year arrows change the year shown', async () => {
    const el = await mount('');
    await openByKeyboard(el);
    const next = cal(el).querySelectorAll('u-icon-button')[1] as HTMLElement;
    await userEvent.click(next);
    await settle(el);
    const thisYear = new Date().getFullYear();
    expect(cal(el).querySelector('.calendar-title')!.textContent!.trim()).toBe(String(thisYear + 1));
    await userEvent.click(months(el)[2]);
    await settle(el);
    expect(el.value).toBe(`${thisYear + 1}-03`);
  });

  it('min and max are months: months outside are refused, the boundary months are open', async () => {
    const el = await mount('value="2026-06" min="2026-03" max="2026-10"');
    await openByKeyboard(el);
    const disabled = months(el).filter((b) => b.getAttribute('aria-disabled') === 'true').map((b) => b.dataset.iso!.slice(0, 7));
    expect(disabled).toEqual(['2026-01', '2026-02', '2026-11', '2026-12']);
    // Playwright 는 aria-disabled 칸을 누르지 않고 기다린다 — 사람의 누름과 같은 click 이벤트를 직접 낸다.
    months(el)[0].click();
    await settle(el);
    expect(el.value).toBe('2026-06');
  });

  it('typed text is read as a month and a value outside min reports rangeUnderflow', async () => {
    const el = await mount('min="2026-03"');
    input(el).focus();
    await userEvent.keyboard('2026-02');
    await settle(el);
    expect(el.value).toBe('2026-02');
    expect(el.validity!.rangeUnderflow).toBe(true);
    await userEvent.clear(input(el));
    await userEvent.keyboard('202604{Enter}');
    await settle(el);
    expect(el.value).toBe('2026-04');
    expect(el.validity!.valid).toBe(true);
    expect(input(el).value).toBe('2026-04');
  });

  it('format="locale" shows the locale\'s month and year and reads it back', async () => {
    Locale.set('ko');
    const el = await mount('format="locale" value="2026-12"');
    expect(input(el).value).toBe('2026년 12월');
    await userEvent.clear(input(el));
    await userEvent.keyboard('2027년 1월{Enter}');
    await settle(el);
    expect(el.value).toBe('2027-01');
    expect(input(el).value).toBe('2027년 1월');
  });

  it('names its calendar «Choose month» and offers «This month»', async () => {
    const el = await mount('');
    await openByKeyboard(el);
    expect(el.shadowRoot!.querySelector('u-popover')!.getAttribute('aria-label')).toBe('Choose month');
    const thisMonth = [...el.shadowRoot!.querySelectorAll('.calendar-footer u-button')].map((b) => b.textContent!.trim());
    expect(thisMonth).toEqual(['This month']);
  });

  it('the form value is YYYY-MM', async () => {
    document.body.innerHTML = '<form><u-date-picker mode="month" name="m" value="2026-07"></u-date-picker></form>';
    const el = document.querySelector('u-date-picker') as UDatePicker;
    await settle(el);
    expect(new FormData(document.querySelector('form')!).get('m')).toBe('2026-07');
  });
});

describe('the calendar picture — a part of the box', () => {
  it('hidden by the page, it gives its room back, and the box still opens the calendar', async () => {
    const el = await mount('value="2026-11" appearance="plain" format="locale" chars="14"');
    const width = () => el.getBoundingClientRect().width;
    const withPicture = width();
    document.body.insertAdjacentHTML('beforeend', '<style>u-date-picker::part(calendar-button) { display: none }</style>');
    el.requestUpdate();
    await settle(el);
    expect(withPicture - width()).toBeGreaterThanOrEqual(20);
    expect(input(el).scrollWidth).toBeLessThanOrEqual(input(el).clientWidth);
    await openByKeyboard(el);
    await settle(el);
    expect(months(el)).toHaveLength(12);
  });

  it('names the clear button too', async () => {
    const el = await mount('value="2026-11" clearable');
    expect([...el.shadowRoot!.querySelectorAll('.suffix-item')].map(b => b.getAttribute('part'))).toEqual(['clear-button', 'calendar-button']);
  });
});
