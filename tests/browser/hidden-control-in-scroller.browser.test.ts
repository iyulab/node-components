/// <reference types="@vitest/browser-playwright" />
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../src/index.js';
import { pressTab } from './tab.js';

/**
 * 초점을 받는 것을 절대 배치했으면 기준 상자는 그 요소 안에 있다 — 바깥이면 스크롤 칸이 그것을 제 내용으로 보지 않아
 * 초점이 가도 따라 구르지 않는다(WCAG 2.4.11).
 */
const TAGS = Object.keys(import.meta.glob('../../src/components/*/U*.ts'))
  .filter((path) => !path.endsWith('.styles.ts'))
  .map((path) => `u-${path.split('/').at(-2)!}`)
  .filter((tag) => customElements.get(tag));

const frames = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };

beforeEach(() => window.scrollTo(0, 0));
afterEach(() => { document.body.replaceChildren(); });

/** 기준 상자가 static 인 스크롤 칸 — 그 바깥에 자리를 잡은 상자가 있다(옆 패널의 본문이 이 꼴이다). */
function scroller(content: string, gap = 400): HTMLElement {
  document.body.innerHTML = `<div style="position: relative"><div class="body" style="height: 200px; overflow: auto">
    <button>first</button><div style="height: ${gap}px"></div>${content}</div></div>`;
  return document.querySelector<HTMLElement>('.body')!;
}

describe('a control below the fold of a scroller', () => {
  for (const tag of ['u-checkbox', 'u-switch']) {
    for (const way of ['Tab', 'focus()'] as const) {
      it(`${tag} — ${way} 로 가면 칸이 따라 구른다`, async () => {
        const body = scroller(`<${tag}>Agree</${tag}>`);
        const el = body.querySelector<HTMLElement>(tag)!;
        await frames();
        if (way === 'Tab') {
          body.querySelector('button')!.focus();
          await pressTab();
        } else el.focus();
        await frames();
        expect(el.matches(':focus-within')).toBe(true);
        const box = body.getBoundingClientRect();
        const at = el.getBoundingClientRect();
        expect(at.top, `위 ${at.top} · 칸 ${box.top}`).toBeGreaterThanOrEqual(box.top);
        expect(at.bottom, `아래 ${at.bottom} · 칸 ${box.bottom}`).toBeLessThanOrEqual(box.bottom + 1);
      });
    }
  }
});

describe('a focusable control placed absolutely belongs to its element', () => {
  it('대상을 읽었다', () => expect(TAGS.length).toBeGreaterThan(50));

  it('기준 상자가 요소 밖에 있는 것이 없다', async () => {
    const body = scroller(TAGS.map((tag) => `<${tag} label="Name" description="Help">Text</${tag}>`).join(''), 0);
    await frames(6);
    const holds = (el: Element): boolean => {
      const { position, transform, contain } = getComputedStyle(el);
      return position !== 'static' || transform !== 'none' || /paint|layout|strict|content/.test(contain);
    };
    const loose: string[] = [];
    for (const tag of TAGS) {
      const host = body.querySelector<HTMLElement>(`:scope > ${tag}`)!;
      for (const el of host.shadowRoot?.querySelectorAll<HTMLElement>('input, button, a, select, textarea, [tabindex]') ?? []) {
        const { position, display } = getComputedStyle(el);
        if (position !== 'absolute' || display === 'none') continue;
        let box = el.assignedSlot ?? el.parentElement;
        while (box && !holds(box)) box = box.assignedSlot ?? box.parentElement;
        if (!box && !holds(host)) loose.push(`${tag} ${el.localName}.${el.className}`);
      }
    }
    expect(loose).toEqual([]);
  });
});
