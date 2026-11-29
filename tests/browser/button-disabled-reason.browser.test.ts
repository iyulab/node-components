import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/index.js';
import type { UButton } from '../../src/components/button/UButton.js';
import type { UIconButton } from '../../src/components/icon-button/UIconButton.js';
import { axActive } from './ax.js';

/**
 * `disabled-reason` — 꺼진 단추가 «왜 꺼졌는지» 를 초점 · 호버 · 보조기술에 전한다. 초점은 받되 누르기 · 폼 제출은
 * 꺼진 단추와 같이 막힌다.
 */
afterEach(() => document.body.replaceChildren());

const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const REASON = 'Only the owner can adjust stock';

const settle = async () => {
  const walk = async (root: ParentNode) => {
    for (const el of root.querySelectorAll('*')) {
      await (el as HTMLElement & { updateComplete?: Promise<unknown> }).updateComplete;
      if (el.shadowRoot) await walk(el.shadowRoot);
    }
  };
  await walk(document);
  await wait();
};

async function mount(markup: string) {
  document.body.innerHTML = `<input id="before" aria-label="before">${markup}<input id="after" aria-label="after">`;
  await settle();
  return document.querySelector<UButton>('u-button, u-icon-button')!;
}

const inner = (host: Element) => host.shadowRoot!.querySelector<HTMLElement>('button, a')!;
const reasonTip = (host: Element) => host.shadowRoot!.querySelector<HTMLElement & { open: boolean }>('u-tooltip');

async function tabTo() {
  document.getElementById('before')!.focus();
  await userEvent.tab();
  await wait(250);
}

