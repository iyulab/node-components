import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../src/components/relative-time/URelativeTime.js';
import type { URelativeTime } from '../../src/components/relative-time/URelativeTime.js';
import { Locale } from '../../src/utilities/Locale.js';

const MIN = 60_000;
const START = new Date(2026, 11, 4, 15, 30).getTime();

const time = (el: URelativeTime) => el.shadowRoot!.querySelector('time')!;
const frame = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));

async function mount(value: Date | string, top = 0): Promise<URelativeTime> {
  const el = document.createElement('u-relative-time');
  el.datetime = value;
  el.style.cssText = `position: absolute; top: ${top}px`;
  document.body.append(el);
  await el.updateComplete;
  // the intersection observer reports after a painted frame
  for (let i = 0; i < 4; i++) await frame();
  await el.updateComplete;
  return el;
}

beforeEach(() => {
  Locale.set('en');
  // frames and observers stay real — only the clock and its timers are driven
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: START });
});
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  window.scrollTo(0, 0);
});

describe('u-relative-time', () => {
  it('writes the words in a time element with the exact moment behind them', async () => {
    const el = await mount(new Date(START - 3 * MIN));
    expect(time(el).textContent).toBe('3 minutes ago');
    expect(time(el).dateTime).toBe(new Date(START - 3 * MIN).toISOString());
    expect(time(el).title).toBe('Friday, December 4, 2026 at 3:27 PM');
  });

  it('keeps a day a day', async () => {
    const el = await mount('2026-12-03');
    expect(time(el).textContent).toBe('yesterday');
    expect(time(el).dateTime).toBe('2026-12-03');
    expect(time(el).title).toBe('Thursday, December 3, 2026');
  });

  it('takes attributes, follows the locale and shows a bad value as it came', async () => {
    document.body.innerHTML = '<u-relative-time datetime="2026-11-20" max-days="7"></u-relative-time><u-relative-time datetime="soon"></u-relative-time><u-relative-time></u-relative-time>';
    const [dated, bad, empty] = document.querySelectorAll('u-relative-time');
    await Promise.all([dated.updateComplete, bad.updateComplete, empty.updateComplete]);
    expect(time(dated).textContent).toBe('Nov 20, 2026');
    dated.maxDays = undefined;
    Locale.set('ko');
    await dated.updateComplete;
    expect(time(dated).textContent).toBe('14일 전');
    expect(time(bad).textContent).toBe('soon');
    expect(time(bad).hasAttribute('datetime')).toBe(false);
    expect(empty.shadowRoot!.querySelector('time')).toBeNull();
  });

  it('rewrites itself when the wording changes, with one timer', async () => {
    const el = await mount(new Date(START - 3 * MIN - 50_000));
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(9_000);
    await el.updateComplete;
    expect(time(el).textContent).toBe('3 minutes ago');
    vi.advanceTimersByTime(1_000);
    await el.updateComplete;
    expect(time(el).textContent).toBe('4 minutes ago');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('stands still off screen and catches up when scrolled to', async () => {
    const spacer = document.createElement('div');
    spacer.style.height = '6000px';
    document.body.append(spacer);
    const el = await mount(new Date(START - 3 * MIN), 5000);
    expect(vi.getTimerCount()).toBe(0);
    el.maxDays = 30; // a redraw off screen starts no timer either
    await el.updateComplete;
    expect(vi.getTimerCount()).toBe(0);
    vi.setSystemTime(START + 10 * MIN);
    el.scrollIntoView();
    for (let i = 0; i < 6; i++) await frame();
    await el.updateComplete;
    expect(time(el).textContent).toBe('13 minutes ago');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('leaves no timer behind and is current when it comes back', async () => {
    const el = await mount(new Date(START - 3 * MIN));
    el.remove();
    expect(vi.getTimerCount()).toBe(0);
    vi.setSystemTime(START + 5 * MIN);
    document.body.append(el);
    await el.updateComplete;
    expect(time(el).textContent).toBe('8 minutes ago');
  });
});
