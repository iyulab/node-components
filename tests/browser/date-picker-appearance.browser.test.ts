import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/date-picker/UDatePicker.js';
import '../../src/components/date-range-picker/UDateRangePicker.js';
import '../../src/components/input/UInput.js';

/**
 * 날짜 피커의 `appearance` — `u-input` 과 같은 외형 넷. `plain` 은 상자 없이 글자처럼 서서 이동 묶음 가운데에 얹는다.
 * 같은 시트를 쓰므로 같은 외형이면 상자의 계산값이 `u-input` 과 같아야 한다.
 */
afterEach(() => document.body.replaceChildren());

const box = (el: Element) => getComputedStyle(el.shadowRoot!.querySelector('.container')!);

async function mount(html: string) {
  document.body.innerHTML = `<button id="before">before</button>${html}`;
  await customElements.whenDefined('u-date-picker');
  await (document.body.lastElementChild as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
  return document.body.lastElementChild as HTMLElement;
}

describe('date pickers — appearance', () => {
  for (const tag of ['u-date-picker', 'u-date-range-picker']) {
    it(`${tag} plain draws no box and still shows focus`, async () => {
      const el = await mount(`<${tag} appearance="plain"></${tag}>`);
      const s = box(el);
      expect(s.borderTopWidth).toBe('0px');
      expect(s.backgroundColor).toBe('rgba(0, 0, 0, 0)');
      expect(s.paddingInlineStart).toBe('0px');
      (document.getElementById('before') as HTMLButtonElement).focus();
      await userEvent.keyboard('{Tab}');
      expect(box(el).outlineStyle).toBe('solid');
    });

    it(`${tag} defaults to the outlined box`, async () => {
      const el = await mount(`<${tag}></${tag}>`);
      expect(el.getAttribute('appearance')).toBe('outlined');
      expect(box(el).borderTopWidth).toBe('1px');
    });

    it(`${tag} soft and underlined match u-input`, async () => {
      for (const appearance of ['soft', 'underlined']) {
        document.body.innerHTML = `<u-input appearance="${appearance}"></u-input><${tag} appearance="${appearance}"></${tag}>`;
        const [input, picker] = [...document.body.children] as Array<HTMLElement & { updateComplete: Promise<unknown> }>;
        await input.updateComplete;
        await picker.updateComplete;
        const [a, b] = [box(input), box(picker)];
        for (const prop of ['borderTopWidth', 'borderBottomWidth', 'borderBottomStyle', 'backgroundColor', 'borderTopLeftRadius'] as const) {
          expect(b[prop], `${appearance} ${prop}`).toBe(a[prop]);
        }
      }
    });
  }
});
