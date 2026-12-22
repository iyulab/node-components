import { describe, it, expect, beforeEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/input/UInput.js';
import '../../src/components/select/USelect.js';
import '../../src/components/option/UOption.js';

/**
 * A list long enough to scroll is not a Tab stop.
 *
 * Chromium makes a scroll container with no focusable child keyboard-focusable. The options are not Tab stops (the
 * field moves through them with `aria-activedescendant`), so a list that scrolls became one: Tab from the field stopped
 * on the list and the next typed character went nowhere. Tab has to reach the next field in one press.
 */

const settle = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const options = (n: number) => Array.from({ length: n }, (_, i) => `<u-option value="v${i}">Option ${i}</u-option>`).join('');

type Host = HTMLElement & { updateComplete: Promise<boolean> };

async function mount(tag: string, attrs = ''): Promise<Host> {
  document.body.innerHTML = `
    <button id="before">before</button>
    <${tag} ${attrs} style="width:200px">${options(60)}</${tag}>
    <button id="next">next</button>`;
  const host = document.querySelector(tag) as Host;
  await host.updateComplete;
  await settle();
  return host;
}

const popover = (host: HTMLElement) => host.shadowRoot!.querySelector('u-popover') as HTMLElement & { open: boolean };

async function expectTabLeavesForNext(host: Host) {
  const list = popover(host);
  expect(list.open, 'the list is open').toBe(true);
  expect(list.scrollHeight, 'the list scrolls').toBeGreaterThan(list.clientHeight);
  await userEvent.tab();
  await settle();
  expect(document.activeElement?.id, `Tab went to ${document.activeElement?.localName}`).toBe('next');
}

describe('a long option list is not a Tab stop', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    window.scrollTo(0, 0);
  });

  it('u-input: typing then Tab moves to the next field', async () => {
    const host = await mount('u-input');
    (document.getElementById('before') as HTMLButtonElement).focus();
    await userEvent.tab();
    await settle();
    expect(host.shadowRoot!.activeElement?.localName).toBe('input');
    await userEvent.keyboard('Op');
    await settle();
    await expectTabLeavesForNext(host);
  });

  it('u-select (searchable): typing then Tab moves to the next field', async () => {
    const host = await mount('u-select', 'searchable');
    (document.getElementById('before') as HTMLButtonElement).focus();
    await userEvent.tab();
    await settle();
    await userEvent.keyboard('Op');
    await settle();
    await expectTabLeavesForNext(host);
  });
});
