import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/index.js';
import type { UTooltip } from '../../src/components/tooltip/UTooltip.js';

/**
 * 비대화형 도움말은 글일 뿐이라 클릭을 먹지 않는다. 초점으로 열린 도움말은 초점이 남아 있는 동안 떠 있으므로, 그 밑의
 * 컨트롤(윗줄의 단추)이 포인터로 눌려야 한다. 대화형(`interactive`) 도움말은 그대로 포인터를 받는다.
 */
afterEach(() => document.body.replaceChildren());

const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));

async function mount(tooltipAttrs = '') {
  document.body.innerHTML = `
    <div style="padding:80px 40px;display:flex;flex-direction:column;align-items:flex-start;gap:4px">
      <button id="above" style="height:32px;width:220px">Above</button>
      <button id="anchor" style="height:32px;width:220px">Anchor</button>
    </div>
    <u-tooltip for="#anchor" placement="top" ${tooltipAttrs}>A reason long enough to cover the button above it</u-tooltip>`;
  const tip = document.querySelector('u-tooltip') as UTooltip;
  await tip.updateComplete;
  document.getElementById('anchor')!.focus();
  await wait(400);
  return tip;
}

const centre = (el: Element) => {
  const r = el.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2] as const;
};

describe('u-tooltip — 클릭 통과', () => {
  it('🔴초점으로 열린 도움말 밑의 단추가 첫 클릭에 눌린다', async () => {
    const tip = await mount();
    const above = document.getElementById('above')!;
    const box = tip.getBoundingClientRect();
    const [x, y] = centre(above);
    expect(tip.open).toBe(true);
    expect(x > box.left && x < box.right && y > box.top && y < box.bottom, '도움말이 윗단추를 덮는 배치').toBe(true);
    expect(document.elementFromPoint(x, y), '덮여 있어도 닿는 것은 단추다').toBe(above);
    let clicks = 0;
    above.addEventListener('click', () => clicks++);
    await userEvent.click(above);
    expect(clicks).toBe(1);
  }, 8000);

  it('대화형 도움말은 포인터를 받는다', async () => {
    const tip = await mount('interactive');
    const [x, y] = centre(document.getElementById('above')!);
    expect(document.elementFromPoint(x, y)).toBe(tip);
  });
});
