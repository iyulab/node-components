import { describe, it, expect, beforeEach } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import '../../src/components/textarea/UTextarea.js';
import type { MarkSelectDetail, TextMark, UTextarea } from '../../src/components/textarea/UTextarea.js';
import { expectPaintMode, forcedColors } from './forced-colors.js';

/** `u-textarea` marks: stretches of the text drawn behind it while it is being edited. */

const TEXT = 'Sales were 1,240 this month, up 12% from 1,107 the month before.';
const at = (word: string, more: Partial<TextMark> = {}, text = TEXT): TextMark =>
  ({ start: text.indexOf(word), end: text.indexOf(word) + word.length, key: word, ...more });

let el: UTextarea;
let got: MarkSelectDetail[];
const area = () => el.shadowRoot!.querySelector('textarea')!;
const drawn = () => [...el.shadowRoot!.querySelectorAll<HTMLElement>('.mark')];
const words = () => drawn().map(m => m.textContent);
const frames = async () => { await el.updateComplete; for (let i = 0; i < 3; i++) await new Promise(r => requestAnimationFrame(r)); };

async function mount(props: Partial<UTextarea>, width = '300px'): Promise<void> {
  el = Object.assign(document.createElement('u-textarea'), props) as UTextarea;
  el.style.setProperty('--u-textarea-display', 'block');
  el.style.width = width;
  got = [];
  el.addEventListener('mark-select', e => got.push(e.detail));
  document.body.append(el);
  await frames();
}

/** The middle of a drawn mark. A layer cannot check itself — the tests click there and ask the textarea where the caret went. */
function middle(index: number): { x: number; y: number } {
  const run = drawn()[index].getClientRects()[0];
  return { x: run.left + run.width / 2, y: run.top + run.height / 2 };
}

async function clickAt(x: number, y: number): Promise<void> {
  const frame = window.frameElement?.getBoundingClientRect();
  const scale = frame ? frame.width / window.innerWidth : 1;
  const point = { x: (frame?.left ?? 0) + x * scale, y: (frame?.top ?? 0) + y * scale, button: 'left', clickCount: 1 };
  await cdp().send('Input.dispatchMouseEvent' as never, { type: 'mousePressed', ...point } as never);
  await cdp().send('Input.dispatchMouseEvent' as never, { type: 'mouseReleased', ...point } as never);
  await frames();
}

beforeEach(() => { document.body.innerHTML = ''; document.body.style.margin = '8px'; window.scrollTo(0, 0); });

describe('u-textarea marks — drawn where the characters are', () => {
  const long = Array.from({ length: 14 }, (_, i) => `Line ${i} has the figure ${1000 + i * 37} and some words after it that wrap around.`).join('\n');
  const figures = Array.from({ length: 14 }, (_, i) => at(String(1000 + i * 37), {}, long));

  for (const [name, props, width] of [
    ['growing with the text', {}, '300px'],
    ['a fixed number of rows, scrolled', { maxRows: 5 }, '263.5px'],
    ['another size', { size: 'lg' }, '340px'],
  ] as const) {
    it(`${name}: a click in the middle of a mark puts the caret inside that word`, async () => {
      await mount({ value: long, marks: figures, ...props } as Partial<UTextarea>, width);
      for (const i of [0, 7, 13]) {
        el.selectMark(String(1000 + i * 37));
        await frames();
        const { x, y } = middle(i);
        await clickAt(x, y);
        const mark = figures[i];
        const caret = area().selectionStart;
        expect(caret, `mark ${i}`).toBeGreaterThan(mark.start);
        expect(caret, `mark ${i}`).toBeLessThan(mark.end);
      }
    });
  }

  it('breaks its lines where the field does, at any width', async () => {
    const text = Array.from({ length: 30 }, (_, i) => `the ${i % 3 ? 'plain' : 'longer'} words ran to ${1000 + i * 37}`).join(' and ') + ' and no more than that in all of it';
    const last = at(String(1000 + 29 * 37), {}, text);
    await mount({ value: text, marks: [last] });
    for (let width = 230; width < 400; width += 12.3) {
      el.style.width = `${width}px`;
      await frames();
      el.selectMark(last.key!);
      const { x, y } = middle(0);
      await clickAt(x, y);
      expect(area().selectionStart, `${width}px`).toBeGreaterThan(last.start);
      expect(area().selectionStart, `${width}px`).toBeLessThan(last.end);
    }
  });

  it('follows letter spacing and padding set from outside, and a change of width', async () => {
    const sheet = document.createElement('style');
    sheet.textContent = 'u-textarea::part(textarea) { letter-spacing: 2px; padding: 9px 15px; }';
    document.body.append(sheet);
    await mount({ value: long, marks: figures });
    el.style.width = '410px';
    await frames();
    const { x, y } = middle(9);
    await clickAt(x, y);
    expect(area().selectionStart).toBeGreaterThan(figures[9].start);
    expect(area().selectionStart).toBeLessThan(figures[9].end);
  });
});

