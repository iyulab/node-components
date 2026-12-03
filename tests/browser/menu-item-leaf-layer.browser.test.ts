import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/menu/UMenu.js';
import '../../src/components/menu-item/UMenuItem.js';
import '../../src/components/popover/UPopover.js';
import type { UPopover } from '../../src/components/popover/UPopover.js';

/**
 * 잎 항목의 하위 메뉴 팝오버는 보이지 않는다 — 그러니 열리지도 않아야 한다. 포인터가 항목 위에 머무는 것만으로 열리면
 * 보이지 않는 층이 서서, 항목을 담은 팝오버 · 대화상자의 Escape 한 번이 아무 일도 하지 않는 것처럼 먹힌다.
 */
const wait = () => new Promise((r) => setTimeout(r, 150));

describe('u-menu-item — a leaf item opens no submenu layer', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('🔴one Escape closes the popover while the pointer rests on a leaf item', async () => {
    document.body.innerHTML = `<button id="b">Open</button>
      <u-popover for="#b" trigger="click"><u-menu><u-menu-item value="a">Alpha</u-menu-item></u-menu></u-popover>`;
    await wait();
    const popover = document.querySelector<UPopover>('u-popover')!;
    await userEvent.click(document.querySelector('#b')!);
    await wait();
    const item = document.querySelector<HTMLElement>('u-menu-item')!;
    await userEvent.hover(item);
    await wait();
    const sub = item.shadowRoot!.querySelector<UPopover>('u-popover')!;
    expect(sub.open).toBe(false);
    await userEvent.keyboard('{Escape}');
    await wait();
    expect(popover.open).toBe(false);
  });

  it('an item that gains children later does open its submenu on hover', async () => {
    document.body.innerHTML = `<div style="padding: 40px"><u-menu style="width: 200px"><u-menu-item value="a">Alpha</u-menu-item></u-menu></div>`;
    await wait();
    const item = document.querySelector<HTMLElement>('u-menu-item')!;
    const child = document.createElement('u-menu-item');
    child.textContent = 'Child';
    item.append(child);
    await wait();
    await userEvent.hover(item.shadowRoot!.querySelector('.header')!);
    await wait();
    expect(item.shadowRoot!.querySelector<UPopover>('u-popover')!.open).toBe(true);
  });
});
