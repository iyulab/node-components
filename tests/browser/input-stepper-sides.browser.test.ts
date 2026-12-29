import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/input/UInput.js';
import type { UInput } from '../../src/components/input/UInput.js';
import { pressTab } from './tab.js';
import { Locale } from '../../src/utilities/Locale.js';

async function mount(props: Partial<UInput> = {}, host: HTMLElement = document.body): Promise<UInput> {
  const el = document.createElement('u-input');
  Object.assign(el, { type: 'number', stepper: 'sides', label: 'Good', value: '5', ...props });
  host.append(el);
  await el.updateComplete;
  return el;
}
const button = (el: UInput, name: 'decrement' | 'increment') => el.shadowRoot!.querySelector<HTMLButtonElement>(`[part="${name}"]`)!;
const field = (el: UInput) => el.shadowRoot!.querySelector<HTMLInputElement>('[part="input"]')!;
const inner = (el: UInput) => el.shadowRoot!.activeElement;

/** A press as a finger makes it: the pointer says «touch», and the browser may move focus on mousedown. */
function tap(el: HTMLElement) {
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, pointerType: 'touch' }));
  if (el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true, cancelable: true }))) el.focus();
  el.dispatchEvent(new PointerEvent('click', { bubbles: true, composed: true, pointerType: 'touch', detail: 1 }));
}

beforeEach(() => { Locale.set('en'); document.body.style.margin = '20px'; });
afterEach(() => { document.body.replaceChildren(); document.body.removeAttribute('style'); });

