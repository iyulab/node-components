import { describe, it, expect, afterEach } from 'vitest';
import '../../src/components/select/USelect.js';
import '../../src/components/option/UOption.js';
import type { USelect } from '../../src/components/select/USelect.js';

/**
 * 열린 목록에서 `searchable` 이 바뀌고 같은 갱신에서 옵션이 바뀌어도 새 옵션이 보인다.
 *
 * 원격으로 선택지를 읽는 칸은 읽는 동안 «불러오는 중…» 하나만 두고 검색을 끄고, 읽기가 끝나면 검색을 켜며 옵션을 바꾼다.
 * 사람이 그 사이에 목록을 열어도 새 옵션이 바로 서야 한다 — 소비자 화면에서 «빈 목록» 이 보고됐으나 이 세 꼴(새 옵션 · 재사용 옵션 ·
 * 검색 끄기 · 선택된 옵션이 빠지며 value 가 바뀜)로는 3.10.0 에서도 재현되지 않았다. 계약을 지키는 가드로 둔다.
 */
afterEach(() => {
  document.body.replaceChildren();
});

const settle = async (el: USelect) => {
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    await el.updateComplete;
  }
  await new Promise((r) => setTimeout(r, 300));
};

/** 펼침 표시 — 검색 가능이면 검색칸이, 아니면 트리거가 콤보박스다. */
const expanded = (el: USelect) =>
  el.shadowRoot!.querySelector('input.search, .container[role="combobox"]')?.getAttribute('aria-expanded') ?? null;

/** 화면에 실제로 보이는 옵션의 값 — 상자가 있고 그 가운데를 누르면 그 옵션이 닿는 것. */
function visibleOptions(el: USelect): string[] {
  return [...el.querySelectorAll('u-option')].filter((o) => {
    const r = o.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && (hit === o || o.contains(hit) || hit.closest('u-option') === o);
  }).map((o) => o.getAttribute('value') ?? '');
}

describe('u-select — 열린 채 모드가 바뀔 때', () => {
  it('searchable 을 켜며 옵션을 바꾸면 열린 목록에 새 옵션이 선다', async () => {
    document.body.innerHTML = '<u-select><u-option value="loading">Loading…</u-option></u-select>';
    const el = document.querySelector('u-select') as USelect;
    await el.updateComplete;
    el.shadowRoot!.querySelector<HTMLElement>('.container')!.click();
    await settle(el);
    expect(expanded(el)).toBe('true');
    expect(visibleOptions(el)).toEqual(['loading']);

    el.searchable = true;
    el.filter = 'none';
    el.replaceChildren(...['', 'a', 'b'].map((v) => {
      const o = document.createElement('u-option');
      o.setAttribute('value', v);
      o.textContent = v || 'None';
      return o;
    }));
    await settle(el);

    expect(expanded(el), 'still open').toBe('true');
    expect(visibleOptions(el)).toEqual(['', 'a', 'b']);
  });

  it('searchable 을 끄며 옵션을 바꿔도 열린 목록에 새 옵션이 선다', async () => {
    document.body.innerHTML = '<u-select searchable><u-option value="loading">Loading…</u-option></u-select>';
    const el = document.querySelector('u-select') as USelect;
    await el.updateComplete;
    el.shadowRoot!.querySelector<HTMLElement>('.container')!.click();
    await settle(el);
    expect(expanded(el)).toBe('true');

    el.searchable = false;
    el.replaceChildren(...['a', 'b'].map((v) => {
      const o = document.createElement('u-option');
      o.setAttribute('value', v);
      o.textContent = v;
      return o;
    }));
    await settle(el);

    expect(expanded(el), 'still open').toBe('true');
    expect(visibleOptions(el)).toEqual(['a', 'b']);
  });

  it('열린 채 searchable 을 켜고, 첫 옵션을 재사용해 값과 글을 바꾸고 나머지를 더한다(React 의 재조정 꼴)', async () => {
    document.body.innerHTML = '<u-select><u-option value="loading">Loading…</u-option></u-select>';
    const el = document.querySelector('u-select') as USelect;
    await el.updateComplete;
    el.shadowRoot!.querySelector<HTMLElement>('.container')!.click();
    await settle(el);
    expect(visibleOptions(el)).toEqual(['loading']);

    const first = el.querySelector('u-option')!;
    first.setAttribute('value', '');
    first.textContent = 'None';
    for (const v of ['a', 'b']) {
      const o = document.createElement('u-option');
      o.setAttribute('value', v);
      o.textContent = v;
      el.append(o);
    }
    el.searchable = true;
    el.filter = 'none';
    await settle(el);

    expect(expanded(el), 'still open').toBe('true');
    expect(visibleOptions(el)).toEqual(['', 'a', 'b']);
  });

  it('선택돼 있던 로드 옵션이 같은 갱신에서 빠지고 value 가 바뀌어도 열린 목록에 새 옵션이 선다(스크롤 상자 안)', async () => {
    document.body.innerHTML = `<div style="height:400px;overflow-y:auto"><div style="height:120px"></div>
      <u-select label="Lot" value="loading"><u-option value="loading">Loading…</u-option></u-select>
      <div style="height:600px"></div></div>`;
    const el = document.querySelector('u-select') as USelect;
    await el.updateComplete;
    el.shadowRoot!.querySelector<HTMLElement>('.container')!.click();
    await settle(el);
    expect(expanded(el)).toBe('true');
    expect(visibleOptions(el)).toEqual(['loading']);

    // React 가 한 커밋에서 하는 일: 속성 · 리스너 · value 를 바꾸고, 키가 다른 옵션이라 옛 요소를 빼고 새 요소를 넣는다.
    el.searchable = true;
    el.filter = 'none';
    el.loading = false;
    el.addEventListener('query-change', () => {});
    el.value = '';
    el.querySelector('u-option')!.remove();
    for (const [v, t] of [['', 'None'], ['LOT-1', 'LOT-1']]) {
      const o = document.createElement('u-option');
      o.setAttribute('value', v);
      o.textContent = t;
      el.append(o);
    }
    await settle(el);

    expect(expanded(el), 'still open').toBe('true');
    expect(visibleOptions(el)).toEqual(['', 'LOT-1']);
  });
});
