import { describe, it, expect, afterEach } from 'vitest';
import { userEvent, page } from 'vitest/browser';
import '../../src/index.js';
import type { UOption } from '../../src/components/option/UOption.js';
import type { USelect } from '../../src/components/select/USelect.js';

/**
 * `u-select` 의 비활성은 옵션을 막지만 옵션 «자신» 의 `disabled` 를 덮어쓰지 않는다 — select 가 풀리면 옵션은
 * 작성자가 준 상태로 돌아간다. 잠긴 채 처음 그려진 폼(저장 중)이 풀린 뒤에도 고를 수 있어야 한다.
 */
afterEach(() => document.body.replaceChildren());

const settle = async () => {
  const els = [...document.querySelectorAll('*')].filter((e) => e.tagName.includes('-')) as Array<HTMLElement & { updateComplete?: Promise<unknown> }>;
  await Promise.all(els.map((e) => e.updateComplete));
  await new Promise((r) => setTimeout(r, 30));
};

async function mount(selectAttrs: string, wrap = (inner: string) => inner) {
  document.body.innerHTML = wrap(
    `<u-select aria-label="Staff" ${selectAttrs}><u-option value="a">Kim</u-option><u-option value="b" disabled>Lee</u-option></u-select>`,
  );
  await settle();
  const select = document.querySelector<USelect>('u-select')!;
  const [a, b] = [...document.querySelectorAll<UOption>('u-option')];
  return { select, a, b };
}

describe('u-select — 비활성과 옵션', () => {
  it('🔴잠긴 채 처음 그려진 select 를 풀면 옵션이 다시 고를 수 있게 된다', async () => {
    const { select, a } = await mount('disabled');
    expect(a.disabled, '잠긴 동안은 막힌다').toBe(true);
    select.disabled = false;
    await settle();
    expect(a.disabled).toBe(false);
    expect(a.getAttribute('aria-disabled')).toBe('false');
  });

  it('🔴작성자가 막은 옵션은 select 가 잠겼다 풀려도 막힌 채다', async () => {
    const { select, a, b } = await mount('');
    expect(b.disabled, 'select 가 켜져 있으면 작성자의 선언이 그대로다').toBe(true);
    select.disabled = true;
    await settle();
    select.disabled = false;
    await settle();
    expect(a.disabled).toBe(false);
    expect(b.disabled).toBe(true);
  });

  it('🔴조상 fieldset 을 풀어도 옵션이 따라온다', async () => {
    const { a, b } = await mount('', (inner) => `<fieldset disabled>${inner}</fieldset>`);
    expect(a.disabled).toBe(true);
    document.querySelector('fieldset')!.disabled = false;
    await settle();
    expect(a.disabled).toBe(false);
    expect(b.disabled).toBe(true);
  });

  it('🔴풀린 뒤 옵션을 실제로 눌러 고를 수 있다', async () => {
    const { select, a } = await mount('disabled');
    select.disabled = false;
    await settle();
    await userEvent.click(page.getByRole('combobox'));
    await settle();
    await userEvent.click(a);
    await settle();
    expect(select.value).toBe('a');
  });

  it('잠긴 select 에서 뺀 옵션은 자기 상태로 돌아간다', async () => {
    const { select, a } = await mount('disabled');
    a.remove();
    await settle();
    expect(a.disabled).toBe(false);
    expect(select.disabled).toBe(true);
  });
});
