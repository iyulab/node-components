import { describe, it, expect, afterEach } from 'vitest';
import '../../src/assets/styles/tokens.css';
import '../../src/components/steps/USteps.js';
import type { StepItem, StepsAppearance, USteps } from '../../src/components/steps/USteps.js';
import { Locale } from '../../src/utilities/Locale.js';
import { expectPaintMode, forcedColors, shot } from './forced-colors.js';

/**
 * `items[].progress` fills the current (or held) step only that far; `items[].overdue` says a step is past its planned
 * end, beside its status. Read in pixels — a gradient has no box to measure.
 * NEGATIVE: without them every marker is painted as before.
 */
afterEach(async () => {
  await forcedColors(false);
  document.body.replaceChildren();
  document.documentElement.removeAttribute('dir');
  Locale.set('en');
});

async function mount(appearance: StepsAppearance, current: Partial<StepItem>, rest: Partial<StepItem>[] = []): Promise<USteps> {
  const el = document.createElement('u-steps');
  el.appearance = appearance;
  el.style.cssText = 'width: 380px; --steps-bar-height: 12px; --steps-segment-width: 60px; --steps-marker-size: 40px';
  el.items = [{ label: 'Order', ...rest[0] }, { label: 'Buy', ...current }, { label: 'Ship', ...rest[1] }];
  el.current = 1;
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

const step = (el: USteps, i: number) => el.shadowRoot!.querySelectorAll<HTMLElement>('.step')[i];
const marker = (el: USteps, i: number) => step(el, i).querySelector<HTMLElement>('.marker')!;
const spoken = (el: USteps, i: number) => step(el, i).querySelector('.sr-only')?.textContent ?? '';

/** Painted colours of the marker at fractions of its width, half way down. */
async function painted(target: HTMLElement, at: number[]): Promise<string[]> {
  const s = await shot(target);
  const height = s.data.length / 4 / s.width;
  return at.map((x) => {
    const i = (Math.floor(height / 2) * s.width + Math.floor(s.width * x)) * 4;
    return [...s.data.slice(i, i + 3)].join();
  });
}

describe('u-steps progress', () => {
  for (const appearance of ['bars', 'compact'] as const) {
    it(`${appearance}: fills the current step that far from the start, in either direction`, async () => {
      const el = await mount(appearance, { progress: 0.4 });
      const [a, b, c] = await painted(marker(el, 1), [0.2, 0.35, 0.6]);
      expect(a).toBe(b);
      expect(c).not.toBe(a);
      document.documentElement.dir = 'rtl';
      await el.updateComplete;
      const [x, y] = await painted(marker(el, 1), [0.5, 0.7]);
      expect([x, y]).toEqual([c, a]);
    });

    it(`${appearance}: at zero the current step still differs from one to come`, async () => {
      const el = await mount(appearance, { progress: 0 });
      expect(await painted(marker(el, 1), [0.5])).not.toEqual(await painted(marker(el, 2), [0.5]));
    });

    it(`${appearance} NEGATIVE: without progress the current step is full`, async () => {
      const el = await mount(appearance, {});
      const full = await painted(marker(el, 1), [0.2, 0.8]);
      expect(full[0]).toBe(full[1]);
      expect(getComputedStyle(marker(el, 1)).backgroundImage).toBe('none');
      expect(spoken(el, 1)).toBe('');
    });
  }

  it('line: fills the ring that far', async () => {
    const el = await mount('line', { progress: 0.5 });
    const [left, right] = await painted(marker(el, 1), [0.1, 0.9]);
    expect(left).not.toBe(right);
  });

  it('is read out in the active locale, and clamped', async () => {
    const el = await mount('bars', { progress: 0.4 });
    expect(spoken(el, 1)).toBe('40% through');
    el.items = [{ label: 'a' }, { label: 'b', progress: 3 }];
    Locale.set('ko');
    await el.updateComplete;
    expect(spoken(el, 1)).toBe('100% 진행');
  });

  it('NEGATIVE: complete, upcoming and skipped steps ignore it, and so does a value that is not a number', async () => {
    const el = await mount('bars', { progress: NaN }, [{ progress: 0.5 }, { progress: 0.5 }]);
    for (const i of [0, 1, 2]) expect(step(el, i).hasAttribute('data-progress')).toBe(false);
  });
});

describe('u-steps overdue', () => {
  for (const appearance of ['line', 'bars', 'compact'] as const) {
    it(`${appearance}: the step stays current and shows a clock by its name`, async () => {
      const el = await mount(appearance, { overdue: true });
      const s = step(el, 1);
      expect(s.getAttribute('aria-current')).toBe('step');
      expect(s.part.contains('step-current') && s.part.contains('step-overdue')).toBe(true);
      const shown = el.shadowRoot!.querySelector(appearance === 'compact' ? '.summary .overdue' : '.title .overdue')!;
      expect(shown.getBoundingClientRect().width).toBeGreaterThan(8);
      expect(spoken(el, 1)).toBe('Overdue');
    });
  }

  it('says both when the step is held or its progress is known', async () => {
    const el = await mount('bars', { overdue: true, status: 'hold', progress: 0.25 });
    expect(spoken(el, 1)).toBe('On hold, Overdue, 25% through');
  });

  it('NEGATIVE: a complete or skipped step is never late', async () => {
    const el = await mount('bars', {}, [{ overdue: true }, { overdue: true, status: 'skipped' }]);
    expect(el.shadowRoot!.querySelector('.overdue')).toBeNull();
    expect(spoken(el, 0)).toBe('Completed');
  });
});

describe('u-steps in forced colours', () => {
  for (const appearance of ['bars', 'compact'] as const) {
    it(`${appearance}: complete, current and upcoming are painted, each its own way`, async () => {
      await forcedColors(true);
      expectPaintMode(true);
      const el = await mount(appearance, {});
      const [done] = await painted(marker(el, 0), [0.5]);
      const [now] = await painted(marker(el, 1), [0.5]);
      const [next] = await painted(marker(el, 2), [0.5]);
      expect(new Set([done, now, next]).size).toBe(3);
    });

    it(`${appearance}: progress is still a filled part`, async () => {
      await forcedColors(true);
      const el = await mount(appearance, { progress: 0.4 });
      const [a, b] = await painted(marker(el, 1), [0.2, 0.7]);
      expect(a).not.toBe(b);
    });
  }
});
