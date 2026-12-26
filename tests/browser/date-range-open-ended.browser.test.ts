import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/date-range-picker/UDateRangePicker.js';
import type { UDateRangePicker } from '../../src/components/date-range-picker/UDateRangePicker.js';
import { Locale } from '../../src/utilities/Locale.js';

const root = (el: UDateRangePicker) => el.shadowRoot!;
const box = (el: UDateRangePicker) => root(el).querySelector<HTMLInputElement>('.text-input')!;
const cal = (el: UDateRangePicker) => root(el).querySelector('u-calendar')!.shadowRoot!;
const day = (el: UDateRangePicker, iso: string) => cal(el).querySelector<HTMLButtonElement>(`button.day[data-iso="${iso}"]`)!;
const ends = (el: UDateRangePicker) => [...cal(el).querySelectorAll<HTMLElement & { disabled: boolean }>('.open-ends u-button')];

async function settle(el: UDateRangePicker) {
  for (let i = 0; i < 2; i++) {
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
  }
  await root(el).querySelector('u-calendar')?.updateComplete;
}
async function mount(attributes: string): Promise<UDateRangePicker> {
  document.body.innerHTML = `<form><u-date-range-picker name="due" ${attributes}></u-date-range-picker></form>`;
  const el = document.querySelector('u-date-range-picker')!;
  await settle(el);
  return el;
}
async function open(el: UDateRangePicker) {
  box(el).focus();
  await userEvent.keyboard('{ArrowDown}');
  await settle(el);
  await expect.poll(() => cal(el).activeElement).toBeTruthy();
}
const sent = () => new FormData(document.querySelector('form')!).get('due');

