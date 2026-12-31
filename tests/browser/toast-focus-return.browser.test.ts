import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/assets/styles/tokens.css';
import { Toast } from '../../src/utilities/Toast.js';
import type { UAlert } from '../../src/components/alert/UAlert.js';

/**
 * A toast closed with the mouse gives focus back to where it was. Safari does not focus a pressed button; it only takes
 * focus away from the element that had it, so nothing inside the toast ever holds it. Runs in WebKit too.
 */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

afterEach(async () => {
  document.querySelectorAll<UAlert>('u-alert').forEach((a) => a.hide());
  await wait(260);
  document.body.replaceChildren();
});

async function mount(duration?: number) {
  const field = document.createElement('input');
  document.body.appendChild(field);
  const undone: string[] = [];
  const toast = await Toast.success('Saved', { position: 'bottom-left', ...(duration && { duration }), actions: [{ label: 'Undo', onClick: () => undone.push('undo') }] });
  await wait(260);
  field.focus();
  return { field, toast, undone };
}

describe('Toast — focus after a press', () => {
  it('pressing an action gives focus back', async () => {
    const { field, toast, undone } = await mount();
    await userEvent.click(document.querySelector('u-alert u-button')!);
    expect(await toast.closed).toBe('action');
    expect(undone).toEqual(['undo']);
    expect(document.activeElement).toBe(field);
  });

  it('focus that an action sets is left alone', async () => {
    const { toast } = await mount();
    const other = document.createElement('input');
    document.body.appendChild(other);
    document.querySelector('u-alert u-button')!.addEventListener('click', () => other.focus());
    await userEvent.click(document.querySelector('u-alert u-button')!);
    await toast.closed;
    expect(document.activeElement).toBe(other);
  });

  it('a toast whose time runs out leaves focus where the user put it', async () => {
    const { field, toast } = await mount(700);
    document.querySelector('u-alert')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    field.blur();
    expect(await toast.closed).toBe('timeout');
    expect(document.activeElement).toBe(document.body);
  });
});
