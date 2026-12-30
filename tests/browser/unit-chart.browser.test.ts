import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/unit-chart/UUnitChart.js';
import type { UUnitChart, UnitChartGroup } from '../../src/components/unit-chart/UUnitChart.js';
import { Locale } from '../../src/utilities/Locale.js';

const marks = (el: UUnitChart) => [...el.shadowRoot!.querySelectorAll<HTMLElement>('[part="mark"]')];
const more = (el: UUnitChart) => el.shadowRoot!.querySelector<HTMLElement>('[part="more"]');
const box = (el: Element) => el.getBoundingClientRect();
const tones = (el: UUnitChart) => marks(el).map((m) => m.dataset.tone);

const LATE: UnitChartGroup = { count: 9, tone: 'danger', label: 'Overdue' };
const SOON: UnitChartGroup = { count: 6, tone: 'warning', label: 'Due in 3 days' };
const REST: UnitChartGroup = { count: 87, label: 'On time' };

async function mount(props: Partial<UUnitChart>, style = 'width: 120px'): Promise<UUnitChart> {
  const el = document.createElement('u-unit-chart');
  Object.assign(el, props);
  el.style.cssText = style;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

beforeEach(() => { Locale.set('en'); document.body.style.margin = '20px'; });
afterEach(() => { document.body.replaceChildren(); document.body.removeAttribute('style'); });

describe('u-unit-chart', () => {
  it('draws one mark for each unit, group after group in the order given', async () => {
    const el = await mount({ groups: [LATE, SOON, REST] });
    expect(marks(el)).toHaveLength(102);
    expect(tones(el).slice(0, 9)).toEqual(Array(9).fill('danger'));
    expect(tones(el).slice(9, 15)).toEqual(Array(6).fill('warning'));
    expect(tones(el)[15]).toBe('neutral');
    expect(more(el)).toBeNull();
  });

  it('lets one mark stand for several units, and never hides a group that has any', async () => {
    const el = await mount({ groups: [{ ...LATE, count: 90 }, { ...SOON, count: 3 }, { ...REST, count: 870 }], per: 10 });
    expect(tones(el).filter((t) => t === 'danger')).toHaveLength(9);
    expect(tones(el).filter((t) => t === 'warning')).toHaveLength(1);
    expect(tones(el).filter((t) => t === 'neutral')).toHaveLength(87);
  });

  it('stops at max-marks and writes what it did not draw as a count', async () => {
    const el = await mount({ groups: [LATE, SOON, REST], maxMarks: 40 });
    expect(marks(el)).toHaveLength(40);
    expect(tones(el).filter((t) => t === 'danger')).toHaveLength(9);
    expect(more(el)!.textContent).toBe('+62');
  });

  it('fills rows from the top by default, and from the floor of the host with flow="up"', async () => {
    const down = await mount({ groups: [LATE, SOON] });
    const up = await mount({ groups: [LATE, SOON], flow: 'up' }, 'width: 120px; height: 80px');
    // 15 marks of 8px + 2px gaps in 120px: 12 on the first row, 3 on the second
    expect(box(marks(down)[0]).top).toBeCloseTo(box(down).top, 0);
    expect(box(marks(down)[14]).top).toBeGreaterThan(box(marks(down)[0]).top);
    expect(box(marks(up)[0]).bottom).toBeCloseTo(box(up).bottom, 0);
    expect(box(marks(up)[14]).bottom).toBeLessThan(box(marks(up)[0]).bottom);
    expect(box(up).height).toBe(80);
  });

  it('paints each group in its tone, and a hollow group as an outline', async () => {
    const el = await mount({ groups: [LATE, { count: 2, tone: 'warning', hollow: true }, REST] });
    const paint = (m: HTMLElement) => getComputedStyle(m).backgroundColor;
    const [late, held, rest] = [marks(el)[0], marks(el)[9], marks(el)[11]];
    expect(paint(late)).not.toBe(paint(rest));
    expect(paint(held)).toBe('rgba(0, 0, 0, 0)');
    expect(parseFloat(getComputedStyle(held).borderTopWidth)).toBeGreaterThan(0);
    expect(getComputedStyle(held).borderTopColor).not.toBe(paint(rest));
    expect(box(held).width).toBe(box(late).width);
  });

  it('is an image named by the total and each labelled group, and follows the data', async () => {
    const el = await mount({ groups: [{ ...LATE, count: 1200 }, SOON, { count: 4 }] });
    expect(el.getAttribute('role')).toBe('img');
    expect(el.getAttribute('aria-label')).toBe('1,210, Overdue 1,200, Due in 3 days 6');
    expect(el.shadowRoot!.querySelector('[part="marks"]')!.getAttribute('aria-hidden')).toBe('true');
    el.groups = [SOON];
    await el.updateComplete;
    expect(el.getAttribute('aria-label')).toBe('6, Due in 3 days 6');
  });

  it('keeps a name the author gave, and draws nothing for no data', async () => {
    const el = document.createElement('u-unit-chart');
    el.setAttribute('aria-label', 'Orders waiting to ship');
    el.setAttribute('groups', JSON.stringify([{ count: 0, tone: 'danger' }, { count: -3 }]));
    document.body.append(el);
    await el.updateComplete;
    expect(el.getAttribute('aria-label')).toBe('Orders waiting to ship');
    expect(marks(el)).toHaveLength(0);
  });

  describe('selectable', () => {
    const NAMED: UnitChartGroup[] = [
      { count: 2, label: 'Ready', names: ['A1', 'A2'] },
      { count: 1, tone: 'warning', label: 'To look at', names: ['A3'] },
      { count: 3, label: 'Ready', names: ['A4', 'A5', 'A6'] },
    ];
    // 18 + 6 = 24 — 78px holds three to a row
    const pickable = async (more: Partial<UUnitChart> = {}) => {
      const el = await mount({ groups: NAMED, selectable: true, ...more }, 'width: 72px; --unit-chart-mark-size: 18px; --unit-chart-gap: 6px');
      const log: Array<[number, string | undefined]> = [];
      el.addEventListener('unit-select', (e) => log.push([e.detail.index, e.detail.name]));
      return { el, log };
    };

    it('picks by click and lets go on the second one; set from outside it stays silent', async () => {
      const { el, log } = await pickable();
      await userEvent.click(marks(el)[2]);
      expect(log).toEqual([[2, 'A3']]);
      await el.updateComplete;
      expect(marks(el).map((m) => m.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true', 'false', 'false', 'false']);
      await userEvent.click(marks(el)[2]);
      expect(log.at(-1)).toEqual([-1, undefined]);
      el.selected = 4;
      await el.updateComplete;
      expect(log).toHaveLength(2);
    });

    it('is one Tab stop, and the arrows go by mark and by row', async () => {
      const { el, log } = await pickable();
      expect(marks(el).map((m) => m.tabIndex)).toEqual([0, -1, -1, -1, -1, -1]);
      marks(el)[0].focus();
      await userEvent.keyboard('{ArrowRight}{ArrowDown}');
      expect(log).toEqual([[1, 'A2'], [4, 'A5']]);
      expect(el.shadowRoot!.activeElement).toBe(marks(el)[4]);
      await userEvent.keyboard('{ArrowDown}{End}{ArrowRight}{Home}{Enter}');
      expect(log.slice(2)).toEqual([[5, 'A6'], [0, 'A1'], [-1, undefined]]);
    });

    it('is a named listbox instead of an image, and reads a label once', async () => {
      const { el } = await pickable();
      expect(el.hasAttribute('role')).toBe(false);
      const list = el.shadowRoot!.querySelector('[role="listbox"]')!;
      expect(list.getAttribute('aria-label')).toBe('6, Ready 5, To look at 1');
      expect(marks(el)[2].getAttribute('aria-label')).toBe('A3, To look at');
      el.selectable = false;
      await el.updateComplete;
      expect([el.getAttribute('role'), el.getAttribute('aria-label')]).toEqual(['img', '6, Ready 5, To look at 1']);
      expect(marks(el)[0].hasAttribute('tabindex')).toBe(false);
    });

    it('has nothing to pick when a mark stands for several items', async () => {
      const { el, log } = await pickable({ per: 2 });
      expect(el.getAttribute('role')).toBe('img');
      await userEvent.click(marks(el)[0]);
      expect(log).toEqual([]);
    });
  });

  it('tells two hollow groups apart by their line', async () => {
    const el = await mount({ groups: [{ count: 1, hollow: true }, { count: 1, hollow: 'dashed' }, { count: 1 }] });
    expect(marks(el).map((m) => getComputedStyle(m).borderTopStyle)).toEqual(['solid', 'dashed', 'none']);
  });
});
