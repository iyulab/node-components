import { describe, it, expect, beforeEach } from 'vitest';
import '../../src/components/textarea/UTextarea.js';
import type { UTextarea } from '../../src/components/textarea/UTextarea.js';

/** `u-textarea resize="auto"` — the height follows the text when the width changes, not only when the text does. */

const TEXT = 'The line wraps where the field is narrow, and every line of it has to stay in sight. '.repeat(6);
const box = (el: UTextarea) => el.shadowRoot!.querySelector('textarea')!;
const settle = () => new Promise(r => setTimeout(r, 120));

async function mount(props: Partial<UTextarea> = {}): Promise<{ frame: HTMLElement; el: UTextarea }> {
  const frame = document.createElement('div');
  frame.style.cssText = 'width:390px;--u-textarea-display:block';
  const el = Object.assign(document.createElement('u-textarea'), { value: TEXT, ...props });
  frame.append(el);
  document.body.replaceChildren(frame);
  await el.updateComplete;
  await settle();
  // The text is several lines — the first measurement has been made once the box is taller than one.
  if (el.resize === 'auto') await expect.poll(() => box(el).clientHeight).toBeGreaterThan(30);
  return { frame, el };
}

beforeEach(() => document.body.replaceChildren());

describe('u-textarea — a change of width', () => {
  it('shows all of the text after it narrows, and gives the height back after it widens', async () => {
    const { frame, el } = await mount();
    const before = box(el).clientHeight;
    frame.style.width = '200px';
    await expect.poll(() => box(el).clientHeight).toBeGreaterThan(before);
    expect(box(el).scrollHeight).toBe(box(el).clientHeight);
    frame.style.width = '390px';
    await expect.poll(() => box(el).clientHeight).toBe(before);
  });

  it('is measured when it comes into sight, and after it moves in the document', async () => {
    const { frame, el } = await mount();
    const shown = box(el).clientHeight;
    frame.style.display = 'none';
    el.value = '';
    await settle();
    el.value = TEXT;
    await settle();
    frame.style.display = '';
    await expect.poll(() => box(el).clientHeight).toBe(shown);
    const other = document.createElement('div');
    other.style.cssText = 'width:200px;--u-textarea-display:block';
    document.body.append(other);
    other.append(el);
    await expect.poll(() => box(el).clientHeight).toBeGreaterThan(shown);
    expect(box(el).scrollHeight).toBe(box(el).clientHeight);
  });

  it('scrolls past max-rows, and leaves alone a height the person drags', async () => {
    const { frame, el } = await mount({ maxRows: 3 });
    const three = box(el).clientHeight;
    frame.style.width = '200px';
    await settle();
    expect([box(el).clientHeight, getComputedStyle(box(el)).overflowY]).toEqual([three, 'auto']);

    const dragged = await mount({ resize: 'vertical' });
    box(dragged.el).style.height = '77px';
    dragged.frame.style.width = '200px';
    await settle();
    expect(box(dragged.el).style.height).toBe('77px');
  });

  it('settles: no resize loop is reported to the page', async () => {
    const errors: string[] = [];
    const listen = (e: ErrorEvent) => { errors.push(e.message); };
    window.addEventListener('error', listen);
    const { frame } = await mount({ maxRows: 4 });
    for (const w of [300, 200, 260, 390]) { frame.style.width = `${w}px`; await settle(); }
    window.removeEventListener('error', listen);
    expect(errors).toEqual([]);
  });
});
