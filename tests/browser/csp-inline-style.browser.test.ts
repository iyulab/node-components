import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import * as barrel from '../../src/index.js';
import { Dialog } from '../../src/utilities/Dialog.js';

/**
 * A page whose policy refuses inline style attributes (`style-src 'self'`) still gets every element drawn as designed: values
 * that move are set as the `style` property (`.style=${…}` in a template — a `style=` attribute is refused, and so is the first
 * render of `styleMap`), fixed ones live in the sheet. The policy is added by a `<meta>` for
 * attributes only, because the test runner itself adds `<style>` elements.
 */
const violations: string[] = [];
const settle = () => new Promise((r) => setTimeout(r, 120));

beforeAll(() => {
  const meta = document.createElement('meta');
  meta.httpEquiv = 'Content-Security-Policy';
  meta.content = "style-src-attr 'none'";
  document.head.append(meta);
  document.addEventListener('securitypolicyviolation', (e) => violations.push(`${e.effectiveDirective} ${e.sample}`));
});
afterEach(() => { document.body.replaceChildren(); violations.length = 0; });

/** Elements whose styles depend on data. */
const WITH_DATA: Record<string, { html: string; set?: Record<string, unknown> }> = {
  'u-carousel': { html: '<u-carousel navigation pagination pagination-style="labels" autoplay><div>1</div><div>2</div></u-carousel>' },
  'u-date-picker': { html: '<u-date-picker value="2026-12-17" clearable></u-date-picker>' },
  'u-date-range-picker': { html: '<u-date-range-picker clearable></u-date-range-picker>' },
  'u-dialog': { html: '<u-dialog open closable><span slot="header">Title</span>Body</u-dialog>' },
  'u-input': { html: '<u-input type="number" value="3" clearable></u-input>' },
  'u-meter': { html: '<u-meter value="40"></u-meter>' },
  'u-progress-bar': { html: '<u-progress-bar value="40" buffer="60" segments="4"></u-progress-bar>' },
  'u-rating': { html: '<u-rating value="2.5"></u-rating>' },
  'u-select': { html: '<u-select value="a" clearable><u-option value="a">Alpha</u-option></u-select>' },
  'u-slider': { html: '<u-slider value="40"></u-slider>', set: { marks: [{ value: 20, label: 'Low' }] } },
  'u-steps': { html: '<u-steps></u-steps>', set: { items: [{ label: 'One' }, { label: 'Two', progress: 0.5 }], current: 1 } },
};

const tags = Object.values(barrel as Record<string, unknown>)
  .filter((v): v is CustomElementConstructor => typeof v === 'function' && v.prototype instanceof HTMLElement)
  .map((ctor) => customElements.getName(ctor))
  .filter((name): name is string => !!name);

describe('no element writes an inline style attribute', () => {
  it('⚪the policy is on: a style attribute is refused and reported', async () => {
    document.body.innerHTML = '<p style="color: red">x</p>';
    await settle();
    expect(violations.length).toBe(1);
  });

  it('finds the elements', () => expect(tags.length).toBeGreaterThan(50));

  for (const tag of tags) {
    it(tag, async () => {
      const { html, set } = WITH_DATA[tag] ?? { html: `<${tag}>Text</${tag}>` };
      document.body.innerHTML = html;
      Object.assign(document.querySelector(tag)!, set);
      await settle();
      expect(violations).toEqual([]);
    });
  }

  it('🔴moving values still reach the element', async () => {
    document.body.innerHTML = '<u-meter value="40"></u-meter>';
    await settle();
    const fill = document.querySelector('u-meter')!.shadowRoot!.querySelector<HTMLElement>('.fill')!;
    expect(fill.style.width).toBe('40%');
  });

  it('🔴Dialog.prompt draws its content in a column', async () => {
    const closed = Dialog.prompt('Name?');
    await settle();
    const dialog = document.querySelector('u-dialog')!;
    expect(violations).toEqual([]);
    expect(getComputedStyle(dialog.querySelector('u-input')!.parentElement!).flexDirection).toBe('column');
    (dialog.querySelector('u-button') as HTMLElement).click();
    expect(await closed).toBeNull();
  });
});
