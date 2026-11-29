import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/select/USelect.js';
import '../../src/components/option/UOption.js';
import type { USelect } from '../../src/components/select/USelect.js';
import { Locale } from '../../src/utilities/Locale.js';
import { axTree } from './ax.js';

/**
 * `u-select searchable` 의 원격 검색은 «찾는 중 · 실패 · 없음» 을 갈라 말한다. 실패(`search-error`)를 «일치하는 항목
 * 없음» 으로 말하면 사용자는 그런 항목이 없다고 읽는다.
 */
afterEach(() => {
  document.body.replaceChildren();
  Locale.set('en');
});

const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const FAILED = 'Could not search items: network error';

async function mount(attrs = '', options = ''): Promise<USelect> {
  document.body.innerHTML = `<u-select searchable filter="none" aria-label="Item" ${attrs}>${options}</u-select>`;
  const el = document.querySelector('u-select') as USelect;
  await el.updateComplete;
  return el;
}

const input = (el: USelect) => el.shadowRoot!.querySelector('input.search') as HTMLInputElement;
const noMatches = (el: USelect) => el.shadowRoot!.querySelector('.no-matches')!.textContent!.trim();
const failure = (el: USelect) => el.shadowRoot!.querySelector('.search-error')!;
const popover = (el: USelect) => el.shadowRoot!.querySelector('u-popover') as HTMLElement & { open: boolean };

async function typeInto(el: USelect, text: string) {
  input(el).focus();
  await userEvent.keyboard(text);
  await el.updateComplete;
  await wait();
}

describe('u-select 원격 검색의 실패', () => {
  it('🔴실패하면 «없음» 대신 그 문구를 상태 영역으로 알린다', async () => {
    const el = await mount();
    await typeInto(el, 'flange');
    expect(noMatches(el)).toBe('No matches');
    el.searchError = FAILED;
    await el.updateComplete;
    expect(noMatches(el), '켜는 즉시 «없음» 이 걷힌다 — 다음 타자를 기다리지 않는다').toBe('');
    expect(failure(el).textContent!.trim()).toBe(FAILED);
    expect(failure(el).getAttribute('role')).toBe('status');
    expect(failure(el).getAttribute('part')).toBe('search-error');
  });

  it('🔴불러오는 동안은 실패도 «없음» 도 말하지 않는다', async () => {
    const el = await mount();
    await typeInto(el, 'flange');
    el.searchError = FAILED;
    el.loading = true;
    await el.updateComplete;
    expect(failure(el).textContent!.trim()).toBe('');
    expect(noMatches(el)).toBe('');
    el.loading = false;
    await el.updateComplete;
    expect(failure(el).textContent!.trim()).toBe(FAILED);
  });

  it('🔴비우면 «없음» 으로 돌아간다 — 컴포넌트는 스스로 지우지 않는다', async () => {
    const el = await mount(`search-error="${FAILED}"`);
    await typeInto(el, 'flange');
    expect(el.searchError, '다음 타자에도 앱이 준 값이 남는다').toBe(FAILED);
    expect(noMatches(el)).toBe('');
    el.searchError = '';
    await el.updateComplete;
    expect(noMatches(el)).toBe('No matches');
    expect(failure(el).textContent!.trim()).toBe('');
  });

  it('🔴검색어가 없어도(처음 불러오기 실패) 보이고, 보조기술에 닿는다', async () => {
    const el = await mount(`search-error="${FAILED}"`);
    await userEvent.click(input(el));
    await wait(200);
    expect(popover(el).open).toBe(true);
    const box = failure(el).getBoundingClientRect();
    expect(box.height, '화면에 자리가 있다').toBeGreaterThan(0);
    const exposed = (await axTree()).filter((n) => !n.ignored).map((n) => n.name?.value ?? '');
    expect(exposed).toContain(FAILED);
  });

  it('비어 있으면 상태 줄이 자리를 차지하지 않는다', async () => {
    const el = await mount('', '<u-option value="a">Apple</u-option>');
    expect(getComputedStyle(failure(el)).display).toBe('none');
  });

  it('🔴선택지가 하나도 없어도 Escape 가 팝업을 닫는다', async () => {
    const el = await mount(`search-error="${FAILED}"`);
    await typeInto(el, 'x');
    expect(popover(el).open).toBe(true);
    await userEvent.keyboard('{Escape}');
    await wait(250);
    expect(popover(el).open).toBe(false);
  });
});
