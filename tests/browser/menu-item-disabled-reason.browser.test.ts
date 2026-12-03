import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/menu/UMenu.js';
import '../../src/components/menu-item/UMenuItem.js';
import { axTree } from './ax.js';

/**
 * 꺼진 메뉴 항목의 이유 — «왜 못 누르나» 를 항목 자신이 전한다(`u-button` 의 `disabled-reason` 과 같은 계약).
 * 이유가 있는 항목은 키보드와 포인터가 닿고, 고름은 꺼진 항목과 같이 막힌다. 이유가 없는 꺼진 항목은 종전 그대로다.
 */
const settle = async () => {
  for (const el of document.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>('*')) await el.updateComplete;
  await new Promise((r) => setTimeout(r, 80));
};
const mount = async (html: string) => { document.body.innerHTML = html; await settle(); };
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const active = () => document.activeElement?.getAttribute('value') ?? '';
const press = async (key: string) => { await userEvent.keyboard(key); await settle(); };
const tooltipOpen = (s: string) => $(s).shadowRoot!.querySelector<HTMLElement & { open: boolean }>('u-tooltip')?.open ?? false;

const MENU = `
  <div style="padding: 80px 20px">
    <u-menu style="width: 220px">
      <u-menu-item value="edit">Edit</u-menu-item>
      <u-menu-item value="approve" disabled disabled-reason="Already approved">Approve</u-menu-item>
      <u-menu-item value="plain" disabled>Plain</u-menu-item>
      <u-menu-item value="empty" disabled disabled-reason="">Empty</u-menu-item>
      <u-menu-item value="move" disabled disabled-reason="No target">Move<u-menu-item value="child">Child</u-menu-item></u-menu-item>
      <u-menu-item value="delete">Delete</u-menu-item>
    </u-menu>
  </div>`;

describe('u-menu-item — disabled-reason', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('🔴the keyboard reaches an item with a reason, and still skips a plain disabled one', async () => {
    await mount(MENU);
    $('u-menu-item[value="edit"]').focus();
    await press('{ArrowDown}');
    expect(active()).toBe('approve');
    await press('{ArrowDown}');
    expect(active()).toBe('move');
    await press('{ArrowDown}');
    expect(active()).toBe('delete');
    expect($('u-menu-item[value="plain"]').getAttribute('tabindex')).toBe('-1');
    expect($('u-menu-item[value="empty"]').getAttribute('tabindex')).toBe('-1');
  });

  it('🔴focus shows the reason, and assistive technology reads it as the description', async () => {
    await mount(MENU);
    $('u-menu-item[value="edit"]').focus();
    await press('{ArrowDown}');
    expect(tooltipOpen('u-menu-item[value="approve"]')).toBe(true);
    const node = (await axTree()).find((n) => !n.ignored && n.role?.value === 'menuitem' && n.name?.value === 'Approve')!;
    expect(node.description?.value).toBe('Already approved');
    expect(node.properties?.find((p) => p.name === 'disabled')?.value.value).toBe(true);
  });

  it('🔴neither Enter nor a click picks it, and a disabled parent does not open its submenu', async () => {
    await mount(MENU);
    const picked: string[] = [];
    document.body.addEventListener('pick', (e) => picked.push((e as CustomEvent<{ value: string }>).detail.value));
    $('u-menu-item[value="approve"]').focus();
    await press('{Enter}');
    await userEvent.click($('u-menu-item[value="approve"]'), { force: true });
    await settle();
    $('u-menu-item[value="move"]').focus();
    await press('{ArrowRight}');
    await press('{Enter}');
    await userEvent.click($('u-menu-item[value="move"]'), { force: true });
    await settle();
    expect(($('u-menu-item[value="move"]') as HTMLElement & { expanded: boolean }).expanded).toBe(false);
    expect(picked).toEqual([]);
  });

  it('🔴the pointer reaches it too — hover shows the reason', async () => {
    await mount(MENU);
    const item = $('u-menu-item[value="approve"]');
    expect(getComputedStyle(item).pointerEvents).not.toBe('none');
    await userEvent.hover(item);
    await settle();
    expect(tooltipOpen('u-menu-item[value="approve"]')).toBe(true);
    expect(getComputedStyle($('u-menu-item[value="plain"]')).pointerEvents).toBe('none');
    expect(getComputedStyle($('u-menu-item[value="empty"]')).pointerEvents).toBe('none');
  });

  it('🔴hovering a disabled parent opens no submenu', async () => {
    await mount(MENU);
    const item = $('u-menu-item[value="move"]');
    await userEvent.hover(item.shadowRoot!.querySelector('.header')!);
    await settle();
    expect(item.shadowRoot!.querySelector<HTMLElement & { open: boolean }>('u-popover')!.open).toBe(false);
  });

  it('enabling the item drops the reason surface', async () => {
    await mount(MENU);
    const item = $('u-menu-item[value="approve"]') as HTMLElement & { disabled: boolean };
    item.disabled = false;
    await settle();
    expect(item.shadowRoot!.querySelector('u-tooltip')).toBeNull();
    expect(item.hasAttribute('aria-description')).toBe(false);
    expect(item.hasAttribute('aria-describedby')).toBe(false);
  });
});
