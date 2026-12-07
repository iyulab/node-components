import { describe, it, expect, afterEach, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/assets/styles/tokens.css';
import '../../src/components/dialog/UDialog.js';
import { Toast, type ToastHandle } from '../../src/utilities/Toast.js';
import type { UAlert } from '../../src/components/alert/UAlert.js';
import type { UButton } from '../../src/components/button/UButton.js';

/**
 * A toast can carry buttons («Saved — Undo»). Choosing one closes the toast; the time does not run while the pointer is on
 * it or focus is in it; the handle says how it ended. The call still resolves when the toast is shown, not when it closes.
 */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const alert = () => document.querySelector('u-alert') as UAlert;
const buttons = () => [...document.querySelectorAll<UButton>('u-alert u-button')];
const state = (toast: ToastHandle) => Promise.race([toast.closed, wait(0).then(() => 'open')]);

afterEach(async () => {
  await userEvent.unhover(document.body);
  document.querySelectorAll<UAlert>('u-alert').forEach((a) => a.hide());
  await wait(260);
  document.body.replaceChildren();
  Toast.DefaultOptions = {};
});

describe('Toast actions', () => {
  it('a click runs the action once, closes the toast and settles as «action»', async () => {
    const undo = vi.fn();
    const toast = await Toast.success('Saved', { actions: [{ label: 'Undo', onClick: undo }, { label: 'View' }] });
    expect(buttons().map((b) => b.textContent)).toEqual(['Undo', 'View']);
    expect(await state(toast)).toBe('open');
    await userEvent.click(buttons()[0]);
    expect(await toast.closed).toBe('action');
    buttons()[0]?.click();
    expect(undo).toHaveBeenCalledTimes(1);
    await wait(260);
    expect(alert()).toBeNull();
  });

  it('is reached with Tab, chosen with Enter, and focus goes back to where it was', async () => {
    const undo = vi.fn();
    const before = document.createElement('button');
    before.textContent = 'Save';
    document.body.appendChild(before);
    const toast = await Toast.success('Saved', { closable: false, actions: [{ label: 'Undo', onClick: undo }] });
    await wait(260);
    before.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(buttons()[0]);
    await userEvent.keyboard('{Enter}');
    expect(await toast.closed).toBe('action');
    expect(undo).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(before);
  });

  it('can be clicked while a u-dialog is open', async () => {
    const undo = vi.fn();
    const dialog = document.createElement('u-dialog');
    dialog.textContent = 'Edit';
    document.body.appendChild(dialog);
    await dialog.updateComplete;
    dialog.show();
    await wait(300);
    await Toast.success('Saved', { actions: [{ label: 'Undo', onClick: undo }] });
    await wait(260);
    await userEvent.click(buttons()[0]);
    expect(undo).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(true);
  });

  it('puts a label in as text', async () => {
    await Toast.success('Saved', { actions: [{ label: '<img src=x>' }] });
    expect(buttons()[0].querySelector('img')).toBeNull();
    expect(buttons()[0].textContent).toBe('<img src=x>');
  });

  it('gives a toast with actions at least 8 seconds unless the call sets the time', async () => {
    const duration = async (options: object) => {
      await Toast.info('x', options);
      return [...document.querySelectorAll<UAlert>('u-alert')].pop()!.duration;
    };
    const actions = [{ label: 'Undo' }];
    expect(await duration({})).toBe(4000);
    expect(await duration({ actions })).toBe(8000);
    expect(await duration({ actions, duration: 1000 })).toBe(1000);
    Toast.DefaultOptions = { duration: 3000 };
    expect(await duration({ actions })).toBe(8000);
    Toast.DefaultOptions = { duration: 0 };
    expect(await duration({ actions })).toBe(0);
  });
});

describe('Toast — how it ended', () => {
  it('«timeout» when the time ran out, «closed» by the close button or close()', async () => {
    expect(await (await Toast.info('a', { duration: 60 })).closed).toBe('timeout');
    const byButton = await Toast.info('b', { duration: 0 });
    await wait(260);
    await userEvent.click([...document.querySelectorAll('u-alert')].pop()!.shadowRoot!.querySelector('.close-btn')!);
    expect(await byButton.closed).toBe('closed');
    const byCode = await Toast.info('c', { duration: 0 });
    byCode.close();
    expect(await byCode.closed).toBe('closed');
  });

  it('a toast that could not be shown is already closed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const toast = await Toast.info('x', { target: document.createElement('div') });
    expect(await toast.closed).toBe('closed');
    warn.mockRestore();
  });
});

describe('Toast — the time waits for the reader', () => {
  it('does not run while the pointer is on the toast, and starts again when it leaves', async () => {
    const toast = await Toast.info('hover', { duration: 500 });
    await userEvent.hover(alert());
    await wait(800);
    expect(await state(toast)).toBe('open');
    await userEvent.unhover(alert());
    expect(await toast.closed).toBe('timeout');
  });

  it('does not run while focus is inside', async () => {
    const before = document.createElement('button');
    document.body.appendChild(before);
    const toast = await Toast.info('focus', { duration: 500, actions: [{ label: 'Undo' }] });
    buttons()[0].focus();
    await wait(800);
    expect(await state(toast)).toBe('open');
    before.focus();
    expect(await toast.closed).toBe('timeout');
  });
});

describe('Toast actions over a modal dialog', () => {
  it.each(['u-dialog', 'dialog'])('given as `target`, a modal %s lets Tab reach the action', async (tag) => {
    document.body.innerHTML = `<${tag} modal><button>Inside</button></${tag}>`;
    const dialog = document.body.firstElementChild as HTMLDialogElement;
    if (tag === 'dialog') dialog.showModal();
    else dialog.open = true;
    await wait(400);
    const undo = vi.fn();
    const toast = await Toast.success('Saved', { target: dialog, closable: false, actions: [{ label: 'Undo', onClick: undo }] });
    await wait(260);
    dialog.querySelector('button')!.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(buttons()[0]);
    await userEvent.keyboard('{Enter}');
    expect(await toast.closed).toBe('action');
    expect(undo).toHaveBeenCalledTimes(1);
  });
});
