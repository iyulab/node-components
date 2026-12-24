import { describe, it, expect, beforeEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/calendar/UCalendar.js';
import type { UCalendar } from '../../src/components/calendar/UCalendar.js';
import { Locale } from '../../src/utilities/Locale.js';

/** `u-calendar` — the face of a cell under the pointer, the arrows at the ends of `min`/`max`, and the colour of a day. */

const cell = (el: UCalendar, iso: string) => el.shadowRoot!.querySelector<HTMLButtonElement>(`button[data-iso="${iso}"]`)!;
const arrows = (el: UCalendar) => [...el.shadowRoot!.querySelectorAll('u-icon-button')];
const title = (el: UCalendar) => el.shadowRoot!.querySelector('[part="calendar-title"]')!.textContent;

async function mount(props: Partial<UCalendar>): Promise<UCalendar> {
  const el = Object.assign(document.createElement('u-calendar'), props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

/** WCAG contrast of a cell's own text on its own face, read from painted canvas pixels so any colour syntax works. */
function contrast(el: HTMLElement): number {
  const { color, backgroundColor } = getComputedStyle(el);
  const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
  const lum = (...paint: string[]) => {
    for (const c of ['#fff', ...paint]) { ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); }
    const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map(v => v / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [lum(backgroundColor, color), lum(backgroundColor)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

beforeEach(() => {
  Locale.set('en');
  document.body.innerHTML = '';
});

describe('a cell under the pointer', () => {
  it.each([
    ['a day of several', { selection: 'multiple', value: ['2026-03-20'] }, '2026-03-11'],
    ['a single day', { value: '2026-03-20' }, '2026-03-11'],
    ['a month', { view: 'month', value: '2026-03' }, '2026-05-01'],
    ['the first day of a range being picked', { selection: 'range', start: '2026-03-02', end: '2026-03-04' }, '2026-03-11'],
    ['an end of a chosen range', { selection: 'range', start: '2026-03-11', end: '2026-03-14' }, '2026-03-11'],
  ] as [string, Partial<UCalendar>, string][])('stays readable once pressed: %s', async (_, props, iso) => {
    const el = await mount(props);
    await userEvent.click(cell(el, iso));
    await el.updateComplete;
    expect(cell(el, iso).matches(':hover')).toBe(true);
    expect(contrast(cell(el, iso))).toBeGreaterThan(4.5);
  });

  it('a chosen day still answers the pointer', async () => {
    const el = await mount({ selection: 'multiple', value: ['2026-03-11', '2026-03-12'] });
    await userEvent.hover(cell(el, '2026-03-11'));
    const face = (iso: string) => getComputedStyle(cell(el, iso)).backgroundColor;
    expect(face('2026-03-11')).not.toBe(face('2026-03-12'));
  });
});

describe('the arrows at the ends of min/max', () => {
  it('are not there when every day that can be chosen is on screen, and the title keeps its place', async () => {
    const el = await mount({ min: '2026-12-01', max: '2026-12-31' });
    expect(title(el)).toBe('December 2026');
    expect(arrows(el)).toHaveLength(0);
    const [head, text] = ['calendar-header', 'calendar-title'].map(p => el.shadowRoot!.querySelector(`[part="${p}"]`)!.getBoundingClientRect());
    expect(Math.abs(head.left + head.width / 2 - (text.left + text.width / 2))).toBeLessThan(1);
  });

  it('go off on the side with nothing to choose, and the keyboard keeps its place in the grid', async () => {
    const el = await mount({ min: '2026-11-10', max: '2026-12-31', value: '2026-11-20' });
    expect(arrows(el).map(a => a.disabled)).toEqual([true, false]);
    arrows(el)[1].focus();
    await userEvent.keyboard('{Enter}');
    await el.updateComplete;
    await el.updateComplete;
    expect(title(el)).toBe('December 2026');
    expect(arrows(el).map(a => a.disabled)).toEqual([false, true]);
    await expect.poll(() => (el.shadowRoot!.activeElement as HTMLElement)?.dataset.iso).toBe('2026-12-20');
  });

  it('lead back from a month outside the limits', async () => {
    const el = await mount({ min: '2026-12-01', max: '2026-12-31', value: '2026-10-05' });
    expect(arrows(el).map(a => a.disabled)).toEqual([true, false]);
  });

  it('do the same for years, and stay with no limits', async () => {
    const year = await mount({ view: 'month', min: '2026-02-01', max: '2026-11-30' });
    expect(arrows(year)).toHaveLength(0);
    const open = await mount({});
    expect(arrows(open).map(a => a.disabled)).toEqual([false, false]);
  });
});

describe('dateTone', () => {
  it('colours the number, readable on the page, and gives way to the chosen face', async () => {
    const el = await mount({ value: '2026-03-15', dateTone: iso => (new Date(iso).getUTCDay() === 0 ? 'danger' : undefined) });
    const color = (iso: string) => getComputedStyle(cell(el, iso)).color;
    expect(color('2026-03-08')).not.toBe(color('2026-03-09'));
    expect(contrast(cell(el, '2026-03-08'))).toBeGreaterThan(4.5);
    expect(contrast(cell(el, '2026-03-15'))).toBeGreaterThan(4.5);
  });
});
