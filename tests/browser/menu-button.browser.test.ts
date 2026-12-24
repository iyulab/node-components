import { describe, it, expect, afterEach } from 'vitest';
import { server, userEvent } from 'vitest/browser';
import '../../src/components/button/UButton.js';
import '../../src/components/icon-button/UIconButton.js';
import '../../src/components/menu-button/UMenuButton.js';
import '../../src/components/menu-item/UMenuItem.js';
import type { UMenuButton } from '../../src/components/menu-button/UMenuButton.js';
import { axTree } from './ax.js';
import { pressTab } from './tab.js';

/** 접근성 트리는 CDP 로 읽는다 — Chromium 에서만 잰다. */
const chromium = server.browser === 'chromium';

/**
 * 메뉴 단추 — 단추 하나가 행동 목록을 여는 자리. 여닫기 · 초점 · 고름 뒤 복귀를 합성의 계약으로 둔다(WAI-ARIA APG
 * «Menu Button»). 앱이 `u-popover` 와 `u-menu` 를 손으로 이으면 초점이 단추에 남거나 닫힌 뒤 문서 머리로 떨어진다.
 */
const settle = async () => {
  for (const el of document.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>('*')) await el.updateComplete;
  await new Promise((r) => setTimeout(r, 80));
};
const mount = async (html: string) => {
  document.body.innerHTML = html;
  await settle();
};
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T & HTMLElement>(s)!;
const host = () => $<UMenuButton>('u-menu-button');
const active = () => (document.activeElement as HTMLElement | null)?.getAttribute('value') ?? document.activeElement?.id ?? '';
const click = async (s: string) => { await userEvent.click($(s)); await settle(); };
const press = async (key: string) => { await userEvent.keyboard(key); await settle(); };
const tab = async (options?: { shift?: boolean }) => { await pressTab(options); await settle(); };

const BASIC = `
  <button id="before">before</button>
  <u-menu-button>
    <u-button id="trigger" slot="trigger">Actions</u-button>
    <u-menu-item value="edit">Edit</u-menu-item>
    <u-menu-item value="copy" disabled>Copy</u-menu-item>
    <u-menu-item value="delete">Delete</u-menu-item>
  </u-menu-button>
  <button id="after">after</button>
  <p id="outside" style="margin-top: 240px">outside</p>`;

