import { describe, it, expect, beforeEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/input/UInput.js';
import '../../src/components/option/UOption.js';
import { axActive, axTree } from './ax.js';

/**
 * `u-input` with `u-option` children is a combobox (WAI-ARIA pattern) — the field a screen reader lands on must say so:
 * role `combobox`, whether its list is open, and which list it controls. Read from Chromium's accessibility tree,
 * not the DOM — the inner input sits in a shadow root.
 */

const settle = (ms = 150) => new Promise((r) => setTimeout(r, ms));

async function mount(options: string[]): Promise<HTMLElement & { updateComplete: Promise<boolean> }> {
  const opts = options.map((v) => `<u-option value="${v}">${v}</u-option>`).join('');
  document.body.innerHTML = `<button id="elsewhere">x</button><u-input aria-label="Fruit" style="width:200px">${opts}</u-input>`;
  (document.getElementById('elsewhere') as HTMLButtonElement).focus();
  const host = document.querySelector('u-input') as HTMLElement & { updateComplete: Promise<boolean> };
  await host.updateComplete;
  await settle();
  return host;
}

const field = (host: HTMLElement) => host.shadowRoot!.querySelector('input') as HTMLInputElement;

/** The accessibility node of the host's inner input, wherever the focus is. */
async function fieldNode(name: string) {
  const n = (await axTree()).find((x) => !x.ignored && x.name?.value === name && /combobox|textbox|searchbox/.test(x.role?.value ?? ''));
  return n && { role: n.role?.value, expanded: n.properties?.find((p) => p.name === 'expanded')?.value.value, controls: n.properties?.some((p) => p.name === 'controls') };
}

describe('u-input combobox — the field announces itself as a combobox', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('🔴with options the field is a combobox, collapsed while the list is closed', async () => {
    await mount(['apple', 'banana']);
    const n = await fieldNode('Fruit');
    expect([n?.role, n?.expanded]).toEqual(['combobox', false]);
  });

  it('🔴focusing the field opens the list — expanded and controlling it; Escape closes it — collapsed again', async () => {
    const host = await mount(['apple', 'banana']);
    field(host).focus();
    await settle();
    const open = await axActive();
    expect(open?.role).toBe('combobox');
    expect(await fieldNode('Fruit')).toEqual({ role: 'combobox', expanded: true, controls: true });
    await userEvent.keyboard('{Escape}');
    await settle();
    expect((await fieldNode('Fruit'))?.expanded).toBe(false);
  });

  it('without options the field is a plain text field — no combobox role, no expanded state', async () => {
    await mount([]);
    const n = await fieldNode('Fruit');
    expect(n?.role).toBe('textbox');
    expect(n?.expanded).toBeUndefined();
  });

  it('options arriving later turn the plain field into a combobox', async () => {
    const host = await mount([]);
    host.insertAdjacentHTML('beforeend', '<u-option value="cherry">cherry</u-option>');
    await settle();
    expect((await fieldNode('Fruit'))?.role).toBe('combobox');
  });
});