describe('u-textarea marks — while the text changes', () => {
  it('typing before a mark moves it, typing inside takes it away, and a new list replaces them', async () => {
    await mount({ value: TEXT, marks: [at('1,240'), at('12%'), at('1,107')] });
    area().focus();
    area().setSelectionRange(0, 0);
    await userEvent.keyboard('Our ');
    await frames();
    expect(words()).toEqual(['1,240', '12%', '1,107']);
    const inside = el.value!.indexOf('12%') + 1;
    area().setSelectionRange(inside, inside);
    await userEvent.keyboard('9');
    await frames();
    expect(words()).toEqual(['1,240', '1,107']);
    el.marks = [at('192%', { tone: 'danger' }, el.value!)];
    await frames();
    expect(words()).toEqual(['192%']);
  });

  it('text and marks set together are taken together', async () => {
    await mount({ value: TEXT, marks: [at('1,240')] });
    el.value = 'Now 77.';
    el.marks = [{ start: 4, end: 6 }];
    await frames();
    expect(words()).toEqual(['77']);
  });

  it('ignores what does not fit: outside the text, empty, overlapping', async () => {
    await mount({ value: 'abcdef', marks: [{ start: 4, end: 99 }, { start: 2, end: 2 }, { start: 0, end: 3 }, { start: 1, end: 4 }, { start: 50, end: 60 }] });
    expect(words()).toEqual(['abc', 'd', 'ef']);
  });

  it('without marks nothing is added', async () => {
    await mount({ value: TEXT });
    expect(el.shadowRoot!.querySelector('.marks, .mark-status')).toBeNull();
  });
});

describe('u-textarea marks — choosing', () => {
  it('says which mark the caret entered and that it left, once each', async () => {
    await mount({ value: TEXT, marks: [at('1,240', { label: 'In the totals' }), at('12%', { tone: 'danger', label: 'Not in the totals' })] });
    await userEvent.click(area());
    const start = TEXT.indexOf('1,240');
    area().setSelectionRange(start - 1, start - 1);
    await frames();
    got.length = 0;
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    await frames();
    expect(got.map(d => d.key)).toEqual(['1,240']);
    expect(el.shadowRoot!.querySelector('[role=status]')!.textContent).toBe('In the totals');
    await userEvent.keyboard('{Home}');
    await frames();
    expect(got.map(d => d.key)).toEqual(['1,240', null]);
    expect(got[1].mark).toBeNull();
  });

  it('selectMark selects the words, focuses the field and scrolls to them, without an event', async () => {
    const text = `${'row\n'.repeat(40)}total 512`;
    await mount({ value: text, maxRows: 4, marks: [at('512', {}, text)] });
    expect(el.selectMark('512')).toBe(true);
    await frames();
    expect(text.slice(area().selectionStart, area().selectionEnd)).toBe('512');
    expect(el.shadowRoot!.activeElement).toBe(area());
    const box = area().getBoundingClientRect();
    const run = drawn()[0].getBoundingClientRect();
    expect(run.bottom).toBeLessThanOrEqual(box.bottom + 1);
    expect(run.top).toBeGreaterThanOrEqual(box.top - 1);
    expect(drawn()[0].hasAttribute('data-current')).toBe(true);
    expect(got).toEqual([]);
    expect(el.selectMark('nothing')).toBe(false);
  });

  it('selectMark with focus: false leaves the focus where it is', async () => {
    const button = document.createElement('button');
    document.body.append(button);
    await mount({ value: TEXT, marks: [at('12%')] });
    button.focus();
    el.selectMark('12%', { focus: false });
    await frames();
    expect(document.activeElement).toBe(button);
    expect(drawn()[0].hasAttribute('data-current')).toBe(true);
    expect(got).toEqual([]);
  });

  it('the chosen mark stays chosen when the app sends a new list with the same key', async () => {
    await mount({ value: TEXT, marks: [at('1,240'), at('12%')] });
    el.selectMark('12%');
    el.marks = [at('1,240'), at('12%', { tone: 'danger' })];
    await frames();
    expect(drawn().map(m => m.hasAttribute('data-current'))).toEqual([false, true]);
  });
});

describe('u-textarea marks — not by colour alone', () => {
  it('warning and danger are underlined, each its own way; every mark is in forced colours', async () => {
    const marks = [at('1,240'), at('12%', { tone: 'warning' }), at('1,107', { tone: 'danger' })];
    await mount({ value: TEXT, marks });
    const line = () => drawn().map(m => `${getComputedStyle(m).textDecorationLine} ${getComputedStyle(m).textDecorationStyle}`);
    expect(line()).toEqual(['none solid', 'underline dashed', 'underline wavy']);
    await forcedColors(true);
    try {
      expectPaintMode(true);
      expect(line()).toEqual(['underline solid', 'underline dashed', 'underline wavy']);
      expect(getComputedStyle(drawn()[0].parentElement!).color).toBe('rgba(0, 0, 0, 0)');
    } finally {
      await forcedColors(false);
    }
  });
});
