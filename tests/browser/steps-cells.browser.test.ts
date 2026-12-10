/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/steps/USteps.js';
import type { USteps, StepHighlightDetail } from '../../src/components/steps/USteps.js';
import { Locale } from '../../src/utilities/Locale.js';
import { axTree, axProp } from './ax.js';
import { forcedColors, expectPaintMode } from './forced-colors.js';
import { parkPointer } from './pointer.js';

/**
 * `u-steps appearance="cells"` — a cell per step: a small marker and the name, description lines under it. With
 * `interactive` the steps take focus and say which one is pointed at, so a picture beside them can show that part.
 * NEGATIVE: without `interactive` no step is focusable and nothing is announced; without `stack-below` the cells stay
 * in one row however narrow the element is.
 */
afterEach(async () => { document.body.replaceChildren(); Locale.set('en'); await forcedColors(false); });

async function mount(init: (el: USteps) => void = () => {}): Promise<USteps> {
  await parkPointer();
  const el = document.createElement('u-steps') as USteps;
  el.setAttribute('appearance', 'cells');
  el.style.width = '380px';
  el.items = [
    { label: 'Intake', description: ['9/25', 'Kim · intake'] },
    { label: 'Proof', description: ['none', 'no proof on this order'], status: 'skipped' },
    { label: 'Plate', description: ['9/30 – 10/2', { text: '4 days behind plan', tone: 'danger' }] },
    { label: 'Ship', description: ['day 2 · since 10/21', 'usually 2 days'], tone: 'warning' },
    { label: 'Settle' },
  ];
  el.current = 3;
  init(el);
  const before = document.createElement('button');
  before.textContent = 'before';
  document.body.append(before, el);
  await el.updateComplete;
  return el;
}

const steps = (el: USteps) => [...el.shadowRoot!.querySelectorAll<HTMLElement>('.step')];
const focused = (el: USteps) => steps(el).indexOf(el.shadowRoot!.activeElement as HTMLElement);

