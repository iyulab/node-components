import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/carousel/UCarousel.js';
import '../../src/components/auto-scroll/UAutoScroll.js';
import type { UCarousel } from '../../src/components/carousel/UCarousel.js';
import type { UAutoScroll, UAutoScrollRangeDetail } from '../../src/components/auto-scroll/UAutoScroll.js';
import { Locale } from '../../src/utilities/Locale.js';

/**
 * A wall display: pages that stay as long as they need, a list that is shown to its end, and both under reduced motion. The
 * clock, its timers and the frames are driven, so nothing here waits for a wall clock.
 */
const nextFrame = window.requestAnimationFrame.bind(window);
/** Real frames — observers and layout report after them. */
const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => nextFrame(r)); };
/**
 * Time passes in steps, with rendering between them; the observers get their turn afterwards. Not `advanceTimersByTimeAsync` —
 * it yields to a real timer after every frame, and half a minute of frames takes longer than the test may.
 */
async function pass(ms: number) {
  for (let left = ms; left > 0; left -= 100) {
    vi.advanceTimersByTime(Math.min(100, left));
    for (let i = 0; i < 5; i++) await Promise.resolve();
  }
  await settle();
}

const realMatch = window.matchMedia.bind(window);
function reduceMotion() {
  window.matchMedia = ((q: string) => q.includes('prefers-reduced-motion')
    ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList
    : realMatch(q)) as typeof window.matchMedia;
}

beforeEach(async () => {
  Locale.set('en');
  document.body.innerHTML = '<button id="away">away</button>';
  await userEvent.hover(document.getElementById('away')!);
  vi.useFakeTimers({ toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'] });
});
afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = realMatch;
  document.body.replaceChildren();
});

const rows = (n: number) => `<ol style="margin:0;padding:0;list-style:none">${Array.from({ length: n }, (_, i) => `<li style="height:40px">${i + 1}</li>`).join('')}</ol>`;

async function mountList(n: number, attrs: string) {
  document.body.insertAdjacentHTML('beforeend', `<div id="heard"></div>`);
  const el = document.createElement('u-auto-scroll');
  const ranges: UAutoScrollRangeDetail[] = [];
  let rounds = 0;
  el.addEventListener('range-change', (e) => ranges.push(e.detail));
  el.addEventListener('complete', () => { rounds += 1; });
  for (const [, name, value] of attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) el.setAttribute(name, value ?? '');
  el.style.cssText = 'height:200px;width:300px';
  el.innerHTML = rows(n);
  document.body.append(el);
  await el.updateComplete;
  await settle();
  await pass(40);
  return { el, ranges, rounds: () => rounds };
}

describe('u-auto-scroll — where the list is, and its end', () => {
  it('says which items are in full view, only where it stands still, up to the last', async () => {
    const { el, ranges } = await mountList(8, 'mode="item" pause="1000" once'); // 5 fit, 3 steps
    expect(ranges).toEqual([{ first: 1, last: 5, total: 8 }]);
    await pass(3 * 1600 + 1200);
    expect(ranges).toEqual([1, 2, 3, 4].map((first) => ({ first, last: first + 4, total: 8 })));
    expect(el.scrollTop).toBe(120);
  });

  it('`once` stands at the end and says so once; without it the round starts over', async () => {
    const once = await mountList(8, 'mode="item" pause="1000" once');
    await pass(20_000);
    expect(once.rounds()).toBe(1);
    expect(once.el.scrollTop).toBe(120);
    once.el.remove();
    const again = await mountList(8, 'mode="item" pause="1000"');
    await pass(20_000);
    expect(again.rounds()).toBeGreaterThan(1);
  });

  it('`remaining` is the time to the end of the round, in both modes', async () => {
    for (const attrs of ['mode="item" pause="1000" once', 'mode="item" pause="2000" item-pause="300" once', 'speed="40" pause="1000" once']) {
      const { el, rounds } = await mountList(8, attrs);
      const left = el.remaining;
      expect(left).toBeGreaterThan(4500);
      await pass(left - 200);
      expect(rounds(), attrs).toBe(0);
      expect(Math.abs(el.remaining - 200), attrs).toBeLessThan(120);
      await pass(400);
      expect(rounds(), attrs).toBe(1);
      expect(el.remaining).toBe(0);
      el.remove();
    }
  });

  it('NEGATIVE — content that fits has no end to wait for, and names its range', async () => {
    const { el, ranges, rounds } = await mountList(3, 'mode="item" pause="500"');
    await pass(5000);
    expect(el.remaining).toBe(0);
    expect(rounds()).toBe(0);
    expect(ranges).toEqual([{ first: 1, last: 3, total: 3 }]);
  });

  it('reduced motion: on a screen nobody operates it turns a screenful at a time, without gliding', async () => {
    reduceMotion();
    const { el, ranges, rounds } = await mountList(13, 'mode="item" pause="1000" once unattended');
    const tops = new Set<number>();
    for (let i = 0; i < 40 && rounds() === 0; i++) { tops.add(el.scrollTop); await pass(500); }
    expect([...tops]).toEqual([0, 200, 320]);
    expect(ranges.map((r) => r.first)).toEqual([1, 6, 9]);
  });

  it('NEGATIVE — reduced motion where a person can scroll: it stays put', async () => {
    reduceMotion();
    const { el } = await mountList(13, 'mode="item" pause="500"');
    await pass(8000);
    expect(el.scrollTop).toBe(0);
    expect(el.remaining).toBe(0);
  });
});

