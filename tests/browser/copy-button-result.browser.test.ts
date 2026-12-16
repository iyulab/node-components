import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/copy-button/UCopyButton.js';
import type { UCopyButton } from '../../src/components/copy-button/UCopyButton.js';
import { axTree } from './ax.js';

/** What a person and the app learn after the press: the write took the text, or it did not. */

const secure = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const clipboard = (value: unknown) => Object.defineProperty(navigator, 'clipboard', { configurable: true, value });

async function mount(attrs: Record<string, string>): Promise<{ el: UCopyButton; events: [string, unknown][] }> {
  const el = document.createElement('u-copy-button') as UCopyButton;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  document.body.append(el);
  await el.updateComplete;
  await new Promise((r) => setTimeout(r, 50));
  const events: [string, unknown][] = [];
  for (const type of ['copied', 'clipboard-error'] as const) document.body.addEventListener(type, (e) => events.push([type, e.detail]), { once: true });
  return { el, events };
}

const icon = (el: UCopyButton) => (el.shadowRoot!.querySelector('u-icon, u-icon-button') as HTMLElement & { name: string }).name;
const status = (el: UCopyButton) => el.shadowRoot!.querySelector('[role="status"]')!.textContent;
const names = async () => (await axTree()).filter((n) => !n.ignored && n.role?.value === 'button').map((n) => n.name?.value);

describe('u-copy-button after the press', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete (navigator as unknown as Record<string, unknown>).clipboard;
    if (secure) Object.defineProperty(navigator, 'clipboard', secure);
  });

  for (const [shape, attrs] of [['icon', {}], ['label', { label: 'Copy the result' }]] as const) {
    it(`${shape}: a write that took the text reads "Copied" and fires copied`, async () => {
      const writeText = vi.fn(async () => {});
      clipboard({ writeText });
      const { el, events } = await mount({ ...attrs, value: 'abc' });
      await userEvent.click(el);
      await el.updateComplete;
      expect(writeText).toHaveBeenCalledWith('abc');
      expect([el.copied, el.failed, icon(el), status(el)]).toEqual([true, false, 'check', 'Copied']);
      expect(await names()).toEqual(['Copied']);
      expect(events).toEqual([['copied', { text: 'abc' }]]);
    });

    it(`${shape}: without the Clipboard API (no secure context) it says the copy failed`, async () => {
      clipboard(undefined);
      const { el, events } = await mount({ ...attrs, value: 'abc' });
      await userEvent.click(el);
      await el.updateComplete;
      expect([el.copied, el.failed, icon(el), status(el)]).toEqual([false, true, 'alert-circle-fill', 'Copy failed']);
      expect(await names()).toEqual(['Copy failed']);
      expect(events).toEqual([['clipboard-error', { action: 'copy', error: expect.any(Error) }]]);
    });
  }

  it('a refused write is a failure, and pressing again retries at once', async () => {
    const refusal = new DOMException('denied', 'NotAllowedError');
    const writeText = vi.fn().mockRejectedValueOnce(refusal).mockResolvedValueOnce(undefined);
    clipboard({ writeText });
    const { el, events } = await mount({ value: 'abc' });
    await userEvent.click(el);
    await vi.waitFor(() => expect(el.failed).toBe(true));
    expect(events).toEqual([['clipboard-error', { action: 'copy', error: refusal }]]);
    await userEvent.click(el);
    await vi.waitFor(() => expect([el.copied, el.failed]).toEqual([true, false]));
  });

  it('goes back after `delay` — a failure is kept long enough to read — and not at all with 0', async () => {
    clipboard({ writeText: async () => {} });
    const { el } = await mount({ value: 'abc', delay: '100' });
    await userEvent.click(el);
    await vi.waitFor(() => expect(el.copied).toBe(true));
    await vi.waitFor(() => expect(el.copied).toBe(false), { timeout: 1000 });
    expect(status(el)).toBe('');

    clipboard(undefined);
    await userEvent.click(el);
    await new Promise((r) => setTimeout(r, 600));
    expect(el.failed).toBe(true);

    clipboard({ writeText: async () => {} });
    const kept = (await mount({ value: 'abc', delay: '0' })).el;
    await userEvent.click(kept);
    await new Promise((r) => setTimeout(r, 300));
    expect(kept.copied).toBe(true);
  });

  it('the labelled button does not shrink to the shorter word', async () => {
    clipboard({ writeText: async () => {} });
    const { el } = await mount({ value: 'abc', label: 'Copy the whole result' });
    const before = el.getBoundingClientRect().width;
    await userEvent.click(el);
    await vi.waitFor(() => expect(el.copied).toBe(true));
    await el.updateComplete;
    const inner = el.shadowRoot!.querySelector('u-button')!.shadowRoot!.querySelector('button')!;
    expect(el.getBoundingClientRect().width).toBeCloseTo(before, 0);
    expect(inner.getBoundingClientRect().width).toBeCloseTo(before, 0);
  });

  it('on a solid button the result keeps the text colour of the face', async () => {
    clipboard({ writeText: async () => {} });
    const { el } = await mount({ value: 'abc', label: 'Copy', appearance: 'solid' });
    const colour = () => getComputedStyle(el.shadowRoot!.querySelector('u-button')!.shadowRoot!.querySelector('button')!).color;
    const before = colour();
    await userEvent.click(el);
    await vi.waitFor(() => expect(el.copied).toBe(true));
    await new Promise((r) => setTimeout(r, 300));
    expect(colour()).toBe(before);
  });

  it('a cancelled copy event reports nothing', async () => {
    clipboard({ writeText: async () => {} });
    const { el, events } = await mount({ value: 'abc' });
    el.addEventListener('copy', (e) => e.preventDefault());
    await userEvent.click(el);
    await new Promise((r) => setTimeout(r, 50));
    expect([el.copied, el.failed, events]).toEqual([false, false, []]);
  });
});
