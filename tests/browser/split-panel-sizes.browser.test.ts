import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/split-panel/USplitPanel.js';
import type { USplitPanel } from '../../src/components/split-panel/USplitPanel.js';

/**
 * `u-split-panel` 의 크기 — 패널 자신의 CSS 한도 · 고정 패널(px) · 이 기기 기억.
 *
 * 업무 화면의 «목록 | 읽기 패널» 은 ⑴ 한 패널이 0 까지 줄지 않고(하한 · 상한) ⑵ 사람이 정한 px 폭이 창 크기와
 * 상관없이 서고 ⑶ 다시 열면 같은 크기여야 한다. 셋 다 실제 배치(getBoundingClientRect)로 잰다.
 */

const W = 360; // 호스트 폭 — 핸들 24px 를 빼면 패널 몫은 336px
const HANDLE = 24;

async function mount(html: string): Promise<USplitPanel> {
  document.body.innerHTML = `<div style="padding:20px">${html}</div>`;
  await new Promise((r) => setTimeout(r, 80));
  return document.querySelector('u-split-panel') as USplitPanel;
}

const handle = (host: HTMLElement) => host.shadowRoot!.querySelector<HTMLElement>('[part~="splitter"]')!;
const widths = (host: HTMLElement) => Array.from(host.children).map((p) => Math.round(p.getBoundingClientRect().width));
const aria = (h: HTMLElement) => ['now', 'min', 'max'].map((k) => h.getAttribute(`aria-value${k}`));

function drag(host: HTMLElement, dx: number) {
  const h = handle(host);
  h.setPointerCapture = () => {};
  h.releasePointerCapture = () => {};
  const box = h.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const init = { bubbles: true, composed: true, pointerId: 1, button: 0, clientY: box.top + 10 };
  h.dispatchEvent(new PointerEvent('pointerdown', { ...init, clientX: x }));
  h.dispatchEvent(new PointerEvent('pointermove', { ...init, clientX: x + dx }));
  h.dispatchEvent(new PointerEvent('pointerup', { ...init, clientX: x + dx }));
}

const settle = () => new Promise((r) => setTimeout(r, 30));

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

describe('u-split-panel — 패널의 CSS 한도', () => {
  const LIMITED = `<u-split-panel style="width:${W}px;height:120px">
    <div style="min-inline-size:100px">A</div><div style="min-inline-size:80px;max-inline-size:200px">B</div></u-split-panel>`;

  it('처음 배치부터 한도를 지킨다 — 상한에 닿은 패널 대신 옆 패널이 남는 공간을 갖는다', async () => {
    const host = await mount(LIMITED);
    // 50:50 이면 168 씩이지만 B 는 200 을 넘지 않고, 그보다 작으니 그대로 — 그런데 A 의 하한 100 도 지켜진다.
    expect(widths(host)).toEqual([168, 168]);
  });

  it('끌어도 패널이 한도 밖으로 가지 않는다(앞 패널의 하한 · 뒤 패널의 상한과 하한)', async () => {
    const host = await mount(LIMITED);
    drag(host, -200);
    await settle();
    expect(widths(host), 'A 의 하한').toEqual([136, 200]); // B 의 상한 200 이 먼저 닿는다: A = 336 - 200
    drag(host, 300);
    await settle();
    expect(widths(host), 'B 의 하한').toEqual([256, 80]);
  });

  it('Home/End 는 한도까지이고, 핸들의 값도 한도를 말한다', async () => {
    const host = await mount(LIMITED);
    const h = handle(host);
    // 앞 패널이 머물 수 있는 범위 = [max(100, 336-200), 336-80] = [136, 256] — 336 의 몫으로.
    expect(aria(h)).toEqual(['50', '40.5', '76.2']);
    h.focus();
    await userEvent.keyboard('{Home}');
    expect(widths(host)).toEqual([136, 200]);
    await userEvent.keyboard('{End}');
    expect(widths(host)).toEqual([256, 80]);
    expect(aria(h)[0]).toBe('76.2');
  });

  it('창이 좁아져도 하한은 브라우저가 지킨다', async () => {
    const host = await mount(LIMITED);
    host.style.width = '224px'; // 패널 몫 200
    await settle();
    const [a, b] = widths(host);
    expect(a).toBeGreaterThanOrEqual(100);
    expect(b).toBeGreaterThanOrEqual(80);
    expect(a + b).toBe(200);
  });

  it('% 한도는 호스트 크기에 대고 푼다', async () => {
    const host = await mount(`<u-split-panel style="width:${W}px;height:120px">
      <div style="min-inline-size:50%">A</div><div>B</div></u-split-panel>`);
    drag(host, -150);
    await settle();
    expect(widths(host)[0]).toBe(W / 2);
  });
});