async function mountBoard(attrs: string, slides: string): Promise<UCarousel> {
  document.body.insertAdjacentHTML('beforeend',
    `<u-carousel autoplay loop unattended pagination pagination-style="labels" ${attrs} aria-label="Board" style="width:800px;height:400px">${slides}</u-carousel>`);
  const el = document.querySelector('u-carousel') as UCarousel;
  await el.updateComplete;
  await settle();
  return el;
}
const part = (el: UCarousel, name: string) => el.shadowRoot!.querySelector<HTMLElement>(`[part~="${name}"]`);
const said = (el: UCarousel) => part(el, 'countdown')?.textContent?.trim();
const fill = (el: UCarousel) => el.shadowRoot!.querySelector<HTMLElement>('[active] [part~="dot-progress"]')!;
const list = (n: number) => `<section aria-label="List"><u-auto-scroll mode="item" pause="1000" once unattended style="height:200px">${rows(n)}</u-auto-scroll></section>`;

describe('u-carousel — a page stays as long as it needs', () => {
  it('`data-interval` on a slide sets its own time, and its bar runs for it', async () => {
    const el = await mountBoard('autoplay-interval="2000"', '<section aria-label="A" data-interval="5000"></section><section aria-label="B"></section>');
    expect(fill(el).style.animationDuration).toBe('5000ms');
    await pass(4900);
    expect(el.index).toBe(0);
    await pass(200);
    expect(el.index).toBe(1);
    expect(fill(el).style.animationDuration).toBe('2000ms');
    await pass(2000);
    expect(el.index).toBe(0);
  });

  it('`autoplay-wait` holds the page until the list in it has shown its end', async () => {
    const el = await mountBoard('autoplay-interval="2000" autoplay-wait countdown', list(10) + '<section aria-label="B"></section>');
    const scroller = el.querySelector('u-auto-scroll') as UAutoScroll;
    let done = -1;
    scroller.addEventListener('complete', () => { done = el.index; });
    await pass(200);
    // 5 steps of 1.6 s after a 1 s wait: the bar is as long as the whole stay, not the interval.
    expect(Math.abs(parseFloat(fill(el).style.animationDuration) - 9000)).toBeLessThan(150);
    expect(said(el)).toBe('Next in 9 s');
    await pass(8500);
    expect(el.index).toBe(0);
    expect(scroller.scrollTop).toBe(200);
    await pass(600);
    expect(done, 'the list ended on its own page').toBe(0);
    expect(el.index).toBe(1);
  });

  it('a list that starts over is waited for once, not for ever', async () => {
    const el = await mountBoard('autoplay-interval="2000" autoplay-wait', list(8).replace(' once', '') + '<section aria-label="B"></section>');
    await pass(5500);
    expect(el.index).toBe(0);
    await pass(700);
    expect(el.index).toBe(1);
  });

  it('finds the list inside a slide that renders into a shadow tree', async () => {
    const el = await mountBoard('autoplay-interval="1000" autoplay-wait', '<section aria-label="A"></section><section aria-label="B"></section>');
    el.children[0].attachShadow({ mode: 'open' }).innerHTML = list(8);
    await settle();
    await pass(3000);
    expect(el.index).toBe(0);
  });

  it('NEGATIVE — without `autoplay-wait`, or when the list fits, the interval decides', async () => {
    const el = await mountBoard('autoplay-interval="2000"', list(10) + '<section aria-label="B"></section>');
    await pass(2100);
    expect(el.index).toBe(1);
    el.remove();
    const fits = await mountBoard('autoplay-interval="2000" autoplay-wait', list(3) + '<section aria-label="B"></section>');
    await pass(2100);
    expect(fits.index).toBe(1);
  });

  it('counts down to the next page, and says when it is stopped', async () => {
    const el = await mountBoard('autoplay-interval="5000" countdown', '<section aria-label="A"></section><section aria-label="B"></section>');
    expect(said(el)).toBe('Next in 5 s');
    await pass(3100);
    expect(said(el)).toBe('Next in 2 s');
    el.toggleRotation();
    await el.updateComplete;
    expect(said(el)).toBe('Stopped');
    await pass(9000);
    expect(el.index).toBe(0);
    el.toggleRotation();
    await el.updateComplete;
    expect(said(el)).toBe('Next in 5 s');
  });

  it('one page has nothing to turn: no button, no countdown, no row', async () => {
    const el = await mountBoard('autoplay-interval="1000" countdown', '<section aria-label="Only"></section>');
    expect(part(el, 'rotation-button')).toBeNull();
    expect(part(el, 'indicator')!.checkVisibility()).toBe(false);
    // A second page arriving starts the turning.
    el.insertAdjacentHTML('beforeend', '<section aria-label="New"></section>');
    await settle();
    expect(part(el, 'rotation-button')).not.toBeNull();
    await pass(1100);
    expect(el.index).toBe(1);
  });

  it('keeps turning after it is moved in the document', async () => {
    const el = await mountBoard('autoplay-interval="1000"', '<section aria-label="A"></section><section aria-label="B"></section>');
    const box = document.createElement('div');
    document.body.append(box);
    box.append(el);
    await settle();
    await pass(1100);
    expect(el.index).toBe(1);
  });

  it('reduced motion: an unattended board keeps turning, its bar by the second; an attended one starts stopped', async () => {
    reduceMotion();
    const el = await mountBoard('autoplay-interval="4000"', '<section aria-label="A"></section><section aria-label="B"></section>');
    expect(getComputedStyle(fill(el)).animationTimingFunction).toContain('steps(4');
    await pass(4100);
    expect(el.index).toBe(1);
    el.remove();
    const attended = await mountBoard('autoplay-interval="1000" countdown', '<section aria-label="A"></section><section aria-label="B"></section>');
    attended.remove();
    attended.unattended = false;
    attended.autoplay = false;
    await attended.updateComplete;
    document.body.append(attended);
    attended.autoplay = true;
    await attended.updateComplete;
    expect(said(attended)).toBe('Stopped');
  });
});
