import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/auto-scroll/UAutoScroll.js';
import type { UAutoScroll } from '../../src/components/auto-scroll/UAutoScroll.js';

/**
 * `u-auto-scroll mode="item"` — 흐르지 않고 한 항목씩 넘긴다: 다음 항목의 윗변에서 멈추고 `pause` 만큼 머문다. 멀리서 읽는
 * 보드에서 읽히는 것은 멈춘 동안이다. 꽂힌 요소가 목록 하나면 그 자식들이 항목이다.
 * NEGATIVE: 기본(`continuous`)은 항목 경계와 무관한 위치들을 지난다.
 */
describe('u-auto-scroll item mode', () => {
  // 시계 · 타이머 · 프레임을 몰아서 잰다 — 부하가 걸린 실행에서 늦은 프레임을 «멈춤» 으로 세지 않는다. 관찰자는 진짜 프레임에 답한다.
  const nextFrame = window.requestAnimationFrame.bind(window);
  const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => nextFrame(r)); };
  beforeEach(() => { document.body.innerHTML = ''; });
  afterEach(() => { vi.useRealTimers(); });

  async function mount(attrs: string, wrapped = false): Promise<UAutoScroll> {
    document.body.innerHTML = `<button id="away">away</button>`;
    await userEvent.hover(document.getElementById('away')!);
    vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
    const rows = Array.from({ length: 12 }, (_, i) => `<div style="height: 50px">row ${i + 1}</div>`).join('');
    document.body.insertAdjacentHTML('beforeend',
      `<u-auto-scroll ${attrs} style="height: 200px; width: 300px;">${wrapped ? `<section>${rows}</section>` : rows}</u-auto-scroll>`);
    const el = document.querySelector('u-auto-scroll') as UAutoScroll;
    await el.updateComplete;
    await settle();
    return el;
  }

  // 멈춘 자리 — 같은 값이 `pause` 의 절반 넘게 이어진 곳. 미끄러짐의 감속 끝은 1px 안에서 100ms 넘게 머물러(반올림한 값이 그대로다)
  // «연달아 셋» 으로 세면 꼬리를 멈춤으로 잘못 센다.
  const PAUSE = 600;
  function stops(el: UAutoScroll, window = 4000, every = 25): number[] {
    const seen: Array<[t: number, v: number]> = [];
    for (let t = 0; t < window; t += every) { seen.push([t, Math.round(el.scrollTop)]); vi.advanceTimersByTime(every); }
    const held: number[] = [];
    let from = 0;
    for (let i = 1; i < seen.length; i++) {
      if (seen[i][1] !== seen[i - 1][1]) { from = i; continue; }
      if (seen[i][0] - seen[from][0] >= PAUSE / 2 && held[held.length - 1] !== seen[i][1]) held.push(seen[i][1]);
    }
    return held;
  }

  it('stops on item boundaries, one item at a time', async () => {
    const el = await mount(`mode="item" pause="${PAUSE}"`);
    const held = stops(el);
    expect(held.length).toBeGreaterThanOrEqual(3);
    for (const top of held) expect(top % 50).toBe(0);
    const forward = held.filter((v) => v > 0);
    // 한 번에 한 항목 — 연이은 멈춤 사이가 항목 하나(50px)다(끝은 남은 거리만큼).
    for (let i = 1; i < forward.length; i++) {
      if (forward[i] > forward[i - 1]) expect(forward[i] - forward[i - 1]).toBe(50);
    }
  });

  it('steps through a wrapping list’s children', async () => {
    const el = await mount(`mode="item" pause="${PAUSE}"`, true);
    const held = (stops(el)).filter((v) => v > 0);
    expect(held.length).toBeGreaterThanOrEqual(2);
    expect(held[0]).toBe(50);
  });

  it('NEGATIVE: continuous mode passes through positions between item boundaries', async () => {
    const el = await mount('speed="120" pause="100"');
    const seen: number[] = [];
    for (let i = 0; i < 40; i++) { seen.push(Math.round(el.scrollTop)); vi.advanceTimersByTime(25); }
    expect(seen.some((v) => v % 50 !== 0)).toBe(true);
  });
});
