import { describe, it, expect, beforeEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import { html, render } from 'lit';
import '../../src/components/calendar/UCalendar.js';
import type { UCalendar, CalendarDaysSelectDetail } from '../../src/components/calendar/UCalendar.js';
import { Locale } from '../../src/utilities/Locale.js';
import { toISODate } from '../../src/components/calendar/dates.js';
import { axProp, axTree } from './ax.js';
import { expectPaintMode, forcedColors } from './forced-colors.js';

/** `<u-calendar>` used on its own in a page: separate days, marks, its own value and its opening month. */

let host: HTMLElement;
const day = (el: UCalendar, iso: string) =>
  el.shadowRoot!.querySelector(`button.day[data-iso="${iso}"]`) as HTMLButtonElement;
const chosen = (el: UCalendar) =>
  [...el.shadowRoot!.querySelectorAll<HTMLElement>('button[aria-selected="true"]')].map(b => b.dataset.iso);
const title = (el: UCalendar) => el.shadowRoot!.querySelector('[part="calendar-title"]')!.textContent;

/** The day cells as the accessibility tree gives them. */
const days = async () => (await axTree()).filter(n => !n.ignored && n.role?.value === 'gridcell' && n.name?.value);

async function mount(markup: ReturnType<typeof html>): Promise<UCalendar> {
  render(markup, host);
  const el = host.querySelector('u-calendar')!;
  await el.updateComplete;
  return el;
}

beforeEach(() => {
  Locale.set('en');
  document.body.innerHTML = '';
  host = document.createElement('div');
  host.style.width = '320px';
  document.body.append(host);
});

describe('u-calendar — several separate days', () => {
  it('each press adds or takes away one day; the value stays a sorted list and days-select reports it', async () => {
    const got: CalendarDaysSelectDetail[] = [];
    const el = await mount(html`<u-calendar selection="multiple" .value=${['2026-03-20']}
      @days-select=${(e: CustomEvent<CalendarDaysSelectDetail>) => got.push(e.detail)}></u-calendar>`);
    await userEvent.click(day(el, '2026-03-05'));
    await userEvent.click(day(el, '2026-03-12'));
    await userEvent.click(day(el, '2026-03-20'));
    await el.updateComplete;
    expect(el.value).toEqual(['2026-03-05', '2026-03-12']);
    expect(chosen(el)).toEqual(['2026-03-05', '2026-03-12']);
    expect(got).toEqual([
      { dates: ['2026-03-05', '2026-03-20'], date: '2026-03-05', selected: true },
      { dates: ['2026-03-05', '2026-03-12', '2026-03-20'], date: '2026-03-12', selected: true },
      { dates: ['2026-03-05', '2026-03-12'], date: '2026-03-20', selected: false },
    ]);
  });

  it('works from the keyboard, keeps days of other months, and moves the month with the focus', async () => {
    const el = await mount(html`<u-calendar selection="multiple" .value=${['2026-03-31']}></u-calendar>`);
    day(el, '2026-03-31').focus();
    await userEvent.keyboard('{ArrowRight}');
    await el.updateComplete;
    expect(title(el)).toBe('April 2026');
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await el.updateComplete;
    expect(el.value).toEqual(['2026-03-31', '2026-04-01', '2026-04-08']);
    expect((el.shadowRoot!.activeElement as HTMLElement).dataset.iso).toBe('2026-04-08');
  });

  it('does not take a day outside min/max or one the app disabled', async () => {
    const el = await mount(html`<u-calendar selection="multiple" min="2026-03-05" max="2026-03-25"
      .isDateDisabled=${(d: string) => d === '2026-03-10'}></u-calendar>`);
    el.showDate('2026-03-06');
    await el.updateComplete;
    for (const iso of ['2026-03-04', '2026-03-10', '2026-03-26', '2026-03-11']) day(el, iso).click();
    expect(el.value).toEqual(['2026-03-11']);
  });

  it('changing the list an event handed out does not change the calendar, and the array it was given is left alone', async () => {
    const given = ['2026-03-20'];
    const el = await mount(html`<u-calendar selection="multiple" .value=${given}
      @days-select=${(e: CustomEvent<CalendarDaysSelectDetail>) => e.detail.dates.push('2026-01-01')}></u-calendar>`);
    day(el, '2026-03-05').click();
    expect(el.value).toEqual(['2026-03-05', '2026-03-20']);
    expect(given).toEqual(['2026-03-20']);
  });

  it('takes the list as a JSON attribute', async () => {
    const el = await mount(html`<u-calendar selection="multiple" value='["2026-03-20","2026-03-02"]'></u-calendar>`);
    expect(chosen(el)).toEqual(['2026-03-02', '2026-03-20']);
  });

  it('is a multi-select grid whose chosen days are selected in the accessibility tree', async () => {
    const el = await mount(html`<u-calendar selection="multiple" .value=${['2026-03-05', '2026-03-20']}></u-calendar>`);
    expect(el.shadowRoot!.querySelector('[role=grid]')!.getAttribute('aria-multiselectable')).toBe('true');
    const cells = (await days()).filter(n => axProp(n, 'selected') === true);
    expect(cells.map(n => n.name?.value)).toEqual(['5', '20']);
  });
});

describe('u-calendar — marks', () => {
  it('draws a dot, says what it means in the name, and leaves the other days alone', async () => {
    const el = await mount(html`<u-calendar selection="multiple" .value=${['2026-03-05']}
      .marks=${{ '2026-03-05': { label: 'Already entered' }, '2026-03-06': { label: 'Already entered' } }}></u-calendar>`);
    const names = (await days()).map(n => n.name?.value);
    expect(names).toContain('5, Already entered');
    expect(names).toContain('6, Already entered');
    expect(names).toContain('7');
    const dot = (iso: string) => getComputedStyle(day(el, iso), '::after');
    expect(dot('2026-03-06').borderTopWidth).toBe('3px');
    expect(dot('2026-03-07').content).toBe('none');
    // On the chosen face the dot takes the face's text colour.
    expect(dot('2026-03-05').borderTopColor).toBe(getComputedStyle(day(el, '2026-03-05')).color);
    expect(dot('2026-03-05').borderTopColor).not.toBe(dot('2026-03-06').borderTopColor);
  });
});

describe('u-calendar — its own value and opening month', () => {
  it('a single day and a range become the calendar\'s own value', async () => {
    const one = await mount(html`<u-calendar value="2026-03-20"></u-calendar>`);
    day(one, '2026-03-04').click();
    await one.updateComplete;
    expect(one.value).toBe('2026-03-04');
    expect(chosen(one)).toEqual(['2026-03-04']);

    host.replaceChildren();
    const el = document.createElement('u-calendar');
    Object.assign(el, { selection: 'range', start: '2026-03-01', end: '2026-03-02' });
    host.append(el);
    await el.updateComplete;
    day(el, '2026-03-10').click();
    day(el, '2026-03-08').click();
    expect([el.start, el.end]).toEqual(['2026-03-08', '2026-03-10']);
  });

  it('a month view keeps the month as YYYY-MM', async () => {
    const el = await mount(html`<u-calendar view="month" value="2026-03"></u-calendar>`);
    expect(chosen(el)).toEqual(['2026-03-01']);
    el.shadowRoot!.querySelector<HTMLElement>('[data-iso="2026-05-01"]')!.click();
    await el.updateComplete;
    expect(el.value).toBe('2026-05');
    expect(chosen(el)).toEqual(['2026-05-01']);
  });

  it('opens on the first chosen day, and follows a value that arrives later', async () => {
    const el = await mount(html`<u-calendar selection="multiple"></u-calendar>`);
    expect(day(el, toISODate(new Date()))).toBeTruthy();
    el.value = ['2025-08-20', '2025-07-04'];
    await el.updateComplete;
    expect(title(el)).toBe('July 2025');
  });

  it('without a value, a today outside min/max opens on the nearer end', async () => {
    const el = await mount(html`<u-calendar max="2020-02-10"></u-calendar>`);
    expect(title(el)).toBe('February 2020');
    expect(day(el, '2020-02-10').tabIndex).toBe(0);
  });

  it('once the person has turned the page a new value does not turn it back', async () => {
    const el = await mount(html`<u-calendar selection="multiple" .value=${['2026-03-20']}></u-calendar>`);
    await userEvent.click(el.shadowRoot!.querySelector('u-icon-button[name="chevron-right"]')!);
    await el.updateComplete;
    el.value = ['2026-03-21'];
    await el.updateComplete;
    expect(title(el)).toBe('April 2026');
  });

  it('in a wide place the days keep their size', async () => {
    host.style.width = '1000px';
    const el = await mount(html`<u-calendar value="2026-03-20"></u-calendar>`);
    expect(day(el, '2026-03-20').getBoundingClientRect().width).toBeLessThan(60);
  });

  it('in forced colours the chosen days are still told apart', async () => {
    await forcedColors(true);
    try {
      expectPaintMode(true);
      const el = await mount(html`<u-calendar value="2026-03-20"></u-calendar>`);
      const face = (iso: string) => getComputedStyle(day(el, iso)).backgroundColor;
      expect(face('2026-03-20')).not.toBe(face('2026-03-21'));
    } finally {
      await forcedColors(false);
    }
  });
});