describe('u-split-panel — 고정 패널', () => {
  const FIXED = `<u-split-panel fixed="end" fixed-size="120" style="width:${W}px;height:120px">
    <div style="min-inline-size:100px">list</div><div style="min-inline-size:80px">reader</div></u-split-panel>`;

  it('fixed-size 의 px 로 서고, 창 폭이 바뀌면 나머지 패널이 늘고 준다', async () => {
    const host = await mount(FIXED);
    expect(widths(host)).toEqual([W - HANDLE - 120, 120]);
    host.style.width = '300px';
    await settle();
    expect(widths(host)).toEqual([300 - HANDLE - 120, 120]);
  });

  it('창이 너무 좁으면 고정 패널이 자기 하한까지 먼저 양보한다', async () => {
    const host = await mount(FIXED);
    host.style.width = `${HANDLE + 100 + 100}px`; // 패널 몫 200: list 의 하한 100 이 남고 reader 가 100 으로
    await settle();
    expect(widths(host)).toEqual([100, 100]);
  });

  it('끌면 고정 패널의 px 가 바뀌고, 그 px 가 창 크기 변화에도 남는다 · shift-end 가 크기를 싣는다', async () => {
    const host = await mount(FIXED);
    let sizes: number[] = [];
    host.addEventListener('shift-end', (e) => { sizes = (e as CustomEvent).detail.sizes; });
    drag(host, -40); // 선을 왼쪽으로 — 끝 패널이 커진다
    await settle();
    expect(widths(host)).toEqual([W - HANDLE - 160, 160]);
    expect(sizes.map(Math.round)).toEqual([W - HANDLE - 160, 160]);
    host.style.width = '400px';
    await settle();
    expect(widths(host)[1]).toBe(160);
  });

  it('방향키 한 걸음은 16px 이다', async () => {
    const host = await mount(FIXED);
    handle(host).focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(widths(host)[1]).toBe(136);
  });

  it('fixed-size 가 없으면 비율로 잰 크기에서 시작한다', async () => {
    const host = await mount(`<u-split-panel fixed="start" default-ratio="25,75" style="width:${W}px;height:120px"><div>A</div><div>B</div></u-split-panel>`);
    expect(widths(host)).toEqual([84, 252]);
    host.style.width = '400px';
    await settle();
    expect(widths(host)[0], '처음 크기는 px 로 굳지 않고 비율을 따른다 — 고정은 끌거나 fixed-size 로').toBe(94);
  });
});

describe('u-split-panel — autosave', () => {
  it('끌어 정한 크기를 이 기기에 남기고, 다시 그리면 첫 배치부터 그 크기다 · 두 번 누르면 지운다', async () => {
    const html = `<u-split-panel autosave="inbox" fixed="end" fixed-size="120" style="width:${W}px;height:120px"><div>list</div><div>reader</div></u-split-panel>`;
    let host = await mount(html);
    drag(host, -60);
    await settle();
    expect(widths(host)[1]).toBe(180);
    expect(JSON.parse(localStorage.getItem('u-split-panel:inbox')!).fixed).toBeCloseTo(180, 0);

    host = await mount(html);
    expect(widths(host)[1]).toBe(180);

    handle(host).dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await settle();
    expect(widths(host)[1]).toBe(120);
    expect(localStorage.getItem('u-split-panel:inbox')).toBeNull();
  });

  it('비율 패널은 비율을 남긴다(키보드도 shift-end 마다)', async () => {
    const html = `<u-split-panel autosave="split" style="width:${W}px;height:120px"><div>A</div><div>B</div></u-split-panel>`;
    let host = await mount(html);
    handle(host).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(JSON.parse(localStorage.getItem('u-split-panel:split')!).ratio).toEqual([55, 45]);
    host = await mount(html);
    expect(host.getAttribute('ratio')).toBe('55,45');
  });

  it('깨진 기억은 무시하고 처음 크기로 선다', async () => {
    localStorage.setItem('u-split-panel:bad', '{not json');
    const host = await mount(`<u-split-panel autosave="bad" style="width:${W}px;height:120px"><div>A</div><div>B</div></u-split-panel>`);
    expect(widths(host)).toEqual([168, 168]);
  });
});
