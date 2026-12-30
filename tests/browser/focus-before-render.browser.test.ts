import { afterEach, describe, expect, it } from 'vitest';
import '../../src/index.js';
import { isFocusCandidate } from '../../src/utilities/elements.js';

/**
 * `focus()` 는 네이티브 요소처럼 «부른 그 자리에서» 듣는다 — 방금 만든 요소와 방금 켠 요소에서도.
 * 안쪽 컨트롤은 렌더가 만들고 렌더는 마이크로태스크 뒤라, 종전에는 오류 없이 아무 일도 하지 않았다.
 */
const OPTIONS = '<u-option value="a">A</u-option><u-option value="b">B</u-option>';
const MARKUP: Record<string, string> = {
  'u-button': '<u-button>Save</u-button>',
  'u-icon-button': '<u-icon-button name="x" aria-label="Close"></u-icon-button>',
  'u-copy-button': '<u-copy-button value="x"></u-copy-button>',
  'u-breadcrumb-item': '<u-breadcrumb-item href="#x">Home</u-breadcrumb-item>',
  'u-scan-field': '<u-scan-field label="Scan"></u-scan-field>',
  'u-input': '<u-input label="Name"></u-input>',
  'u-input number': '<u-input type="number" stepper="sides" label="Qty"></u-input>',
  'u-textarea': '<u-textarea label="Note"></u-textarea>',
  'u-checkbox': '<u-checkbox>Agree</u-checkbox>',
  'u-switch': '<u-switch>On</u-switch>',
  'u-slider': '<u-slider label="Volume"></u-slider>',
  'u-rating': '<u-rating label="Stars"></u-rating>',
  'u-select': `<u-select label="Pick">${OPTIONS}</u-select>`,
  'u-select searchable': `<u-select searchable label="Pick">${OPTIONS}</u-select>`,
  'u-date-picker': '<u-date-picker label="Day"></u-date-picker>',
  'u-date-range-picker': '<u-date-range-picker label="Days"></u-date-range-picker>',
  'u-file-input': '<u-file-input label="File"></u-file-input>',
  'u-radio': `<u-radio label="One">${OPTIONS}</u-radio>`,
  'u-chip-group': '<u-chip-group label="Tags"><u-chip value="a">A</u-chip><u-chip value="b">B</u-chip></u-chip-group>',
  'u-field': '<u-field label="Plain"><input></u-field>',
  'u-field u-input': '<u-field label="Ours"><u-input></u-input></u-field>',
  'u-file-browser': '<u-file-browser></u-file-browser>',
};

afterEach(() => { document.body.replaceChildren(); });

const make = (html: string): HTMLElement => {
  const t = document.createElement('template');
  t.innerHTML = html;
  const el = document.importNode(t.content, true).firstElementChild as HTMLElement;
  document.body.append(el);
  return el;
};

describe('focus() before the first render', () => {
  for (const [name, html] of Object.entries(MARKUP)) {
    it(`${name} — 붙인 바로 다음 줄에서 초점을 받고, 그대로 지닌다`, async () => {
      const el = make(html);
      el.focus();
      expect(el.matches(':focus-within'), '부른 그 자리').toBe(true);
      await new Promise((r) => setTimeout(r, 50));
      expect(el.matches(':focus-within'), '그려진 뒤').toBe(true);
    });
  }

  it('방금 켠 요소도 그 자리에서 받는다', async () => {
    for (const html of ['<u-button disabled>Save</u-button>', '<u-input disabled></u-input>', `<u-select disabled>${OPTIONS}</u-select>`]) {
      const el = make(html) as HTMLElement & { disabled: boolean; updateComplete: Promise<unknown> };
      await el.updateComplete;
      await new Promise((r) => setTimeout(r, 20));
      el.disabled = false;
      el.focus();
      expect(el.matches(':focus-within'), html).toBe(true);
    }
  });

  it('NEGATIVE — 꺼진 요소와 문서 밖의 요소는 초점을 받지 않는다', () => {
    const off = make('<u-button disabled>Save</u-button>');
    off.focus();
    expect(document.activeElement).toBe(document.body);
    for (const tag of new Set(Object.keys(MARKUP).map((k) => k.split(' ')[0]))) {
      const loose = document.createElement(tag) as HTMLElement & { hasUpdated: boolean };
      loose.focus();
      expect(document.activeElement).toBe(document.body);
      expect(loose.hasUpdated, `${tag} — 붙기 전에 그리지 않는다`).toBe(false);
    }
  });

  it('NEGATIVE — 초점을 안으로 넘기지 않는 요소는 초기 초점 후보가 되지 않는다', async () => {
    const plain = make('<u-badge>3</u-badge>');
    const button = make('<u-button>Save</u-button>');
    await new Promise((r) => setTimeout(r, 20));
    expect(isFocusCandidate(plain)).toBe(false);
    expect(isFocusCandidate(button)).toBe(true);
  });
});
