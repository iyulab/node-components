import { describe, it, expect, beforeEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/input/UInput.js';
import '../../src/components/option/UOption.js';

/**
 * `u-input` combobox mode follows the WAI-ARIA combobox pattern with real keys:
 * ⑴ picking an option changes the value and says so (`input` then `change`, like typing does);
 * ⑵ the options are not Tab stops — Tab leaves the field for the next one and the list closes;
 *   arrow keys move through the list;
 * ⑶ Enter in the field (no option active) and Escape close the list.
 */

const settle = (ms = 150) => new Promise((r) => setTimeout(r, ms));
/** Leaving the field closes the list after the popover's safe delay (200ms) — wait past it. */
const afterLeaving = () => settle(350);

type Host = HTMLElement & { value: string; updateComplete: Promise<boolean> };

async function mount(): Promise<{ host: Host; next: HTMLButtonElement; events: string[] }> {
  document.body.innerHTML = `
    <button id="before">before</button>
    <u-input style="width:200px">
      <u-option value="kim">Kim</u-option>
      <u-option value="lee">Lee</u-option>
    </u-input>
    <button id="next">next</button>`;
  const host = document.querySelector('u-input') as Host;
  await host.updateComplete;
  await settle();
  const events: string[] = [];
  host.addEventListener('input', () => events.push(`input:${host.value}`));
  host.addEventListener('change', () => events.push(`change:${host.value}`));
  return { host, next: document.getElementById('next') as HTMLButtonElement, events };
}

const popover = (host: HTMLElement) => host.shadowRoot!.querySelector('u-popover') as HTMLElement & { open: boolean };

/** Puts the keyboard in the field the way a user does: focus the button before it, then Tab. */
async function tabIntoField(host: Host) {
  (document.getElementById('before') as HTMLButtonElement).focus();
  await userEvent.tab();
  await settle();
  expect(host.shadowRoot!.activeElement?.localName, 'Tab lands in the field').toBe('input');
  expect(popover(host).open, 'the list opens on focus').toBe(true);
}

describe('u-input combobox — keyboard and events', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('picking an option with the keyboard sends input and change with the new value', async () => {
    const { host, events } = await mount();
    await tabIntoField(host);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    await settle();
    expect(host.value).toBe('lee');
    expect(events).toEqual(['input:lee', 'change:lee']);
    expect(popover(host).open).toBe(false);
  });

  it('picking an option with a click sends input and change with the new value', async () => {
    const { host, events } = await mount();
    await tabIntoField(host);
    await userEvent.click(host.querySelector('u-option[value="kim"]')!);
    await settle();
    expect(host.value).toBe('kim');
    expect(events).toEqual(['input:kim', 'change:kim']);
  });

  it('Tab from the field with the list open goes to the next field and closes the list', async () => {
    const { host, next } = await mount();
    await tabIntoField(host);
    await userEvent.tab();
    await afterLeaving();
    expect(document.activeElement).toBe(next);
    expect(popover(host).open).toBe(false);
  });

  it('Tab from an option reached by the arrows goes to the next field, not the next option', async () => {
    const { host, next } = await mount();
    await tabIntoField(host);
    await userEvent.keyboard('{ArrowDown}');
    await settle();
    expect(document.activeElement?.getAttribute('value'), 'the arrow moves into the list').toBe('kim');
    await userEvent.tab();
    await afterLeaving();
    expect(document.activeElement).toBe(next);
    expect(popover(host).open).toBe(false);
  });

  it('Enter in the field with no option active closes the list and keeps the typed value', async () => {
    const { host } = await mount();
    await tabIntoField(host);
    await userEvent.keyboard('Park');
    await userEvent.keyboard('{Enter}');
    await settle();
    expect(host.value).toBe('Park');
    expect(popover(host).open).toBe(false);
    expect(host.shadowRoot!.activeElement?.localName, 'the focus stays in the field').toBe('input');
  });

  it('Escape in the field closes the list', async () => {
    const { host } = await mount();
    await tabIntoField(host);
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(popover(host).open).toBe(false);
  });

  it('typing after Enter opens the list again', async () => {
    const { host } = await mount();
    await tabIntoField(host);
    await userEvent.keyboard('{Enter}');
    await settle();
    expect(popover(host).open).toBe(false);
    await userEvent.keyboard('K');
    await settle();
    expect(popover(host).open).toBe(true);
  });
});
