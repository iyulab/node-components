import { describe, it, expect, afterEach, vi } from 'vitest';
import '../../src/components/dialog/UDialog.js';
import '../../src/components/drawer/UDrawer.js';
import '../../src/components/popover/UPopover.js';
import { Dialog } from '../../src/utilities/Dialog.js';

/** `after-show` · `after-hide` — 전환이 «끝난 뒤», 어떻게 열고 닫았든 한 번. */
type Opens = HTMLElement & { open: boolean; updateComplete: Promise<unknown>; show(target?: Element): unknown; hide(): unknown };

const log: string[] = [];
const mount = async (tag: string, style = '') => {
  document.body.insertAdjacentHTML('beforeend', `<button id="anchor">anchor</button><${tag} style="${style}"><p>content</p></${tag}>`);
  const el = document.body.lastElementChild as Opens;
  for (const name of ['show', 'after-show', 'hide', 'after-hide']) {
    el.addEventListener(name, (e) => { log.push(name); if (name.startsWith('after')) expect(e.cancelable || e.bubbles || e.composed).toBe(false); });
  }
  await el.updateComplete;
  return el;
};
const open = (el: Opens) => el.show(document.querySelector('#anchor')!);
const frames = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
const FAST = '--u-duration-slow: 120ms; --u-duration-normal: 120ms;';

afterEach(() => { document.body.innerHTML = ''; log.length = 0; });

describe.each(['u-dialog', 'u-drawer', 'u-popover'])('%s after-show · after-hide', (tag) => {
  it('닫힌 채 처음 그려지면 아무것도 내지 않는다', async () => {
    await mount(tag);
    await frames();
    expect(log).toEqual([]);
  });

  it('전환이 끝난 뒤에 난다 — 그때 화면에 남은 것이 없다', async () => {
    const el = await mount(tag, FAST);
    await open(el);
    await expect.poll(() => log).toEqual(['show', 'after-show']);
    expect(getComputedStyle(el).opacity).toBe('1');

    let left = '';
    el.addEventListener('after-hide', () => { const s = getComputedStyle(el); left = s.display === 'none' ? 'hidden' : s.visibility; });
    await el.hide();
    await el.updateComplete;
    expect(el.open).toBe(false);
    expect(log).toEqual(['show', 'after-show', 'hide']);
    await expect.poll(() => log).toEqual(['show', 'after-show', 'hide', 'after-hide']);
    expect(left).toBe('hidden');
  });

  it('전환이 없어도 · `open` 을 직접 바꿔도 한 번씩 난다', async () => {
    const el = await mount(tag, 'transition: none; --u-duration-slow: 0s; --u-duration-normal: 0s;');
    el.open = true;
    await expect.poll(() => log).toEqual(['after-show']);
    el.open = false;
    await expect.poll(() => log).toEqual(['after-show', 'after-hide']);
    await frames();
    expect(log).toHaveLength(2);
  });

  it('닫히는 도중 다시 열면 `after-hide` 는 나지 않는다', async () => {
    const el = await mount(tag, '--u-duration-slow: 600ms; --u-duration-normal: 600ms;');
    el.open = true;
    await expect.poll(() => log).toEqual(['after-show']);
    el.open = false;
    await el.updateComplete;
    await frames(2);
    el.open = true;
    await expect.poll(() => log).toEqual(['after-show', 'after-show']);
    await new Promise((r) => setTimeout(r, 700));
    expect(log).toEqual(['after-show', 'after-show']);
  });

  it('끝나지 않는 애니메이션이 안에 있어도 기다리지 않는다', async () => {
    const el = await mount(tag, FAST);
    el.firstElementChild!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, iterations: Infinity });
    el.animate([{ outlineOffset: '0px' }, { outlineOffset: '1px' }], { duration: 500, iterations: Infinity });
    el.open = true;
    await expect.poll(() => log).toEqual(['after-show']);
    el.open = false;
    await expect.poll(() => log).toEqual(['after-show', 'after-hide']);
  });
});

it('Dialog.alert 는 닫힘이 다 그려진 뒤에 창을 지운다', async () => {
  const done = Dialog.alert('message');
  const el = await vi.waitFor(() => { const d = document.querySelector<Opens>('u-dialog[open]'); if (!d) throw new Error('none'); return d; });
  let removedAt = '';
  el.addEventListener('after-hide', () => { removedAt = getComputedStyle(el).visibility; }, { capture: true });
  el.hide();
  await done;
  expect(el.isConnected).toBe(true);
  await expect.poll(() => el.isConnected).toBe(false);
  expect(removedAt).toBe('hidden');
});