describe('u-input stepper="sides"', () => {
  it('puts a button on each side of a centred number, as tall as the field', async () => {
    const el = await mount();
    el.style.setProperty('--u-target-size', '56px');
    const box = el.shadowRoot!.querySelector('.container')!.getBoundingClientRect();
    const minus = button(el, 'decrement').getBoundingClientRect();
    const plus = button(el, 'increment').getBoundingClientRect();
    const text = field(el).getBoundingClientRect();
    expect(box.height).toBeCloseTo(56, 0);
    expect(minus.width).toBeGreaterThanOrEqual(56);
    expect(minus.height).toBeGreaterThanOrEqual(54);
    expect(minus.right).toBeLessThanOrEqual(text.left + 0.5);
    expect(text.right).toBeLessThanOrEqual(plus.left + 0.5);
    expect(getComputedStyle(field(el)).textAlign).toBe('center');
    expect(el.shadowRoot!.querySelectorAll('.stepper-btn:not([hidden])')).toHaveLength(0);
  });

  it('keeps the height of the default field', async () => {
    const sides = await mount();
    const end = await mount({ stepper: 'end' });
    const height = (el: UInput) => el.shadowRoot!.querySelector('.container')!.getBoundingClientRect().height;
    expect(height(sides)).toBeCloseTo(height(end), 1);
  });

  it('fits a phone column with a large number', async () => {
    const column = document.createElement('div');
    column.style.cssText = 'display:grid;width:300px';
    document.body.append(column);
    const sheet = document.createElement('style');
    sheet.textContent = 'u-input::part(input) { font-size: 26px }';
    column.append(sheet);
    const el = await mount({}, column);
    expect(el.getBoundingClientRect().width).toBeLessThanOrEqual(300);
  });

  it('steps with real clicks, telling input and change once each', async () => {
    const el = await mount();
    const seen: string[] = [];
    for (const type of ['input', 'change']) el.addEventListener(type, () => seen.push(`${type} ${el.value}`));
    await userEvent.click(button(el, 'increment'));
    await userEvent.click(button(el, 'decrement'));
    expect(seen).toEqual(['input 6', 'change 6', 'input 5', 'change 5']);
  });

  it('names each button after the field', async () => {
    const el = await mount();
    expect(button(el, 'increment').getAttribute('aria-label')).toBe('Increase value, Good');
    expect(button(el, 'decrement').getAttribute('aria-label')).toBe('Decrease value, Good');
  });

  it('marks the button that can go no further, and pressing it says nothing', async () => {
    const el = await mount({ value: '0', min: '0' });
    let changes = 0;
    el.addEventListener('change', () => changes++);
    expect(button(el, 'decrement').getAttribute('aria-disabled')).toBe('true');
    expect(button(el, 'increment').hasAttribute('aria-disabled')).toBe(false);
    await userEvent.click(button(el, 'decrement'), { force: true });
    expect(el.value).toBe('0');
    expect(changes).toBe(0);
  });

  it('chooses the whole number on the way in, by Tab and by click', async () => {
    const before = document.createElement('button');
    before.textContent = 'before';
    document.body.append(before);
    const el = await mount({ value: '480' });
    const selected = () => field(el).value.slice(field(el).selectionStart!, field(el).selectionEnd!);
    await userEvent.click(field(el));
    expect(selected()).toBe('480');
    await userEvent.keyboard('12');
    expect(el.value).toBe('12');
    // a second click inside puts the caret where it was clicked
    await userEvent.click(field(el));
    expect(selected()).toBe('');
    before.focus();
    await pressTab();
    await pressTab();
    expect(inner(el)).toBe(field(el));
    expect(selected()).toBe('12');
  });

  it('keeps the whole number chosen after a step, so the number typed next replaces it', async () => {
    const el = await mount({ value: '400' });
    await userEvent.click(field(el));
    await userEvent.keyboard('{ArrowDown}');
    await el.updateComplete;
    await userEvent.keyboard('30');
    expect(el.value).toBe('30');
    await userEvent.click(button(el, 'increment'));
    await el.updateComplete;
    await userEvent.keyboard('7');
    expect(el.value).toBe('7');
  });

  it('leaves focus on the button pressed from the keyboard, so Enter repeats instead of submitting', async () => {
    const form = document.createElement('form');
    let submitted = 0;
    form.addEventListener('submit', (e) => { e.preventDefault(); submitted++; });
    document.body.append(form);
    const el = await mount({}, form);
    button(el, 'increment').focus();
    await userEvent.keyboard('{Enter}{Enter}');
    await new Promise((r) => setTimeout(r, 30));
    expect(el.value).toBe('7');
    expect(inner(el)).toBe(button(el, 'increment'));
    expect(submitted).toBe(0);
    expect(el.shadowRoot!.querySelector('[aria-live]')!.textContent).toBe('7');
  });

  it('is empty of buttons when it cannot be edited', async () => {
    const el = await mount({ readonly: true });
    expect(button(el, 'increment')).toBeNull();
    el.readonly = false;
    el.disabled = true;
    await el.updateComplete;
    expect(button(el, 'increment')).toBeNull();
  });
});

describe('u-input type="number" steps, both layouts', () => {
  it.each(['end', 'sides'] as const)('%s: a finger on the button does not open the keyboard', async (stepper) => {
    const el = await mount({ stepper });
    const plus = el.shadowRoot!.querySelector<HTMLElement>(stepper === 'sides' ? '[part="increment"]' : '.stepper-btn[name="plus"]')!;
    tap(plus);
    await el.updateComplete;
    expect(el.value).toBe('6');
    expect(inner(el)).not.toBe(field(el));
    expect(el.shadowRoot!.querySelector('[aria-live]')!.textContent).toBe('6');
  });

  it('sides: a finger on the button leaves an open keyboard open', async () => {
    const el = await mount();
    field(el).focus();
    tap(button(el, 'increment'));
    expect(inner(el)).toBe(field(el));
  });

  it('steps by ten with Shift, stopping at the bound', async () => {
    const el = await mount({ stepper: 'end', value: '3', step: 5, min: '0', max: '100' });
    field(el).focus();
    await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}');
    expect(el.value).toBe('50');
    await userEvent.keyboard('{ArrowDown}');
    expect(el.value).toBe('45');
    await userEvent.keyboard('{Shift>}{ArrowUp}{ArrowUp}{/Shift}');
    expect(el.value).toBe('100');
  });
});
