import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../src/components/verdict/UVerdict.js';
import type { UVerdict, VerdictTone } from '../../src/components/verdict/UVerdict.js';
import { expectPaintMode, forcedColors } from './forced-colors.js';

async function mount(props: Partial<UVerdict> = {}, inner = ''): Promise<UVerdict> {
  const el = document.createElement('u-verdict');
  Object.assign(el, props);
  el.innerHTML = inner;
  document.body.append(el);
  await el.updateComplete;
  return el;
}
const q = (el: UVerdict, s: string) => el.shadowRoot!.querySelector<HTMLElement>(s)!;
const flashes = (el: UVerdict) => q(el, '.face').getAnimations().filter((a) => a.id === 'flash').length;

beforeEach(() => { document.body.style.margin = '20px'; });
afterEach(() => { vi.restoreAllMocks(); document.body.replaceChildren(); document.body.removeAttribute('style'); });

describe('u-verdict', () => {
  it('interrupts for what was not taken and waits its turn for the rest', async () => {
    const el = await mount();
    const live = async (tone: VerdictTone) => {
      el.tone = tone;
      await el.updateComplete;
      return q(el, '[role="status"]').getAttribute('aria-live');
    };
    expect(await live('success')).toBe('polite');
    expect(await live('pending')).toBe('polite');
    expect(await live('info')).toBe('polite');
    expect(await live('warning')).toBe('assertive');
    expect(await live('danger')).toBe('assertive');
  });

  it('reads the word, the code and the body together, and leaves the buttons out', async () => {
    const el = await mount({ tone: 'success', heading: 'Taken', code: 'A-1' }, 'Moved on.<button slot="actions">Undo</button>');
    const said = q(el, '[role="status"]');
    expect(said.getAttribute('aria-atomic')).toBe('true');
    expect(said.textContent).toContain('Taken');
    expect(said.textContent).toContain('A-1');
    expect(said.querySelector('slot:not([name])')).not.toBeNull();
    expect(said.querySelector('slot[name="actions"]')).toBeNull();
  });

  it('flashes when the outcome changes, not on first paint or on going back to nothing', async () => {
    const el = await mount({ tone: 'success', heading: 'Taken', code: 'A-1' });
    expect(flashes(el)).toBe(0);
    el.code = 'A-2';
    await el.updateComplete;
    expect(flashes(el)).toBe(1);
    el.tone = 'danger';
    await el.updateComplete;
    expect(flashes(el)).toBe(1);
    q(el, '.face').getAnimations().forEach((a) => a.cancel());
    el.tone = 'neutral';
    el.code = '';
    await el.updateComplete;
    expect(flashes(el)).toBe(0);
    el.flash();
    expect(flashes(el)).toBe(1);
  });

  it('does not flash when motion is reduced', async () => {
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => query.includes('reduced-motion') ? ({ matches: true } as MediaQueryList) : real(query));
    const el = await mount({ tone: 'success', heading: 'Taken' });
    el.tone = 'danger';
    await el.updateComplete;
    expect(flashes(el)).toBe(0);
  });

  it('draws its own mark for an outcome, none before one, and the app\'s when given', async () => {
    const el = await mount({ tone: 'success' });
    expect(q(el, 'u-icon').getAttribute('name')).toBe('circle-check-fill');
    el.tone = 'pending';
    await el.updateComplete;
    expect(q(el, '.mark').checkVisibility()).toBe(false);
    el.innerHTML = '<i slot="icon">?</i>';
    await new Promise((r) => requestAnimationFrame(r));
    await el.updateComplete;
    expect(q(el, '.mark').checkVisibility()).toBe(true);
  });

  it('grows with the room it is given, not with the window', async () => {
    const el = await mount({ tone: 'success', heading: 'Taken' });
    const size = async (width: string) => {
      el.style.width = width;
      await new Promise((r) => requestAnimationFrame(r));
      return parseFloat(getComputedStyle(q(el, '.heading')).fontSize);
    };
    expect(await size('340px')).toBe(30);
    expect(await size('600px')).toBe(44);
    expect(await size('900px')).toBe(64);
    el.style.setProperty('--verdict-heading-size', '20px');
    expect(await size('900px')).toBe(20);
  });

  it('fills the height it is stretched to', async () => {
    const el = await mount({ tone: 'success', heading: 'Taken' });
    el.style.height = '400px';
    expect(q(el, '.face').getBoundingClientRect().height).toBeCloseTo(400, 0);
  });

  it('puts the stripe at the start of the line, right to left too', async () => {
    const el = await mount({ tone: 'danger', heading: 'Unknown' });
    const side = () => q(el, '.stripe').getBoundingClientRect().left - el.getBoundingClientRect().left;
    expect(side()).toBeLessThan(2);
    el.dir = 'rtl';
    expect(side()).toBeGreaterThan(100);
  });

  it('keeps the stripe in forced colours', async () => {
    await forcedColors(true);
    try {
      const el = await mount({ tone: 'danger', heading: 'Unknown' });
      expectPaintMode(true);
      const stripe = getComputedStyle(q(el, '.stripe')).backgroundColor;
      expect(stripe).not.toBe(getComputedStyle(q(el, '.face')).backgroundColor);
    } finally {
      await forcedColors(false);
    }
  });
});
