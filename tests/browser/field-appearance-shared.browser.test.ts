import { afterEach, describe, expect, it } from 'vitest';
import '../../src/components/input/UInput.js';
import '../../src/components/select/USelect.js';
import '../../src/components/textarea/UTextarea.js';

/**
 * `appearance` draws the same box on every text-like field, so fields side by side line up. The three share one sheet; what is
 * allowed to differ is said here.
 */
afterEach(() => document.body.replaceChildren());

const SAME = ['borderTopWidth', 'borderInlineStartWidth', 'borderBottomWidth', 'borderBottomStyle', 'borderBottomColor', 'backgroundColor',
  'borderTopLeftRadius', 'borderBottomLeftRadius', 'paddingInlineStart'] as const;

async function boxes(html: string) {
  document.body.innerHTML = html;
  const fields = [...document.body.children] as Array<HTMLElement & { updateComplete: Promise<unknown> }>;
  for (const f of fields) await f.updateComplete;
  return fields.map((f) => f.shadowRoot!.querySelector<HTMLElement>('.container')!);
}

describe('appearance — one box for u-input, u-select and u-textarea', () => {
  for (const appearance of ['soft', 'underlined', 'plain']) {
    for (const state of ['', ' readonly', ' disabled', ' invalid']) {
      it(`${appearance}${state}`, async () => {
        const [input, ...others] = await boxes(['u-input', 'u-select', 'u-textarea'].map((t) => `<${t} appearance="${appearance}"${state}></${t}>`).join(''));
        const want = getComputedStyle(input);
        for (const box of others) {
          const got = getComputedStyle(box);
          for (const prop of SAME) expect(got[prop], `${(box.getRootNode() as ShadowRoot).host.localName} ${prop}`).toBe(want[prop]);
        }
      });
    }
  }

  it('🔴a plain select is as tall as a plain input — its chevron keeps the room it is pressed in', async () => {
    const [input, select] = await boxes('<u-input appearance="plain"></u-input><u-select appearance="plain"></u-select>');
    expect(getComputedStyle(select).paddingBlockStart).toBe(getComputedStyle(input).paddingBlockStart);
    expect(parseFloat(getComputedStyle(select).paddingBlockStart)).toBeGreaterThan(0);
  });

  it('⚪a plain textarea has no icon to make room for', async () => {
    const [area] = await boxes('<u-textarea appearance="plain"></u-textarea>');
    expect(getComputedStyle(area).paddingBlockStart).toBe('0px');
  });
});
