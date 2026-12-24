import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../src/components/freshness/UFreshness.js';
import '../../src/components/relative-time/URelativeTime.js';
import type { UFreshness } from '../../src/components/freshness/UFreshness.js';
import { Locale } from '../../src/utilities/Locale.js';

const MIN = 60_000;
const START = new Date(2026, 11, 4, 12, 8).getTime();
const nextFrame = window.requestAnimationFrame.bind(window);
const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => nextFrame(r)); };
async function pass(ms: number) { await vi.advanceTimersByTimeAsync(ms); await settle(); }

beforeEach(() => {
  Locale.set('en');
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: START });
});
afterEach(() => { vi.useRealTimers(); document.body.replaceChildren(); });

describe('u-freshness', () => {
  async function mount(datetime?: Date | string, attrs = 'stale-after="300000"') {
    document.body.innerHTML = `<u-freshness ${attrs}><p>42</p><span slot="message">Tell the office.</span></u-freshness>`;
    const el = document.querySelector('u-freshness') as UFreshness;
    const heard: boolean[] = [];
    el.addEventListener('stale-change', (e) => heard.push(e.detail.stale));
    el.datetime = datetime;
    await el.updateComplete;
    await settle();
    return { el, heard };
  }
  const band = (el: UFreshness) => el.shadowRoot!.querySelector<HTMLElement>('[part="band"]');
  const text = (el: UFreshness, part: string) => el.shadowRoot!.querySelector(`[part="${part}"]`)!.textContent!.replace(/\s+/g, ' ').trim();
  const dim = (el: UFreshness) => Number(getComputedStyle(el.shadowRoot!.querySelector('.content')!).opacity);

  it('goes stale by itself when no new value comes, counts the minutes, and clears with the next value', async () => {
    const { el, heard } = await mount(new Date(START));
    await pass(5 * MIN - 1000);
    expect(band(el)).toBeNull();
    expect(dim(el)).toBe(1);
    await pass(1000);
    expect(band(el)!.checkVisibility()).toBe(true);
    expect(text(el, 'title')).toMatch(/^No new values since 12:08\sPM$/);
    expect(text(el, 'elapsed')).toBe('(5 minutes)');
    expect(el.hasAttribute('stale')).toBe(true);
    await expect.poll(() => dim(el)).toBe(0.5);
    await pass(2 * MIN);
    expect(text(el, 'elapsed')).toBe('(7 minutes)');
    el.datetime = new Date();
    await el.updateComplete;
    expect(band(el)).toBeNull();
    expect(el.stale).toBe(false);
    expect(heard).toEqual([true, false]);
  });

  it('the alert is a standing region, and the passing minutes are not read into it', async () => {
    const { el } = await mount(new Date(START));
    const alert = el.shadowRoot!.querySelector('[role="alert"]')!;
    await pass(6 * MIN);
    expect(el.shadowRoot!.querySelector('[role="alert"]')).toBe(alert);
    expect(alert.contains(band(el))).toBe(true);
    expect(el.shadowRoot!.querySelector('[part="elapsed"]')!.getAttribute('aria-live')).toBe('off');
  });

  it('a value already old is stale at once, with its day when that is not today', async () => {
    const { el, heard } = await mount(new Date(START - 26 * 60 * MIN));
    expect(text(el, 'title')).toMatch(/^No new values since Dec 3, 2026, 10:08\sAM$/);
    expect(text(el, 'elapsed')).toBe('(1 day 2 hours)');
    expect(heard).toEqual([true]);
  });

  it('NEGATIVE — waiting for the first value, or given a bad one, it is not stale', async () => {
    const { el, heard } = await mount(undefined);
    await pass(60 * MIN);
    expect(band(el)).toBeNull();
    el.datetime = 'soon';
    await el.updateComplete;
    expect(band(el)).toBeNull();
    expect(heard).toEqual([]);
  });

  it('takes the page’s own words for the first line, and still counts', async () => {
    const { el } = await mount(new Date(START - 14 * MIN));
    el.insertAdjacentHTML('beforeend', '<span slot="title">The line stopped</span>');
    await settle();
    const slot = el.shadowRoot!.querySelector<HTMLSlotElement>('slot[name="title"]')!;
    expect(slot.assignedElements()[0].textContent).toBe('The line stopped');
    expect(text(el, 'elapsed')).toBe('(14 minutes)');
  });

  it('gives its height to the content', async () => {
    const { el } = await mount(new Date(START), 'style="height: 300px"');
    expect(el.shadowRoot!.querySelector('.content')!.getBoundingClientRect().height).toBe(300);
    await pass(5 * MIN);
    const content = el.shadowRoot!.querySelector('.content')!.getBoundingClientRect();
    expect(content.top).toBeGreaterThan(band(el)!.getBoundingClientRect().bottom);
    expect(content.bottom).toBeCloseTo(el.getBoundingClientRect().bottom, 0);
  });
});

describe('u-relative-time format="duration"', () => {
  it('counts down in minutes, says zero only once the moment has come, and tells the page', async () => {
    document.body.innerHTML = '<u-relative-time format="duration"></u-relative-time>';
    const el = document.querySelector('u-relative-time')!;
    let passed = 0;
    el.addEventListener('pass', () => { passed += 1; });
    el.datetime = new Date(START + 62 * MIN);
    await settle();
    const text = () => el.shadowRoot!.querySelector('time')!.textContent;
    expect(text()).toBe('1 hour 2 minutes');
    await pass(2 * MIN);
    expect(text()).toBe('1 hour');
    await pass(59 * MIN + 30_000);
    expect(text()).toBe('1 minute');
    expect(el.hasAttribute('past')).toBe(false);
    await pass(30_000);
    expect(text()).toBe('0 minutes');
    expect(el.hasAttribute('past')).toBe(true);
    expect(passed).toBe(1);
    await pass(3 * MIN);
    expect(text()).toBe('3 minutes');
    expect(passed).toBe(1);
  });

  it('the relative words turn `past` at the moment itself; a moment already past is not announced', async () => {
    document.body.innerHTML = '<u-relative-time></u-relative-time><u-relative-time format="duration" datetime="2026-12-02"></u-relative-time>';
    const [el, day] = document.querySelectorAll('u-relative-time');
    let passed = 0;
    day.addEventListener('pass', () => { passed += 1; });
    el.datetime = new Date(START + 20_000);
    await settle();
    expect(el.hasAttribute('past')).toBe(false);
    await pass(20_000);
    expect(el.hasAttribute('past')).toBe(true);
    expect(day.hasAttribute('past')).toBe(true);
    expect(day.shadowRoot!.querySelector('time')!.textContent).toBe('2 days');
    expect(passed).toBe(0);
  });
});
