import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/index.js';
import { axTree } from './ax.js';

/**
 * A `<label>` in the page names a form control. The browser gives that name to the host only; what takes the focus is the
 * control inside, and it was read by its placeholder — or by nothing. Read from Chromium's accessibility tree.
 */
let host: HTMLElement;
afterEach(() => host?.remove());

async function mount(html: string): Promise<void> {
  host = document.body.appendChild(document.createElement('div'));
  host.innerHTML = html;
  await new Promise((r) => setTimeout(r, 150));
}
const names = async (role: RegExp) =>
  (await axTree()).filter((n) => !n.ignored && role.test(n.role?.value ?? '')).map((n) => n.name?.value ?? '');

describe('a <label> outside the control names it', () => {
  for (const [tag, role] of [
    ['u-input', /^textbox$/], ['u-textarea', /^textbox$/], ['u-date-picker', /^(combobox|textbox)$/],
    ['u-select', /^combobox$/], ['u-slider', /^slider$/], ['u-checkbox', /^checkbox$/], ['u-switch', /^switch$/],
  ] as const) {
    it(`${tag} by for=`, async () => {
      await mount(`<label for="c">Due date</label><${tag} id="c"></${tag}>`);
      expect(await names(role)).toEqual(['Due date']);
    });
  }

  it('by wrapping, without the control’s own content', async () => {
    await mount('<label>Size <u-select><u-option value="s">Small</u-option></u-select> in cm</label>');
    expect(await names(/^combobox$/)).toEqual(['Size in cm']);
  });

  it('follows a label added or changed later once the control takes the focus', async () => {
    await mount('<u-input id="c"></u-input><button>x</button>');
    host.insertAdjacentHTML('afterbegin', '<label for="c">Later</label>');
    await userEvent.click(host.querySelector('u-input')!);
    await new Promise((r) => setTimeout(r, 50));
    expect(await names(/^textbox$/)).toEqual(['Later']);
  });

  it('⚪NEGATIVE — the control’s own label and aria-label win', async () => {
    await mount('<label for="a">Outer</label><u-input id="a" label="Own"></u-input><label for="b">Outer</label><u-input id="b" aria-label="Given"></u-input>');
    expect(await names(/^textbox$/)).toEqual(['Own', 'Given']);
  });

  it('⚪NEGATIVE — a checkbox that has words of its own keeps them', async () => {
    await mount('<label for="c">Outer</label><u-checkbox id="c">Own words</u-checkbox>');
    expect(await names(/^checkbox$/)).toEqual(['Own words']);
  });
});
