import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/popover/UPopover.js';
import '../../src/components/menu/UMenu.js';
import '../../src/components/menu-item/UMenuItem.js';
import '../../src/components/menu-button/UMenuButton.js';
import type { UMenuItem } from '../../src/components/menu-item/UMenuItem.js';
import type { UMenuButton } from '../../src/components/menu-button/UMenuButton.js';
import type { UPopover } from '../../src/components/popover/UPopover.js';

/**
 * A row with a floating sub-menu: the pointer opens it, the press keeps it open, and closing the menu around it closes it.
 * `expanded` says what is shown — otherwise the press on the next visit closes what the pointer just opened.
 */
const wait = (ms = 320) => new Promise((r) => setTimeout(r, ms));
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T & HTMLElement>(s)!;
const row = () => $<UMenuItem>('#sort');
const header = () => row().shadowRoot!.querySelector<HTMLElement>('.header')!;
const sub = () => row().shadowRoot!.querySelector<UPopover>('u-popover')!;
/** The sub-item takes a press where it is drawn. */
const reachable = (s: string) => {
  const r = $(s).getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return r.width > 0 && !!hit && $(s).contains(hit);
};

const ITEMS = `
  <u-menu-item id="open" value="open">Open</u-menu-item>
  <u-menu-item id="sort" value="sort">Sort
    <u-menu-item id="name" value="name">Name</u-menu-item>
    <u-menu-item id="date" value="date" selected>Date</u-menu-item>
  </u-menu-item>`;
const IN_POPOVER = `<button id="trigger">View</button>
  <u-popover id="menu" for="#trigger" dismiss-event="pick"><u-menu>${ITEMS}</u-menu></u-popover><p id="away" style="margin-top:300px">away</p>`;
const IN_BUTTON = (attrs = '') => `<u-menu-button id="menu" ${attrs}><button id="trigger" slot="trigger">View</button>${ITEMS}</u-menu-button>
  <p id="away" style="margin-top:300px">away</p>`;

const mount = async (html: string) => { document.body.innerHTML = html; await wait(); };

describe('floating sub-menu and presses', () => {
  beforeEach(async () => { document.body.innerHTML = '<p id="rest">rest</p>'; await userEvent.hover($('#rest')); });
  afterEach(() => { document.body.innerHTML = ''; });

  for (const [name, html] of [['u-popover', IN_POPOVER], ['u-menu-button', IN_BUTTON()]] as const) {
    it(`🔴${name}: every visit, a press on the row leaves the sub-menu open and the sub-item can be picked`, async () => {
      await mount(html);
      const picks: string[] = [];
      document.body.addEventListener('pick', (e) => picks.push((e as CustomEvent).detail.value), { once: false });
      for (const visit of [1, 2, 3]) {
        await userEvent.click($('#trigger'));
        await wait();
        await userEvent.click(header());
        await wait();
        expect([visit, sub().open, row().expanded, reachable('#name')]).toEqual([visit, true, true, true]);
        await userEvent.click($('#name'));
        await wait();
        expect([visit, $<UPopover | UMenuButton>('#menu').open, sub().open, row().expanded]).toEqual([visit, false, false, false]);
      }
      expect(picks.slice(0, 3)).toEqual(['name', 'name', 'name']);
    });
  }

  it('🔴`expanded` and `aria-expanded` follow a sub-menu the pointer opens and leaves', async () => {
    await mount(`<u-menu style="width:140px">${ITEMS}</u-menu><p id="away" style="margin-top:300px">away</p>`);
    await userEvent.hover(header());
    await wait();
    expect([sub().open, row().expanded, row().getAttribute('aria-expanded')]).toEqual([true, true, 'true']);
    await userEvent.hover($('#away'));
    await wait(600);
    expect([sub().open, row().expanded, row().getAttribute('aria-expanded')]).toEqual([false, false, 'false']);
  });

  it('🔴closing a popover in code closes the popover opened inside it', async () => {
    await mount(IN_POPOVER);
    await userEvent.click($('#trigger'));
    await wait();
    row().expanded = true;
    await wait();
    expect(sub().open).toBe(true);
    $<UPopover>('#menu').open = false;
    await wait();
    expect([sub().open, row().expanded]).toEqual([false, false]);
  });

  it('the keyboard still opens and closes it with Enter', async () => {
    await mount(`<u-menu style="width:140px">${ITEMS}</u-menu>`);
    row().focus();
    await userEvent.keyboard('{Enter}');
    await wait();
    expect(sub().open).toBe(true);
    await userEvent.keyboard('{Enter}');
    await wait();
    expect(sub().open).toBe(false);
  });

  it('a touch opens it and the next touch closes it', async () => {
    await mount(`<u-menu style="width:140px">${ITEMS}</u-menu>`);
    const tap = async () => {
      const init = { bubbles: true, composed: true, pointerType: 'touch', pointerId: 7 };
      header().dispatchEvent(new PointerEvent('pointerenter', { ...init, bubbles: false }));
      header().dispatchEvent(new PointerEvent('pointerdown', init));
      header().dispatchEvent(new PointerEvent('pointerup', init));
      header().dispatchEvent(new PointerEvent('pointerleave', { ...init, bubbles: false }));
      header().dispatchEvent(new PointerEvent('click', { ...init, detail: 1 }));
      await wait();
    };
    await tap();
    expect([sub().open, row().expanded]).toEqual([true, true]);
    await tap();
    expect([sub().open, row().expanded]).toEqual([false, false]);
  });
});

describe('u-menu-button passes the menu options on', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('🔴`indicator="check"` draws the check on the selected item', async () => {
    await mount(IN_BUTTON('indicator="check"'));
    await userEvent.click($('#trigger'));
    await wait();
    const check = (s: string) => $(s).shadowRoot!.querySelector<HTMLElement>('.prefix-checker')!.hidden;
    expect([check('#date'), check('#name')]).toEqual([false, true]);
  });

  it('🔴`inline` unfolds the sub-menu in place, and a press toggles it', async () => {
    await mount(IN_BUTTON('inline'));
    await userEvent.click($('#trigger'));
    await wait();
    expect(sub()).toBeNull();
    await userEvent.click(header());
    await wait();
    expect(reachable('#name')).toBe(true);
    expect($('#name').getBoundingClientRect().top).toBeGreaterThan(header().getBoundingClientRect().bottom - 1);
    await userEvent.click(header());
    await wait();
    expect(row().expanded).toBe(false);
  });
});
