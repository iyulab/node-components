import { describe, it, expect, afterEach } from 'vitest';
import '../../src/assets/styles/light.css';
import '../../src/components/button/UButton.js';
import '../../src/components/icon-button/UIconButton.js';
import '../../src/components/chip/UChip.js';
import '../../src/components/steps/USteps.js';
import type { UChip } from '../../src/components/chip/UChip.js';
import type { USteps } from '../../src/components/steps/USteps.js';
import { axTree } from './ax.js';
import { expectPaintMode, forcedColors, shot } from './forced-colors.js';

afterEach(() => { document.body.replaceChildren(); });

const settle = () => new Promise((r) => setTimeout(r, 400)); // 전환(220ms) 뒤
async function mount(html: string): Promise<HTMLElement[]> {
  const box = document.createElement('div');
  box.style.cssText = 'display: inline-flex; gap: 12px; padding: 12px;';
  box.innerHTML = html;
  document.body.appendChild(box);
  await settle();
  return [...box.children] as HTMLElement[];
}

/** 위쪽 테두리 한가운데의 색. */
function borderPixel(s: Awaited<ReturnType<typeof shot>>, el: HTMLElement): number[] {
  const r = el.getBoundingClientRect();
  const x = Math.round((r.left + r.width / 2 - s.left) * s.scale);
  const y = Math.floor((r.top + 0.5 - s.top) * s.scale);
  return [...s.data.slice((y * s.width + x) * 4, (y * s.width + x) * 4 + 3)];
}
const luminance = ([r, g, b]: number[]) => {
  const f = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('a toggle button shows that it is on', () => {
  for (const appearance of ['plain', 'soft', 'outlined']) {
    it(`🔴${appearance} — the border tells on from off at 3:1 and the size does not move`, async () => {
      const [off, on] = await mount(`<u-button appearance="${appearance}" aria-pressed="false">Bold</u-button><u-button appearance="${appearance}" aria-pressed="true">Bold</u-button>`);
      const s = await shot(off.parentElement!);
      expect(contrast(borderPixel(s, on), borderPixel(s, off))).toBeGreaterThanOrEqual(3);
      expect(on.getBoundingClientRect().width).toBe(off.getBoundingClientRect().width);
      expect(on.getBoundingClientRect().height).toBe(off.getBoundingClientRect().height);
    });
  }

  it('🔴an icon button passes the look on', async () => {
    const [off, on] = await mount('<u-icon-button aria-label="Pane" aria-pressed="false"></u-icon-button><u-icon-button aria-label="Pane" aria-pressed="true"></u-icon-button>');
    const s = await shot(off.parentElement!);
    expect(contrast(borderPixel(s, on), borderPixel(s, off))).toBeGreaterThanOrEqual(3);
  });

  it('🔴React 19 writes a boolean as an empty attribute — also on', async () => {
    const [empty, on] = await mount('<u-button appearance="outlined" aria-pressed="">Bold</u-button><u-button appearance="outlined" aria-pressed="true">Bold</u-button>');
    expect(getComputedStyle(empty).backgroundColor).toBe(getComputedStyle(on).backgroundColor);
    expect(getComputedStyle(on).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  });

  it('⚪NEGATIVE — solid keeps its face: the fill is already what "on" looks like', async () => {
    const [off, on] = await mount('<u-button>Bold</u-button><u-button aria-pressed="true">Bold</u-button>');
    expect(getComputedStyle(on).backgroundColor).toBe(getComputedStyle(off).backgroundColor);
  });

  it('🔴forced colours — on and off are painted differently', async () => {
    await forcedColors(true);
    try {
      const [off, on] = await mount('<u-button appearance="outlined" aria-pressed="false">Bold</u-button><u-button appearance="outlined" aria-pressed="true">Bold</u-button>');
      expectPaintMode(true);
      const s = await shot(off.parentElement!);
      const face = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        const x = Math.round((r.left + 6 - s.left) * s.scale), y = Math.round((r.top + r.height / 2 - s.top) * s.scale);
        return [...s.data.slice((y * s.width + x) * 4, (y * s.width + x) * 4 + 3)];
      };
      expect(contrast(face(on), face(off))).toBeGreaterThanOrEqual(3);
    } finally {
      await forcedColors(false);
    }
  });
});

const names = async (role: string) => (await axTree()).filter((n) => !n.ignored && n.role?.value === role).map((n) => n.name?.value);

describe('u-chip — the remove button says what it removes', () => {
  it('🔴each chip has its own name, and it follows the text', async () => {
    const [a] = await mount('<u-chip removable>Invoice</u-chip><u-chip removable>Legal<span slot="tooltip">Help</span></u-chip>');
    expect(await names('button')).toEqual(['Remove, Invoice', 'Remove, Legal']);
    a.firstChild!.nodeValue = 'Receipt';
    await settle();
    expect((await names('button'))[0]).toBe('Remove, Receipt');
  });

  it('🔴a chip without text takes the host aria-label; with neither it stays "Remove"', async () => {
    const [a] = await mount('<u-chip removable aria-label="Starred"><u-icon></u-icon></u-chip><u-chip removable><u-icon></u-icon></u-chip>');
    expect(await names('button')).toEqual(['Remove, Starred', 'Remove']);
    a.setAttribute('aria-label', 'Pinned');
    await (a as UChip).updateComplete;
    expect((await names('button'))[0]).toBe('Remove, Pinned');
  });

  it('🔴removable turned on later, and moved in the document, still follows', async () => {
    const [a] = await mount('<u-chip>Invoice</u-chip>') as UChip[];
    a.removable = true;
    await a.updateComplete;
    document.body.append(a);
    a.firstChild!.nodeValue = 'Receipt';
    await settle();
    expect(await names('button')).toEqual(['Remove, Receipt']);
  });
});

describe('u-steps — a name that is not drawn', () => {
  it('🔴host aria-label names the list and draws nothing; it follows a change', async () => {
    const [el] = await mount('<u-steps appearance="compact" current="0" aria-label="Order A-1"></u-steps>') as USteps[];
    el.items = [{ label: 'In' }, { label: 'Out' }];
    await el.updateComplete;
    expect(await names('list')).toEqual(['Order A-1']);
    expect(el.shadowRoot!.querySelector('.label')).toBeNull();
    el.setAttribute('aria-label', 'Order A-2');
    await el.updateComplete;
    expect(await names('list')).toEqual(['Order A-2']);
  });
});
