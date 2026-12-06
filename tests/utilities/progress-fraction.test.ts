// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { progressFraction } from '../../src/utilities/progressAria.js';
import '../../src/components/progress-bar/UProgressBar.js';
import '../../src/components/progress-ring/UProgressRing.js';

describe('progressFraction', () => {
  it('a rising range: the share of the way from min to max', () => {
    expect(progressFraction(25, 0, 100)).toBe(0.25);
    expect(progressFraction(150, 0, 100)).toBe(1);
    expect(progressFraction(-5, 0, 100)).toBe(0);
  });

  it('a falling range (min > max): the share of the way down to the target', () => {
    expect(progressFraction(4.1, 5, 4)).toBeCloseTo(0.9);
    expect(progressFraction(5, 5, 4)).toBe(0);
    expect(progressFraction(3, 5, 4)).toBe(1);
    expect(progressFraction(6, 5, 4)).toBe(0);
  });

  it('an empty range or a non-number is 0', () => {
    expect(progressFraction(3, 4, 4)).toBe(0);
    expect(progressFraction(NaN, 0, 10)).toBe(0);
  });
});

describe('u-progress-bar · u-progress-ring with a falling range', () => {
  for (const tag of ['u-progress-bar', 'u-progress-ring'] as const) {
    it(`${tag} fills toward the target and names the range low to high`, async () => {
      const el = document.createElement(tag) as HTMLElement & { min: number; max: number; value: number; updateComplete: Promise<unknown> };
      Object.assign(el, { min: 5, max: 4, value: 4.1 });
      document.body.appendChild(el);
      await el.updateComplete;
      expect((el as unknown as { progress: number }).progress).toBeCloseTo(0.9);
      expect(el.getAttribute('aria-valuemin')).toBe('4');
      expect(el.getAttribute('aria-valuemax')).toBe('5');
      expect(el.getAttribute('aria-valuenow')).toBe('4.1');
      el.remove();
    });
  }
});