describe('u-menu-button', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('🔴opens on click with focus on the first item', async () => {
    await mount(BASIC);
    expect($('#trigger').getAttribute('aria-haspopup')).toBe('menu');
    expect($('#trigger').getAttribute('aria-expanded')).toBe('false');
    await click('#trigger');
    expect(host().open).toBe(true);
    expect($('#trigger').getAttribute('aria-expanded')).toBe('true');
    expect(active()).toBe('edit');
  });

  it.skipIf(!chromium)('🔴tells assistive technology it opens a menu, and names the menu after the button', async () => {
    await mount(BASIC);
    await click('#trigger');
    const nodes = (await axTree()).filter((n) => !n.ignored);
    const button = nodes.find((n) => n.role?.value === 'button' && n.name?.value === 'Actions')!;
    expect(button.properties?.find((p) => p.name === 'expanded')?.value.value).toBe(true);
    expect(nodes.filter((n) => n.role?.value === 'menu').map((n) => n.name?.value)).toContain('Actions');
    expect(nodes.filter((n) => n.role?.value === 'menuitem').map((n) => n.name?.value)).toEqual(['Edit', 'Copy', 'Delete']);
  });

  it('🔴a pick closes the menu, returns focus to the button and reaches the app once', async () => {
    await mount(BASIC);
    const picked: string[] = [];
    host().addEventListener('pick', (e) => picked.push((e as CustomEvent<{ value: string }>).detail.value));
    await click('#trigger');
    await click('u-menu-item[value="delete"]');
    expect(picked).toEqual(['delete']);
    expect(host().open).toBe(false);
    expect(active()).toBe('trigger');
  });

  it('🔴keyboard: Enter opens, arrows wrap and skip a disabled item, Enter picks and returns', async () => {
    await mount(BASIC);
    const picked: string[] = [];
    host().addEventListener('pick', (e) => picked.push((e as CustomEvent<{ value: string }>).detail.value));
    $('#before').focus();
    await tab();
    await press('{Enter}');
    expect(host().open).toBe(true);
    expect(active()).toBe('edit');
    await press('{ArrowDown}');
    expect(active()).toBe('delete');
    await press('{ArrowDown}');
    expect(active()).toBe('edit');
    await press('{Enter}');
    expect(picked).toEqual(['edit']);
    expect(host().open).toBe(false);
    expect(active()).toBe('trigger');
  });

  it('🔴ArrowDown opens on the first item and ArrowUp on the last', async () => {
    await mount(BASIC);
    $('#trigger').focus();
    await press('{ArrowDown}');
    expect(active()).toBe('edit');
    await press('{Escape}');
    expect(host().open).toBe(false);
    expect(active()).toBe('trigger');
    await press('{ArrowUp}');
    expect(host().open).toBe(true);
    expect(active()).toBe('delete');
  });

  it('🔴Tab closes the menu and moves on from the button; Shift+Tab moves back', async () => {
    await mount(BASIC);
    await click('#trigger');
    await tab();
    expect(host().open).toBe(false);
    expect(active()).toBe('after');
    await click('#trigger');
    await tab({ shift: true });
    expect(host().open).toBe(false);
    expect(active()).toBe('before');
  });

  it('🔴an outside click closes without pulling focus back', async () => {
    await mount(BASIC);
    await click('#trigger');
    await click('#after');
    expect(host().open).toBe(false);
    // 누른 자리에 초점이 선다 — WebKit 은 누른 단추에 초점을 주지 않아 문서에 남는다.
    expect(chromium ? ['after'] : ['after', '']).toContain(active());
    await click('#trigger');
    await click('#outside');
    expect(host().open).toBe(false);
    expect(active()).not.toBe('trigger');
  });

  it('a second click on the button closes', async () => {
    await mount(BASIC);
    await click('#trigger');
    await click('#trigger');
    expect(host().open).toBe(false);
    expect(active()).toBe('trigger');
  });

  it('a disabled button opens nothing', async () => {
    await mount(`<u-menu-button><u-button id="trigger" slot="trigger" disabled disabled-reason="locked">Actions</u-button>
      <u-menu-item value="edit">Edit</u-menu-item></u-menu-button>`);
    $('#trigger').focus();
    await press('{Enter}');
    await press('{ArrowDown}');
    await userEvent.click($('#trigger'), { force: true });
    await settle();
    expect(host().open).toBe(false);
  });

  it('🔴works with a native button and items added later', async () => {
    await mount(`<u-menu-button><button id="trigger" slot="trigger">More</button></u-menu-button>`);
    const item = document.createElement('u-menu-item');
    item.setAttribute('value', 'late');
    item.textContent = 'Late';
    host().append(item);
    await settle();
    await click('#trigger');
    expect(active()).toBe('late');
  });

  it('the `open` property opens and closes it', async () => {
    await mount(BASIC);
    host().open = true;
    await settle();
    expect($('#trigger').getAttribute('aria-expanded')).toBe('true');
    expect(active()).toBe('edit');
    host().open = false;
    await settle();
    expect($('#trigger').getAttribute('aria-expanded')).toBe('false');
    expect(active()).toBe('trigger');
  });

  it('🔴an icon button as the trigger — Space opens, Escape returns', async () => {
    await mount(`<u-menu-button>
      <u-icon-button id="trigger" slot="trigger" lib="tabler" name="dots" aria-label="Row actions"></u-icon-button>
      <u-menu-item value="edit">Edit</u-menu-item>
    </u-menu-button>`);
    $('#trigger').focus();
    await press(' ');
    expect(host().open).toBe(true);
    expect(active()).toBe('edit');
    await press('{Escape}');
    expect(host().open).toBe(false);
    expect(active()).toBe('trigger');
  });

  it.skipIf(!chromium)('🔴the label of an icon button names both the button and the menu', async () => {
    await mount(`<u-menu-button>
      <u-icon-button id="trigger" slot="trigger" lib="tabler" name="dots" aria-label="Row actions"></u-icon-button>
      <u-menu-item value="edit">Edit</u-menu-item>
    </u-menu-button>`);
    $('#trigger').focus();
    await press(' ');
    expect(host().open).toBe(true);
    expect(active()).toBe('edit');
    const nodes = (await axTree()).filter((n) => !n.ignored);
    const button = nodes.find((n) => n.role?.value === 'button' && n.name?.value === 'Row actions')!;
    expect(button.properties?.find((p) => p.name === 'expanded')?.value.value).toBe(true);
    expect(button.properties?.find((p) => p.name === 'hasPopup')?.value.value).toBe('menu');
    expect(nodes.filter((n) => n.role?.value === 'menu').map((n) => n.name?.value)).toContain('Row actions');
  });

  it('on an item showing its reason, the first Escape dismisses the reason and the next closes the menu', async () => {
    await mount(`<div style="padding: 80px 120px"><u-menu-button>
      <u-button id="trigger" slot="trigger">Actions</u-button>
      <u-menu-item value="approve" disabled disabled-reason="Already approved">Approve</u-menu-item>
    </u-menu-button></div>`);
    $('#trigger').focus();
    await press('{ArrowDown}');
    expect(active()).toBe('approve');
    const reason = () => $('u-menu-item').shadowRoot!.querySelector<HTMLElement & { open: boolean }>('u-tooltip')!.open;
    expect(reason()).toBe(true);
    await press('{Escape}');
    expect([reason(), host().open, active()]).toEqual([false, true, 'approve']);
    await press('{Escape}');
    expect([host().open, active()]).toEqual([false, 'trigger']);
  });
});