describe('u-button disabled-reason', () => {
  it('🔴Tab 으로 닿고, 보조기술에 «꺼짐» 과 이유가 함께 간다', async () => {
    const host = await mount(`<u-button disabled disabled-reason="${REASON}">Adjust</u-button>`);
    await tabTo();
    expect(document.activeElement).toBe(host);
    const ax = await axActive();
    expect(ax?.name).toBe('Adjust');
    expect(ax?.props.disabled).toBe(true);
    expect(ax?.description).toBe(REASON);
    expect(inner(host).hasAttribute('disabled')).toBe(false);
  });

  it('🔴초점이 가면 이유가 보이고, Escape 로 걷힌다', async () => {
    const host = await mount(`<u-button disabled disabled-reason="${REASON}">Adjust</u-button>`);
    await tabTo();
    const tip = reasonTip(host)!;
    expect(tip.open).toBe(true);
    expect(tip.textContent!.trim()).toBe(REASON);
    expect(tip.getBoundingClientRect().height).toBeGreaterThan(0);
    await userEvent.keyboard('{Escape}');
    await wait(250);
    expect(tip.open).toBe(false);
  });

  it('🔴이유 도움말과 초점 링은 흐리지 않다 — 흐림은 글자와 면에만', async () => {
    const host = await mount(`<u-button disabled disabled-reason="${REASON}">Adjust</u-button>`);
    await tabTo();
    const tip = reasonTip(host)!;
    expect(getComputedStyle(host).opacity, '호스트의 opacity 는 안의 모든 것을 흐린다').toBe('1');
    await expect.poll(() => getComputedStyle(tip).opacity, { message: '페이드인이 끝나면 불투명' }).toBe('1');
    expect(getComputedStyle(inner(host)).opacity).toBe('1');
    // solid(기본)의 글자는 바탕과 섞은 색이고, 글자만 있는 외형은 글자를 반투명하게 한다.
    const plain = (host.ownerDocument.createElement('u-button')) as UButton;
    plain.appearance = 'plain'; plain.disabled = true; plain.disabledReason = REASON; plain.textContent = 'Plain';
    document.body.append(plain);
    await settle();
    expect(getComputedStyle(plain.shadowRoot!.querySelector('.content')!).opacity).toBe('0.5');
    expect(getComputedStyle(plain).opacity).toBe('1');
    expect(getComputedStyle(host).backgroundColor, '면은 반투명').toMatch(/(\/ 0\.5\)|, 0\.5\))$/);
  });

  it('🔴마우스를 올려도 이유가 보이고, 면 색은 호버로 바뀌지 않는다', async () => {
    const host = await mount(`<u-button disabled disabled-reason="${REASON}">Adjust</u-button>`);
    const before = getComputedStyle(host).backgroundColor;
    await userEvent.hover(host);
    await wait(300);
    expect(reasonTip(host)!.open).toBe(true);
    expect(getComputedStyle(host).backgroundColor).toBe(before);
    expect(getComputedStyle(host).cursor).toBe('not-allowed');
  });

  it('🔴클릭 · Enter · Space · click() 이 아무 일도 하지 않고 폼을 보내지 않는다', async () => {
    document.body.innerHTML = `<form><input aria-label="x"><u-button type="submit" disabled disabled-reason="${REASON}">Save</u-button></form>`;
    await settle();
    const host = document.querySelector<UButton>('u-button')!;
    let clicks = 0;
    let submits = 0;
    host.addEventListener('click', () => clicks++);
    document.querySelector('form')!.addEventListener('submit', (e) => { e.preventDefault(); submits++; });
    await userEvent.click(host, { force: true });
    host.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    host.click();
    await wait();
    expect([clicks, submits]).toEqual([0, 0]);
  });

  it('이유가 없으면 지금과 같다 — 네이티브 비활성, Tab 이 지나친다', async () => {
    const host = await mount('<u-button disabled>Adjust</u-button>');
    expect(inner(host).hasAttribute('disabled')).toBe(true);
    expect(reasonTip(host)).toBeNull();
    await tabTo();
    expect(document.activeElement?.id).toBe('after');
  });

  it('켜진 단추의 이유는 무시한다 — 불러오는 중에도', async () => {
    const host = await mount(`<u-button disabled-reason="${REASON}">Adjust</u-button>`);
    expect(reasonTip(host)).toBeNull();
    expect(inner(host).hasAttribute('aria-disabled')).toBe(false);
    host.disabled = true;
    host.loading = true;
    await settle();
    expect(reasonTip(host)).toBeNull();
    expect(inner(host).hasAttribute('disabled')).toBe(true);
  });

  it('🔴다시 켜면 이유가 걷히고 눌린다', async () => {
    const host = await mount(`<u-button disabled disabled-reason="${REASON}">Adjust</u-button>`);
    host.disabled = false;
    await settle();
    expect(reasonTip(host)).toBeNull();
    expect(inner(host).hasAttribute('aria-describedby')).toBe(false);
    let clicks = 0;
    host.addEventListener('click', () => clicks++);
    await userEvent.click(host);
    expect(clicks).toBe(1);
  });

  it('조상 fieldset 이 꺼도 이유가 작동한다', async () => {
    const host = await mount(`<fieldset disabled><u-button disabled-reason="${REASON}">Adjust</u-button></fieldset>`);
    await tabTo();
    expect(document.activeElement).toBe(host);
    expect((await axActive())?.description).toBe(REASON);
  });

  it('링크 단추도 초점을 받고 따라가지 않는다', async () => {
    const host = await mount(`<u-button href="#gone" disabled disabled-reason="${REASON}">Open</u-button>`);
    await tabTo();
    expect(document.activeElement).toBe(host);
    const ax = await axActive();
    expect(ax?.role).toBe('link');
    expect(ax?.props.disabled).toBe(true);
    await userEvent.keyboard('{Enter}');
    await wait();
    expect(location.hash).not.toBe('#gone');
  });

  it('🔴누르면 열리는 팝오버가 열리지 않는다', async () => {
    await mount(`<u-button disabled disabled-reason="${REASON}">More</u-button><u-popover trigger="click">Menu</u-popover>`);
    document.querySelector('u-popover')!.setAttribute('for', 'u-button');
    await settle();
    await userEvent.click(document.querySelector('u-button')!, { force: true });
    await wait(250);
    expect((document.querySelector('u-popover') as HTMLElement & { open: boolean }).open).toBe(false);
    // positive control: the same wiring opens it once the button is enabled
    document.querySelector<UButton>('u-button')!.disabled = false;
    await settle();
    await userEvent.click(document.querySelector('u-button')!);
    await wait(250);
    expect((document.querySelector('u-popover') as HTMLElement & { open: boolean }).open).toBe(true);
  });
});

describe('u-icon-button disabled-reason', () => {
  it('🔴이름과 이유를 한 도움말에 보이고, 보조기술에는 이름 · 꺼짐 · 이유가 간다', async () => {
    const host = (await mount(`<u-icon-button name="x" lib="internal" disabled disabled-reason="${REASON}">Delete</u-icon-button>`)) as unknown as UIconButton;
    await tabTo();
    expect(document.activeElement).toBe(host);
    const ax = await axActive();
    expect(ax?.name).toBe('Delete');
    expect(ax?.props.disabled).toBe(true);
    expect(ax?.description).toBe(REASON);
    const tips = [...(host as unknown as HTMLElement).shadowRoot!.querySelectorAll<HTMLElement & { open: boolean }>('u-tooltip')];
    expect(tips).toHaveLength(1);
    expect(tips[0].open).toBe(true);
    expect(tips[0].textContent).toContain(REASON);
    const button = (host as unknown as HTMLElement).shadowRoot!.querySelector('u-button')!;
    expect(button.shadowRoot!.querySelector('u-tooltip'), '안쪽 단추는 도움말을 겹쳐 띄우지 않는다').toBeNull();
    expect(getComputedStyle(host as unknown as HTMLElement).pointerEvents).toBe('auto');
  });
});