describe('u-date-range-picker open-ended', () => {
  beforeEach(() => { Locale.set('en'); });
  afterEach(() => { document.body.innerHTML = ''; });

  it('holds a period with one end, shows it and sends it', async () => {
    const el = await mount('open-ended value="2026-12-01/.."');
    expect([el.start, el.end, box(el).value, sent()]).toEqual(['2026-12-01', undefined, '2026-12-01 –', '2026-12-01/..']);
    expect(el.validate()).toBe(true);
    el.value = '../2026-12-31';
    await settle(el);
    expect([el.start, el.end, box(el).value]).toEqual([undefined, '2026-12-31', '– 2026-12-31']);
    el.value = '../..';
    await settle(el);
    expect(el.validate()).toBe(false);
  });

  it('is off unless asked for', async () => {
    const el = await mount('value="2026-12-01/.."');
    expect([el.start, el.validate()]).toEqual([undefined, false]);
    el.value = undefined;
    await settle(el);
    await userEvent.click(box(el));
    await userEvent.keyboard('2026-12-01 ~{Enter}');
    expect(el.value).toBeUndefined();
    await open(el);
    expect(ends(el).length).toBe(0);
  });

  it.each([
    ['2026-12-01 ~', '2026-12-01/..'], ['~ 2026-12-31', '../2026-12-31'], ['2026-12-01/..', '2026-12-01/..'],
    ['2026-12-01 ~ 12-31', '2026-12-01/2026-12-31'], ['2026-12-01', '2026-12-01/2026-12-01'],
  ])('reads the typed text %s', async (typed, value) => {
    const el = await mount('open-ended');
    const changed = vi.fn();
    el.addEventListener('change', changed);
    box(el).focus();
    await userEvent.keyboard(`${typed}{Enter}`);
    await settle(el);
    expect(el.value).toBe(value);
    expect(changed).toHaveBeenCalledOnce();
  });

  it('a day picked in the calendar becomes the only end with the button under it', async () => {
    const el = await mount('open-ended value="2026-12-01/2026-12-31"');
    const changed = vi.fn();
    el.addEventListener('change', changed);
    await open(el);
    expect(ends(el).map((b) => b.disabled)).toEqual([true, true]);
    day(el, '2026-12-10').click();
    await settle(el);
    expect(ends(el).map((b) => b.disabled)).toEqual([false, false]);
    await userEvent.click(ends(el)[0]);
    await settle(el);
    expect(el.value).toBe('2026-12-10/..');
    expect(changed).toHaveBeenCalledOnce();
    expect(root(el).querySelector('u-popover')!.hasAttribute('open')).toBe(false);
    expect(root(el).activeElement).toBe(box(el));
    await open(el);
    const inside = (iso: string) => day(el, iso).hasAttribute('data-in-range');
    expect([inside('2026-12-09'), inside('2026-12-10'), inside('2027-01-31')]).toEqual([false, true, true]);
    day(el, '2026-12-20').click();
    await settle(el);
    await userEvent.click(ends(el)[1]);
    await settle(el);
    expect(el.value).toBe('../2026-12-20');
  });

  it('with confirm the calendar stays open and focus goes back to the days', async () => {
    const el = await mount('open-ended confirm value="2026-12-01/2026-12-31"');
    await open(el);
    day(el, '2026-12-10').click();
    await settle(el);
    ends(el)[0].focus();
    await userEvent.keyboard('{Enter}');
    await settle(el);
    expect(el.value).toBe('2026-12-01/2026-12-31');
    await expect.poll(() => (cal(el).activeElement as HTMLElement | null)?.dataset.iso).toBe('2026-12-10');
    [...root(el).querySelectorAll<HTMLElement>('.confirm-actions u-button')][1].click();
    await settle(el);
    expect(el.value).toBe('2026-12-10/..');
  });

  it('min and max hold the end that is there', async () => {
    const el = await mount('open-ended min="2026-12-05" max="2026-12-20"');
    const flags = async (value: string) => {
      el.value = value;
      await settle(el);
      el.validate();
      return [el.validity?.rangeUnderflow, el.validity?.rangeOverflow];
    };
    expect(await flags('2026-12-10/..')).toEqual([false, false]);
    expect(await flags('../2026-12-10')).toEqual([false, false]);
    expect(await flags('2026-12-01/..')).toEqual([true, false]);
    expect(await flags('../2026-12-01')).toEqual([true, false]);
    expect(await flags('2026-12-25/..')).toEqual([false, true]);
  });

  it('a preset can leave an end open, and is disabled in a picker that cannot hold it', async () => {
    const presets = [{ label: 'Since the release', range: (): [string, null] => ['2026-12-23', null] }, { label: 'Until', range: (): [null, string] => [null, '2026-12-23'] }];
    const el = await mount('open-ended');
    el.presets = presets;
    await open(el);
    const buttons = () => [...root(el).querySelectorAll<HTMLButtonElement>('.preset')];
    expect(buttons().map((b) => b.disabled)).toEqual([false, false]);
    buttons()[0].click();
    await settle(el);
    expect(el.value).toBe('2026-12-23/..');
    await open(el);
    expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    buttons()[1].click();
    await settle(el);
    expect(el.value).toBe('../2026-12-23');
    const closed = await mount('');
    closed.presets = presets;
    await open(closed);
    expect([...root(closed).querySelectorAll<HTMLButtonElement>('.preset')].map((b) => b.disabled)).toEqual([true, true]);
  });

  it('with a time, only the end that is there has one', async () => {
    const el = await mount('open-ended mode="datetime"');
    box(el).focus();
    await userEvent.keyboard('2026-12-01 09:30 ~{Enter}');
    await settle(el);
    expect(el.value).toMatch(/^2026-12-01T09:30:00[+-]\d\d:\d\d\/\.\.$/);
    expect(box(el).value).toBe('2026-12-01 09:30 –');
    await open(el);
    expect([...root(el).querySelectorAll<HTMLInputElement>('.time-input')].map((i) => [i.value, i.disabled])).toEqual([['09:30', false], ['23:59', true]]);
  });
});