describe('u-steps cells', () => {
  it('gives every step an equal cell, wraps a long line inside it and marks the current cell with a rule on top', async () => {
    const el = await mount();
    const boxes = steps(el).map((s) => s.getBoundingClientRect());
    const widths = boxes.map((b) => Math.round(b.width));
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
    expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBe(1);
    // Two description lines stand as two rows, and nothing is cut: every line's text fits its own box.
    const lines = [...steps(el)[2].querySelectorAll<HTMLElement>('.description')];
    expect(lines.length).toBe(2);
    expect(lines[1].getBoundingClientRect().top).toBeGreaterThanOrEqual(lines[0].getBoundingClientRect().bottom - 1);
    for (const line of el.shadowRoot!.querySelectorAll<HTMLElement>('.description')) {
      expect(line.scrollWidth, line.textContent ?? '').toBeLessThanOrEqual(line.clientWidth + 1);
      expect(getComputedStyle(line).textOverflow).toBe('clip');
    }
    // The rule is a border (it survives forced colours), on the current cell only.
    const rule = (i: number) => getComputedStyle(steps(el)[i]).borderBlockStartColor;
    expect(getComputedStyle(steps(el)[3]).borderBlockStartWidth).toBe('2px');
    expect(rule(3)).not.toBe(rule(0));
    expect(steps(el)[3].getAttribute('aria-current')).toBe('step');
  });

  it('colours a toned line and the current marker, strikes a skipped name through', async () => {
    const el = await mount();
    const color = (n: Element) => getComputedStyle(n).color;
    const [plain, toned] = [...steps(el)[2].querySelectorAll('.description')];
    expect(color(toned)).not.toBe(color(plain));
    const marker = (i: number) => getComputedStyle(steps(el)[i].querySelector('.marker')!).borderTopColor;
    expect(marker(3)).not.toBe(marker(0));
    expect(getComputedStyle(steps(el)[1].querySelector('.title')!).textDecorationLine).toBe('line-through');
    expect(steps(el)[1].querySelector('.sr-only')?.textContent).toBe('Skipped');
  });

  it('interactive: Tab stops once on the current step, arrows move, and the pointed step is announced', async () => {
    const el = await mount((e) => { e.interactive = true; });
    const seen: (number | null)[] = [];
    el.addEventListener('step-highlight', (e) => seen.push((e as CustomEvent<StepHighlightDetail>).detail.index));
    document.querySelector('button')!.focus();
    await userEvent.tab();
    expect(focused(el)).toBe(3);
    await userEvent.keyboard('{ArrowLeft}');
    expect(focused(el)).toBe(2);
    await userEvent.keyboard('{Home}');
    expect(focused(el)).toBe(0);
    await userEvent.keyboard('{End}{ArrowRight}');
    expect(focused(el)).toBe(4);
    // Leaving and coming back lands on the step it left, and that is the only tab stop.
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(document.querySelector('button'));
    expect(steps(el).filter((s) => s.tabIndex === 0).length).toBe(1);
    await userEvent.tab();
    expect(focused(el)).toBe(4);
    expect(seen).toEqual([3, null, 2, null, 0, null, 4, null, 4]);

    // What assistive technology gets: the focused node is the list item, named by the step, and it is the current one's sibling.
    const items = (await axTree()).filter((n) => !n.ignored && n.role?.value === 'listitem');
    expect(items.length).toBe(5);
    expect(items.filter((n) => axProp(n, 'focused') === true).length).toBe(1);
    expect(items.filter((n) => axProp(n, 'focusable') === true).length).toBe(5);
  });

  it('interactive: the tab stop survives a consumer that hands over a fresh items array on every highlight', async () => {
    const el = await mount((e) => { e.interactive = true; });
    // What a template does: its handler changes state, it renders again, and `.items=${list.map(...)}` is a new array.
    el.addEventListener('step-highlight', () => { el.items = el.items.map((item) => ({ ...item })); });
    document.querySelector('button')!.focus();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    await el.updateComplete;
    expect(focused(el)).toBe(1);
    expect(steps(el).findIndex((s) => s.tabIndex === 0)).toBe(1);
  });

  it('interactive: with no current step, Tab lands on the last step passed', async () => {
    const el = await mount((e) => { e.interactive = true; e.current = undefined; e.items = e.items.map((item) => ({ ...item, status: 'complete' as const })); });
    document.querySelector('button')!.focus();
    await userEvent.tab();
    expect(focused(el)).toBe(4);
  });

  it('forced colours: the rule stands on the current cell only, in a row and in a list', async () => {
    await forcedColors(true);
    expectPaintMode(true);
    const probe = document.createElement('div');
    probe.style.cssText = 'background: Canvas; color: CanvasText';
    document.body.append(probe);
    const canvas = getComputedStyle(probe).backgroundColor, ink = getComputedStyle(probe).color;
    const el = await mount();
    const top = (i: number) => getComputedStyle(steps(el)[i]).borderBlockStartColor;
    expect([top(0), top(1), top(4)]).toEqual([canvas, canvas, canvas]);
    expect(top(3)).toBe(ink);
    el.stackBelow = 480;
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 60));
    const start = (i: number) => getComputedStyle(steps(el)[i]).borderInlineStartColor;
    expect([start(0), start(4)]).toEqual([canvas, canvas]);
    expect(start(3)).toBe(ink);
  });

  it('interactive: the pointer announces the step it is over and its leaving', async () => {
    const el = await mount((e) => { e.interactive = true; });
    const seen: (number | null)[] = [];
    el.addEventListener('step-highlight', (e) => seen.push((e as CustomEvent<StepHighlightDetail>).detail.index));
    await userEvent.hover(steps(el)[1]);
    await userEvent.unhover(steps(el)[1]);
    expect(seen).toEqual([1, null]);
  });

  it('NEGATIVE — without interactive no step takes focus and nothing is announced', async () => {
    const el = await mount();
    let fired = 0;
    el.addEventListener('step-highlight', () => fired++);
    expect(steps(el).every((s) => !s.hasAttribute('tabindex'))).toBe(true);
    document.querySelector('button')!.focus();
    await userEvent.tab();
    expect(el.shadowRoot!.activeElement).toBeNull();
    await userEvent.hover(steps(el)[1]);
    expect(fired).toBe(0);
  });

  it('stack-below turns the cells into a list when the element is narrower than it, and back', async () => {
    const el = await mount((e) => { e.stackBelow = 480; });
    await new Promise((r) => setTimeout(r, 60));
    let boxes = steps(el).map((s) => s.getBoundingClientRect());
    expect(new Set(boxes.map((b) => Math.round(b.left))).size).toBe(1);
    expect(boxes.every((b, i) => i === 0 || b.top >= boxes[i - 1].bottom - 1)).toBe(true);
    // The name and its lines share a row: the first line starts beside the name, not under it.
    const title = steps(el)[0].querySelector('.title')!.getBoundingClientRect();
    const line = steps(el)[0].querySelector('.description')!.getBoundingClientRect();
    expect(line.left).toBeGreaterThanOrEqual(title.right - 1);
    expect(Math.abs(line.top - title.top)).toBeLessThan(6);

    el.style.width = '700px';
    await new Promise((r) => setTimeout(r, 60));
    boxes = steps(el).map((s) => s.getBoundingClientRect());
    expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBe(1);
  });

  it('NEGATIVE — without stack-below a narrow element keeps one row', async () => {
    const el = await mount();
    await new Promise((r) => setTimeout(r, 60));
    expect(new Set(steps(el).map((s) => Math.round(s.getBoundingClientRect().top))).size).toBe(1);
  });
});
