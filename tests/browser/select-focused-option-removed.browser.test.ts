import { describe, it, expect, afterEach } from 'vitest';
import '../../src/components/select/USelect.js';
import '../../src/components/option/UOption.js';
import '../../src/components/drawer/UDrawer.js';
import type { USelect } from '../../src/components/select/USelect.js';

/**
 * 열린 목록에서 포커스를 쥔 옵션이 빠져도 포커스는 그 select 안에 남는다.
 *
 * 검색이 없는 select 를 열면 포커스가 옵션으로 간다. 원격으로 읽는 칸은 읽는 동안의 «불러오는 중…» 옵션을 읽기가 끝나면
 * 새 옵션으로 갈아 끼우는데, 그 옵션이 포커스를 쥐고 있었다면 포커스가 문서 밖(`body`)으로 떨어진다. 포커스 가둠이 있는 층
 * (`u-drawer` · `u-dialog`) 안이면 가둠이 «포커스 있던 노드가 빠짐» 을 보고 첫 칸으로 되돌려, 스크롤해 내려가 있던 본문이
 * 맨 위로 올라가고 칸이 본문 밖으로 나가 열린 목록이 보이지 않게 된다.
 *
 * 첫 시험이 판별한다(고치기 전: 포커스가 `body`). 둘째(`u-drawer` 안)는 고치기 전에도 이 꼴로는 통과한다 — 보고된 화면의
 * 층(다른 패키지의 패널)과 관찰자 등록 순서가 달라서로 보이며, 가둠 안의 합성 경로가 깨지지 않는지 지키는 가드로 둔다.
 */
afterEach(() => {
  document.body.replaceChildren();
});

const frames = async (el: USelect) => {
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    await el.updateComplete;
  }
  await new Promise((r) => setTimeout(r, 300));
};

const option = (value: string, label = value) => {
  const o = document.createElement('u-option');
  o.setAttribute('value', value);
  o.textContent = label;
  return o;
};

/** 화면에 실제로 보이는 옵션의 값 — 상자가 있고 그 가운데를 누르면 그 옵션이 닿는 것. */
function visibleOptions(el: USelect): string[] {
  return [...el.querySelectorAll('u-option')].filter((o) => {
    const r = o.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && (hit === o || o.contains(hit) || hit.closest('u-option') === o);
  }).map((o) => o.getAttribute('value') ?? '');
}

const holdsFocus = (el: USelect) => {
  const active = document.activeElement;
  return active === el || (!!active && el.contains(active));
};

describe('u-select — 포커스를 쥔 옵션이 빠질 때', () => {
  it('포커스가 select 안에 남는다', async () => {
    document.body.innerHTML = '<u-select value="loading"><u-option value="loading">Loading…</u-option></u-select>';
    const el = document.querySelector('u-select') as USelect;
    await el.updateComplete;
    el.shadowRoot!.querySelector<HTMLElement>('.container')!.click();
    await frames(el);
    expect(document.activeElement?.tagName, 'opening focuses the option').toBe('U-OPTION');

    el.value = '';
    el.replaceChildren(option('', 'None'), option('LOT-1'));
    await frames(el);

    expect(holdsFocus(el), `focus is on ${document.activeElement?.tagName}`).toBe(true);
    expect(el.shadowRoot!.querySelector('.container[role="combobox"]')?.getAttribute('aria-expanded'), 'still open').toBe('true');
  });

  it('포커스 가둠 안에서도 본문 스크롤이 그대로이고 새 옵션이 보인다', async () => {
    const drawer = document.createElement('u-drawer') as HTMLElement & { show(): void; updateComplete: Promise<unknown> };
    drawer.setAttribute('placement', 'right');
    drawer.innerHTML = `
      <span slot="header">Edit</span>
      <input id="first" aria-label="First" />
      <div style="height:900px"></div>
      <u-select value="loading" label="Lot"><u-option value="loading">Loading…</u-option></u-select>
      <div style="height:600px"></div>
    `;
    document.body.appendChild(drawer);
    drawer.show();
    await drawer.updateComplete;
    await new Promise((r) => setTimeout(r, 450));

    const el = drawer.querySelector('u-select') as USelect;
    const body = drawer.shadowRoot!.querySelector<HTMLElement>('[part="body"]')!;
    el.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 60));
    const scrolled = body.scrollTop;
    expect(scrolled, 'the field is below the fold').toBeGreaterThan(0);

    el.shadowRoot!.querySelector<HTMLElement>('.container')!.click();
    await frames(el);
    expect(document.activeElement?.tagName).toBe('U-OPTION');

    el.value = '';
    el.replaceChildren(option('', 'None'), option('LOT-1'));
    await frames(el);

    expect(holdsFocus(el), `focus is on ${document.activeElement?.tagName}#${document.activeElement?.id}`).toBe(true);
    expect(Math.abs(body.scrollTop - scrolled), 'the body did not jump').toBeLessThan(2);
    expect(visibleOptions(el)).toEqual(['', 'LOT-1']);
  });
});
