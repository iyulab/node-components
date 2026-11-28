/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, beforeEach, afterEach, afterAll } from 'vitest';
import '../../src/index.js';
import { forcedColors, shot, expectPaintMode, type Shot } from './forced-colors.js';

/**
 * **강제 색 모드(Windows 고대비)에서도 상태가 구분된다** — 켬/끔 · 선택 · 무효를 픽셀로 잰다.
 *
 * 강제 색 모드는 배경·테두리 색을 시스템 색으로 덮는다 — 상태를 «배경색만» 으로 그리면 두 상태가 같은 화면이 된다.
 * 같은 컨트롤을 두 상태로 그려 그 상자 안팎(바깥 4px 포함)의 픽셀이 다른지 잰다. 보통 모드의 차이 > 0 을 함께 단언한다
 * (측정이 상태를 보는지의 자기 점검).
 */
function regionDiff(a: Shot, b: Shot, r: DOMRect, pad = 4): number {
  const s = a.scale;
  let diff = 0;
  for (let y = Math.max(0, Math.floor((r.top - pad - a.top) * s)); y < Math.ceil((r.bottom + pad - a.top) * s); y++) {
    for (let x = Math.max(0, Math.floor((r.left - pad - a.left) * s)); x < Math.ceil((r.right + pad - a.left) * s); x++) {
      const i = (y * a.width + x) * 4;
      if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 60) diff++;
    }
  }
  return diff;
}

type Case = { name: string; html: string; part: (h: HTMLElement) => Element | null; toggle: (h: HTMLElement) => void };

const CASES: Case[] = [
  { name: 'u-checkbox 체크', html: '<u-checkbox>동의</u-checkbox>', part: (h) => h.shadowRoot!.querySelector('.checkbox'), toggle: (h) => ((h as unknown as { checked: boolean }).checked = true) },
  {
    name: 'u-radio type="button" 고름',
    html: '<u-radio type="button" aria-label="수단"><u-option value="a">가</u-option><u-option value="b">나</u-option></u-radio>',
    part: (h) => h.querySelector('u-option'),
    toggle: (h) => ((h as unknown as { value: string }).value = 'a'),
  },
  { name: 'u-switch 켬',html: '<u-switch>알림</u-switch>', part: (h) => h.shadowRoot!.querySelector('.track'), toggle: (h) => ((h as unknown as { checked: boolean }).checked = true) },
  { name: 'u-input 무효', html: '<u-input label="이름" value="x"></u-input>', part: (h) => h.shadowRoot!.querySelector('.container'), toggle: (h) => h.setAttribute('invalid', '') },
  { name: 'u-textarea 무효', html: '<u-textarea label="메모" value="x"></u-textarea>', part: (h) => h.shadowRoot!.querySelector('.container'), toggle: (h) => h.setAttribute('invalid', '') },
  { name: 'u-select 무효', html: '<u-select label="상태"><u-option value="a">가</u-option></u-select>', part: (h) => h.shadowRoot!.querySelector('.container'), toggle: (h) => h.setAttribute('invalid', '') },
];

let stage: HTMLElement | undefined;
beforeEach(() => window.scrollTo(0, 0));
afterEach(() => stage?.remove());
afterAll(() => forcedColors(false));

/**
 * 색 모드를 켠 «뒤에» 새 상자를 붙이고 그 안에 그린다. 모드를 바꾸기 전에 있던 요소(와 그 자손)는 에뮬레이션이 다시
 * 칠하지 않아, 강제 색을 쟀다고 말하면서 보통 화면을 재게 된다.
 */
async function mount(html: string, forced: boolean): Promise<HTMLElement> {
  await forcedColors(forced);
  stage?.remove();
  stage = document.createElement('div');
  stage.style.cssText = 'padding:24px;width:360px';
  document.body.append(stage);
  stage.innerHTML = html;
  return stage;
}

async function measure(c: Case, forced: boolean): Promise<number> {
  const host = (await mount(c.html, forced)).firstElementChild as HTMLElement & { updateComplete?: Promise<unknown> };
  await host.updateComplete;
  await new Promise((r) => setTimeout(r, 300));
  const part = c.part(host);
  if (!part) throw new Error(`${c.name}: part not found`);
  const rect = part.getBoundingClientRect();
  const off = await shot(stage!);
  c.toggle(host);
  await host.updateComplete;
  await new Promise((r) => setTimeout(r, 400));
  const on = await shot(stage!);
  expectPaintMode(forced);
  return regionDiff(off, on, rect);
}

/** 두 픽셀의 WCAG 대비 */
function contrastAt(img: Shot, a: [number, number], b: [number, number]): number {
  const lum = ([x, y]: [number, number]) => {
    const i = (Math.round((y - img.top) * img.scale) * img.width + Math.round((x - img.left) * img.scale)) * 4;
    const [r, g, bl] = [0, 1, 2].map((k) => {
      const c = img.data[i + k] / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (hi + 0.05) / (lo + 0.05);
}

describe('강제 색 모드 — 상태가 구분된다', () => {
  // 라디오 표식은 «안의 점» 이 상태를 말한다 — 점의 한가운데와, 점과 테두리 사이의 한 점을 잰다. 옵션 전체의 픽셀 차이는
  // 카드형의 틀 색이나 가장자리 몇 픽셀만으로도 «다르다» 가 되어 점이 사라진 것을 못 본다.
  for (const type of ['default', 'card'] as const) {
    for (const forced of [false, true]) {
      it(`u-radio type="${type}" ${forced ? '강제 색' : '보통'} 모드: 고른 표식에만 점이 3:1 이상으로 보인다`, async () => {
        const root = await mount(
          `<u-radio type="${type}" aria-label="수단" value="a"><u-option value="a">가</u-option><u-option value="b">나</u-option></u-radio>`,
          forced,
        );
        await new Promise((r) => setTimeout(r, 600));
        const [selected, other] = [...root.querySelectorAll('u-option')].map((o) => {
          const r = o.shadowRoot!.querySelector('.radio-marker')!.getBoundingClientRect();
          const center: [number, number] = [r.left + r.width / 2, r.top + r.height / 2];
          const ringGap: [number, number] = [center[0] + r.width * 0.28, center[1]];
          return { center, ringGap };
        });
        const img = await shot(root);
        expectPaintMode(forced);
        expect(contrastAt(img, selected.center, selected.ringGap), '고른 표식의 점').toBeGreaterThanOrEqual(3);
        expect(contrastAt(img, other.center, other.ringGap), '안 고른 표식은 비어 있다').toBeLessThan(1.5);
      });
    }
  }

  for (const c of CASES) {
    it(`${c.name}: 보통 모드에서도 · 강제 색 모드에서도 두 상태의 화면이 다르다`, async () => {
      expect(await measure(c, false), `${c.name} 보통 모드`).toBeGreaterThan(0);
      expect(await measure(c, true), `${c.name} 강제 색 모드`).toBeGreaterThan(0);
    });
  }
});
