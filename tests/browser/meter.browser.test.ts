import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../src/components/meter/UMeter.js';
import type { UMeter } from '../../src/components/meter/UMeter.js';
import { Locale } from '../../src/utilities/Locale.js';
import { expectPaintMode, forcedColors, shot } from './forced-colors.js';

const part = (el: UMeter, name: string) => [...el.shadowRoot!.querySelectorAll<HTMLElement>(`[part="${name}"]`)];
const box = (el: Element) => el.getBoundingClientRect();
const middle = (el: Element) => box(el).left + box(el).width / 2;

async function mount(props: Partial<UMeter>, host = document.body): Promise<UMeter> {
  const el = document.createElement('u-meter');
  Object.assign(el, { min: 0, max: 1, ...props });
  el.style.width = '300px';
  host.append(el);
  await el.updateComplete;
  return el;
}

beforeEach(() => { Locale.set('en'); document.body.style.margin = '20px'; });
afterEach(async () => { document.body.replaceChildren(); document.body.removeAttribute('style'); });

describe('u-meter', () => {
  it('fills to the value when there is no range', async () => {
    const el = await mount({ value: 0.5 });
    const [fill] = part(el, 'fill');
    fill.style.transition = 'none';
    expect(box(fill).width).toBeCloseTo(150, 0);
    expect(part(el, 'range')).toHaveLength(0);
    expect(part(el, 'point')).toHaveLength(0);
  });

  it('puts the range, the point and the marks at their values', async () => {
    const el = await mount({ value: 0.87, lower: 0.82, upper: 0.91, marks: [{ value: 0.8, label: 'Threshold' }] });
    const left = box(el).left;
    const [range] = part(el, 'range');
    expect(part(el, 'fill')).toHaveLength(0);
    expect(box(range).left - left).toBeCloseTo(246, 0);
    expect(box(range).right - left).toBeCloseTo(273, 0);
    expect(middle(part(el, 'point')[0]) - left).toBeCloseTo(261, 0);
    expect(middle(part(el, 'mark')[0]) - left).toBeCloseTo(240, 0);
    // the lower end and the threshold are 6px apart — the gap that answers the question is visible
    expect(box(range).left).toBeGreaterThan(box(part(el, 'mark')[0]).right);
  });

  it('runs a one-sided range to the end of the scale and straightens a reversed one', async () => {
    const open = await mount({ value: 0.9, lower: 0.8 });
    expect(box(part(open, 'range')[0]).right).toBeCloseTo(box(open).right, 0);
    const reversed = await mount({ value: 0.5, lower: 0.6, upper: 0.4 });
    expect(box(part(reversed, 'range')[0]).left - box(reversed).left).toBeCloseTo(120, 0);
    expect(box(part(reversed, 'range')[0]).width).toBeCloseTo(60, 0);
  });

  it('is a meter that says in words what it draws', async () => {
    const el = await mount({ value: 0.87, lower: 0.82, upper: 0.91, marks: [{ value: 0.8, label: 'Threshold' }, { value: 2 }] });
    expect(el.getAttribute('role')).toBe('meter');
    expect(el.getAttribute('aria-valuemin')).toBe('0');
    expect(el.getAttribute('aria-valuemax')).toBe('1');
    expect(el.getAttribute('aria-valuenow')).toBe('0.87');
    expect(el.getAttribute('aria-valuetext')).toMatch(/^0\.87, 0\.82.*0\.91, Threshold 0\.8, 2$/);
    // a mark off the scale is said, not drawn at the end as if the end were the limit
    expect(part(el, 'mark')).toHaveLength(1);
    el.numberFormat = { style: 'percent' };
    await el.updateComplete;
    expect(el.getAttribute('aria-valuetext')).toContain('Threshold 80%');
    expect(part(el, 'label')[0].textContent).toBe('Threshold 80%');
  });

  it("leaves the app's own wording alone", async () => {
    document.body.innerHTML = '<u-meter aria-valuetext="Above the threshold" value="90" marks=\'[{"value":80,"label":"Goal"}]\'></u-meter>';
    const el = document.querySelector('u-meter')!;
    await el.updateComplete;
    el.value = 95;
    await el.updateComplete;
    expect(el.getAttribute('aria-valuetext')).toBe('Above the threshold');
    expect(part(el, 'label')[0].textContent).toBe('Goal 80');
  });

  it('keeps the labels inside the bar and apart from each other', async () => {
    const el = await mount({ value: 0.5, marks: [
      { value: 1, label: 'Contract limit' }, { value: 0.8, label: 'Threshold' }, { value: 0.82, label: 'Goal' }, { value: 0, label: 'Start' },
    ] });
    const labels = part(el, 'label').map(box);
    for (const l of labels) {
      expect(l.left).toBeGreaterThanOrEqual(box(el).left - 0.5);
      expect(l.right).toBeLessThanOrEqual(box(el).right + 0.5);
      expect(l.bottom).toBeLessThanOrEqual(box(el).bottom + 0.5);
    }
    for (const [i, a] of labels.entries()) for (const b of labels.slice(i + 1)) {
      expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5).toBe(true);
    }
  });

  it('places them again when the bar narrows', async () => {
    const el = await mount({ value: 0.5, marks: [{ value: 0.3, label: 'Lower goal' }, { value: 0.7, label: 'Upper goal' }] });
    const rows = () => new Set(part(el, 'label').map((l) => Math.round(box(l).top))).size;
    expect(rows()).toBe(1);
    el.style.width = '110px';
    await expect.poll(rows).toBe(2);
  });

  it('mirrors in a right-to-left page', async () => {
    const host = document.createElement('div');
    host.dir = 'rtl';
    document.body.append(host);
    const el = await mount({ value: 0.87, lower: 0.82, upper: 0.91, marks: [{ value: 0.2, label: 'Goal' }] }, host);
    const right = box(el).right;
    expect(right - box(part(el, 'range')[0]).right).toBeCloseTo(246, 0);
    expect(right - middle(part(el, 'point')[0])).toBeCloseTo(261, 0);
    expect(right - middle(part(el, 'mark')[0])).toBeCloseTo(60, 0);
    expect(right - middle(part(el, 'label')[0])).toBeCloseTo(60, 0);
  });

  it('an empty scale draws at the start instead of failing', async () => {
    const el = await mount({ min: 5, max: 5, value: 5 });
    expect(box(part(el, 'fill')[0]).width).toBe(0);
  });

  it('adds segments up, one after another', async () => {
    const el = await mount({ max: 800, segments: [{ value: 200, label: 'Before', status: 'muted' }, { value: 400, label: 'Now' }, { value: 0, label: 'None' }, { value: 40, label: 'Rejected', status: 'error' }], marks: [{ value: 800, label: 'Ordered' }] });
    const [a, b, c, ...rest] = part(el, 'segment');
    expect(rest).toHaveLength(0);
    for (const s of [a, b, c]) s.style.transition = 'none';
    expect(part(el, 'fill')).toHaveLength(0);
    expect(box(a).width).toBeCloseTo(75, 0);
    expect(box(b).left).toBeCloseTo(box(a).right, 0);
    expect(box(b).width).toBeCloseTo(150, 0);
    expect(box(c).width).toBeCloseTo(15, 0);
    expect(new Set([a, b, c].map((s) => getComputedStyle(s).backgroundColor)).size).toBe(3);
    expect(el.getAttribute('aria-valuenow')).toBe('640');
    expect(el.getAttribute('aria-valuetext')).toBe('640, Before 200, Now 400, Rejected 40, Ordered 800');
  });

  it('keeps a small segment in sight, and every segment when they pass the end of the scale', async () => {
    const tiny = await mount({ max: 10000, segments: [{ value: 5000 }, { value: 1, status: 'error' }] });
    expect(box(part(tiny, 'segment')[1]).width).toBeGreaterThanOrEqual(3);
    const over = await mount({ max: 100, segments: [{ value: 100 }, { value: 50 }, { value: 1, status: 'error' }] });
    const last = part(over, 'segment')[2];
    expect(box(last).right).toBeLessThanOrEqual(box(over).right + 0.5);
    expect(box(last).width).toBeGreaterThanOrEqual(3);
    expect(over.getAttribute('aria-valuenow')).toBe('100');
    expect(over.getAttribute('aria-valuetext')).toMatch(/^151, /);
    const none = await mount({ max: 100, value: 70, segments: [] });
    expect(part(none, 'fill')).toHaveLength(0);
    expect(none.getAttribute('aria-valuenow')).toBe('0');
  });

  it('draws a hatched segment in stripes of its own colour', async () => {
    const el = await mount({ max: 100, segments: [{ value: 40, status: 'warning' }, { value: 60, status: 'warning', hatched: true }] });
    const [plain, hatched] = part(el, 'segment').map((s) => getComputedStyle(s));
    expect(plain.backgroundImage).toBe('none');
    expect(hatched.backgroundImage).toContain('repeating-linear-gradient');
    expect(hatched.backgroundColor).toBe(plain.backgroundColor);
  });

  it('stays visible in forced colours', async () => {
    await forcedColors(true);
    try {
      const el = await mount({ value: 0.6, lower: 0.4, upper: 0.8, marks: [{ value: 0.2 }] });
      expectPaintMode(true);
      const image = await shot(el);
      const at = (target: Element) => {
        const b = box(target);
        const x = Math.round((b.left + b.width / 2 - image.left) * image.scale);
        const y = Math.round((b.top + b.height / 2 - image.top) * image.scale);
        const i = (y * image.width + x) * 4;
        return [...image.data.slice(i, i + 3)].join();
      };
      const probe = document.createElement('div');
      probe.style.cssText = 'background: Canvas; forced-color-adjust: none';
      document.body.append(probe);
      const ground = getComputedStyle(probe).backgroundColor.match(/\d+/g)!.slice(0, 3).join();
      expect(at(part(el, 'point')[0])).not.toBe(ground);
      expect(at(part(el, 'mark')[0])).not.toBe(ground);
    } finally {
      await forcedColors(false);
    }
  });
});
