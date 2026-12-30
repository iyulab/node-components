import { afterEach, describe, expect, it } from 'vitest';
import '../../src/index.js';

/** 꺼진 폼 요소는 한 번만 흐려진다 — 안에 그린 것이 또 흐려지면 곱해져서 테두리와 글이 사라진다. */
const OPTIONS = '<u-option value="a">Alpha</u-option><u-option value="b">Beta</u-option>';
const CONTROLS: [string, string, number][] = [
  ['u-input', '<u-input label="L" value="text" clearable disabled></u-input>', 0.5],
  ['u-input number', '<u-input label="L" type="number" value="3" disabled></u-input>', 0.5],
  ['u-textarea', '<u-textarea label="L" value="text" disabled></u-textarea>', 0.5],
  ['u-select', `<u-select label="L" value="a" disabled>${OPTIONS}</u-select>`, 0.5],
  ['u-radio', `<u-radio label="L" value="a" disabled>${OPTIONS}</u-radio>`, 0.6],
  ['u-radio button', `<u-radio label="L" type="button" value="a" disabled>${OPTIONS}</u-radio>`, 0.6],
  ['u-chip-group', '<u-chip-group label="L" disabled><u-chip value="a">Alpha</u-chip></u-chip-group>', 0.5],
  ['u-slider', '<u-slider label="L" value="30" disabled></u-slider>', 0.5],
  ['u-rating', '<u-rating label="L" value="3" disabled></u-rating>', 0.5],
  ['u-file-input', '<u-file-input label="L" disabled></u-file-input>', 0.5],
  ['u-date-picker', '<u-date-picker label="L" value="2026-01-05" disabled></u-date-picker>', 0.5],
  ['u-date-range-picker', '<u-date-range-picker label="L" disabled></u-date-range-picker>', 0.5],
  ['u-checkbox', '<u-checkbox disabled>Text</u-checkbox>', 0.6],
  ['u-switch', '<u-switch disabled>Text</u-switch>', 0.6],
];

/** 보이는 잎마다 뿌리까지의 `opacity` 곱. */
function fades(root: Element): Map<string, number> {
  const out = new Map<string, number>();
  const walk = (el: Element, above: number, path: string): void => {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return;
    const now = above * Number(style.opacity);
    const at = `${path}>${el.localName}${el.classList.length ? `.${[...el.classList].join('.')}` : ''}`;
    const kids = el instanceof HTMLSlotElement && el.assignedElements().length ? el.assignedElements() : [...(el.shadowRoot ?? el).children];
    if (!kids.length) out.set(at, Math.round(now * 1000) / 1000);
    for (const kid of kids) walk(kid, now, at);
  };
  walk(root, 1, '');
  return out;
}

async function show(markup: string): Promise<Element> {
  document.body.innerHTML = markup;
  await new Promise((r) => setTimeout(r, 400));
  return document.body.firstElementChild!;
}
const off = (el: Element, want: number) => [...fades(el)].filter(([, f]) => f !== want);

describe('a disabled control fades once', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it.each(CONTROLS)('%s', async (_name, markup, want) => {
    const el = await show(markup);
    expect(fades(el).size).toBeGreaterThan(0);
    expect(off(el, want)).toEqual([]);
  });

  it('inside a disabled fieldset, and in a disabled u-field', async () => {
    expect(off(await show('<fieldset disabled><u-input label="L" value="x"></u-input></fieldset>'), 0.5)).toEqual([]);
    expect(off(await show('<u-field label="L" disabled><u-input value="x" disabled></u-input></u-field>'), 0.6)).toEqual([]);
  });

  it('leaves the words of a disabled option that say why at full strength', async () => {
    const el = await show('<u-radio label="L" type="card"><u-option value="a">A</u-option><u-option value="b" disabled>B<span slot="description">Approved it</span><i slot="suffix">Records</i></u-option></u-radio>');
    const by = [...fades(el.querySelector('u-option[disabled]')!)].map(([path, fade]) => [path.split('>').pop(), fade]);
    expect(Object.fromEntries(by)).toMatchObject({ span: 1, i: 1, slot: 0.5, 'span.radio-marker': 0.5 });
  });

  it('NEGATIVE: one option disabled in a live group still fades, and only it', async () => {
    const el = await show('<u-radio label="L"><u-option value="a">A</u-option><u-option value="b" disabled>B</u-option></u-radio>');
    expect([...el.querySelectorAll('u-option')].map((o) => [...new Set(fades(o).values())])).toEqual([[1], [0.5]]);
  });
});
