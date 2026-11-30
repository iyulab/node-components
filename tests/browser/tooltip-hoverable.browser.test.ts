import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/index.js';
import type { UTooltip } from '../../src/components/tooltip/UTooltip.js';

/**
 * WCAG 1.4.13 «hoverable» — 호버로 뜬 도움말은 포인터를 그 위로 옮겨도 사라지지 않는다. 비대화형 도움말은 포인터를
 * 통과시키므로(밑의 컨트롤이 클릭을 받는다) «위에 있는가» 를 좌표로 본다: 앵커와 도움말을 감싸는 영역 안에 머무는 동안
 * 열려 있고, 벗어나면 닫힌다.
 */
afterEach(() => document.body.replaceChildren());

const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));

async function mount(tooltipAttrs = '') {
  document.body.innerHTML = `
    <div style="padding:120px 40px 200px;display:flex;flex-direction:column;align-items:flex-start;gap:4px">
      <button id="anchor" style="height:32px;width:220px">Anchor</button>
      <button id="under" style="height:32px;width:220px">Under the tooltip</button>
      <button id="far" style="height:32px;width:220px;margin-top:120px">Far away</button>
    </div>
    <u-tooltip for="#anchor" placement="bottom" ${tooltipAttrs}>A reason that is long enough to cover the next button</u-tooltip>`;
  const tip = document.querySelector('u-tooltip') as UTooltip;
  await tip.updateComplete;
  return tip;
}

describe('u-tooltip — hoverable', () => {
  it('stays open while the pointer moves from the anchor onto the tooltip', async () => {
    const tip = await mount();
    await userEvent.hover(document.getElementById('anchor')!);
    await wait(500);
    expect(tip.open).toBe(true);
    // Under the tooltip: the pointer is over the tooltip's box, not over the anchor.
    const under = document.getElementById('under')!;
    const box = tip.shadowRoot!.querySelector('.base')!.getBoundingClientRect();
    const u = under.getBoundingClientRect();
    expect(u.top < box.bottom && u.bottom > box.top, 'the tooltip covers the next button').toBe(true);
    await userEvent.hover(under);
    await wait(300);
    expect(tip.open, 'still open with the pointer over the tooltip').toBe(true);
  }, 10000);

  it('still gives the click to the control under the tooltip', async () => {
    await mount();
    await userEvent.hover(document.getElementById('anchor')!);
    await wait(500);
    const under = document.getElementById('under')!;
    let clicks = 0;
    under.addEventListener('click', () => clicks++);
    await userEvent.click(under);
    expect(clicks).toBe(1);
  }, 10000);

  it('closes once the pointer leaves the area around the anchor and the tooltip', async () => {
    const tip = await mount();
    await userEvent.hover(document.getElementById('anchor')!);
    await wait(500);
    expect(tip.open).toBe(true);
    await userEvent.hover(document.getElementById('far')!);
    await wait(300);
    expect(tip.open).toBe(false);
  }, 10000);

  it('closes at once when the pointer leaves the anchor on the side away from the tooltip', async () => {
    const tip = await mount();
    await userEvent.hover(document.getElementById('anchor')!);
    await wait(500);
    expect(tip.open).toBe(true);
    await userEvent.hover(document.body, { position: { x: 5, y: 5 } });
    await wait(300);
    expect(tip.open).toBe(false);
  }, 10000);

  it('Escape still closes it while the pointer is held over it', async () => {
    const tip = await mount();
    await userEvent.hover(document.getElementById('anchor')!);
    await wait(500);
    await userEvent.hover(document.getElementById('under')!);
    await wait(200);
    await userEvent.keyboard('{Escape}');
    await wait(300);
    expect(tip.open).toBe(false);
  }, 10000);
});
