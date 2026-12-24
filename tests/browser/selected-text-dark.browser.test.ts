import { afterEach, expect, it } from 'vitest';
import '../../src/index.js';
import { Theme } from '../../src/utilities/Theme.js';

/**
 * The text of a selected tree item, menu item and outlined radio button is the accent mixed toward the page's ink. Mixing in black on
 * a dark page sank it into the background (measured 2.2:1 on the tree). Light keeps its mix.
 */
const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
const rgb = (color: string) => {
  canvas.clearRect(0, 0, 1, 1);
  canvas.fillStyle = color;
  canvas.fillRect(0, 0, 1, 1);
  return [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)];
};
const luminance = (color: string) => rgb(color).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

afterEach(() => { Theme.override(null); document.documentElement.removeAttribute('theme'); document.body.replaceChildren(); });

for (const theme of ['light', 'dark'] as const) {
  it(`selected text reads at 4.5:1 or better — ${theme}`, async () => {
    Theme.init();
    Theme.override(theme);
    document.body.innerHTML = `<u-tree selectable><u-tree-item selected>A</u-tree-item></u-tree>
      <u-menu-item selected indicator="highlight">B</u-menu-item>
      <u-radio type="button" appearance="outlined" value="c"><u-option value="c">C</u-option><u-option value="d">D</u-option></u-radio>`;
    await new Promise((r) => setTimeout(r, 50));
    await new Promise((r) => setTimeout(r, 400));
    const page = getComputedStyle(document.documentElement).getPropertyValue('--u-bg-color');
    for (const tag of ['u-tree-item', 'u-menu-item']) {
      const cs = getComputedStyle(document.querySelector(tag)!.shadowRoot!.querySelector('.header')!);
      expect(cs.backgroundColor, tag).not.toBe('rgba(0, 0, 0, 0)');
      expect(contrast(cs.color, cs.backgroundColor), `${tag} ${cs.color} on ${cs.backgroundColor}`).toBeGreaterThan(4.5);
    }
    expect(contrast(getComputedStyle(document.querySelector('u-option')!).color, page.trim()), 'u-radio').toBeGreaterThan(4.5);
  });
}
