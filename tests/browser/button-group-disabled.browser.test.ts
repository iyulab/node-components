import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import type { UButton } from '../../src/components/button/UButton.js';
import type { UButtonGroup } from '../../src/components/button-group/UButtonGroup.js';

/** `u-button-group` 의 비활성은 버튼을 막지만 버튼 «자신» 의 `disabled` 를 덮어쓰지 않는다. */
afterEach(() => document.body.replaceChildren());

const settle = async () => {
  const els = [...document.querySelectorAll('*')].filter((e) => e.tagName.includes('-')) as Array<HTMLElement & { updateComplete?: Promise<unknown> }>;
  await Promise.all(els.map((e) => e.updateComplete));
  await new Promise((r) => setTimeout(r, 30));
};

async function mount(groupAttrs = '') {
  document.body.innerHTML = `<u-button-group ${groupAttrs}><u-button>Save</u-button><u-button disabled>Delete</u-button></u-button-group>`;
  await settle();
  const group = document.querySelector<UButtonGroup>('u-button-group')!;
  const [save, remove] = [...document.querySelectorAll<UButton>('u-button')];
  return { group, save, remove };
}

describe('u-button-group — 비활성과 버튼', () => {
  it('🔴켜진 묶음 안에서 작성자가 막은 버튼은 막힌 채다', async () => {
    const { save, remove } = await mount();
    expect(save.disabled).toBe(false);
    expect(remove.disabled).toBe(true);
  });

  it('묶음을 막았다 풀면 각 버튼이 자기 상태로 돌아간다', async () => {
    const { group, save, remove } = await mount('disabled');
    expect([save.disabled, remove.disabled]).toEqual([true, true]);
    group.disabled = false;
    await settle();
    expect([save.disabled, remove.disabled]).toEqual([false, true]);
  });

  it('막힌 묶음에서 뺀 버튼은 자기 상태로 돌아간다', async () => {
    const { save } = await mount('disabled');
    save.remove();
    await settle();
    expect(save.disabled).toBe(false);
  });
});
