import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';

/**
 * `u-icon-button` 은 정사각형이다 — 문서가 그렇게 말하고, 툴바의 같은 줄에 선 글자 단추와 높이가 같아야 한다.
 * 테마 없이 flex 줄에 홀로 둔 크기를 잰다(바깥 여백과 안쪽 `u-button` 여백이 겹쳐 78×68 이던 자리).
 */
afterEach(() => document.body.replaceChildren());

const settle = async () => {
  const walk = async (root: ParentNode) => {
    for (const el of root.querySelectorAll('*')) {
      await (el as HTMLElement & { updateComplete?: Promise<unknown> }).updateComplete;
      if (el.shadowRoot) await walk(el.shadowRoot);
    }
  };
  await walk(document);
  await new Promise((r) => setTimeout(r, 80));
};

async function sizes(density?: string) {
  document.body.innerHTML = `<div style="display:flex;align-items:center;gap:8px${density ? `;--u-density:${density}` : ''}">
    <u-icon-button id="icon" name="x" lib="internal" aria-label="Close"></u-icon-button>
    <u-button id="text">Save</u-button></div>`;
  await settle();
  const box = (id: string) => {
    const r = document.getElementById(id)!.getBoundingClientRect();
    return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 };
  };
  return { icon: box('icon'), text: box('text') };
}

describe('u-icon-button size', () => {
  // The height a text button's own formula gives (line 1.5em + padding 2 × 0.5em + border 2px) — computed, not read from a
  // text button, whose measured height moves with the font that happens to be loaded.
  for (const [density, expected] of [[undefined, 37], ['12px', 32], ['18px', 47]] as const) {
    it(`is a square of the text button's height at density ${density ?? 'default'}`, async () => {
      const { icon, text } = await sizes(density);
      const note = `icon ${icon.w}×${icon.h} · text button ${text.w}×${text.h}`;
      expect(icon, note).toEqual({ w: expected, h: expected });
    });
  }
});
