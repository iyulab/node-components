import { describe, it, expect, afterEach } from 'vitest';
import '../../src/assets/styles/light.css';
import '../../src/components/tab/UTab.js';
import '../../src/components/button/UButton.js';
import type { UTab } from '../../src/components/tab/UTab.js';
import type { UButton } from '../../src/components/button/UButton.js';

afterEach(() => document.body.replaceChildren());

const style = async (attrs: string) => {
  document.body.innerHTML = `<u-tab ${attrs}>Overdue</u-tab>`;
  const tab = document.body.firstElementChild as UTab;
  await tab.updateComplete;
  const { backgroundColor, color } = getComputedStyle(tab.shadowRoot!.querySelector('.count')!);
  return `${backgroundColor} ${color}`;
};

describe('u-tab count-tone', () => {
  it.each(['badge', 'plain', 'figure'])('%s: each tone has its own look, and zero has none', async (look) => {
    const at = (tone: string, count = 2) => style(`count="${count}" count-appearance="${look}" count-tone="${tone}"`);
    const neutral = await style(`count="2" count-appearance="${look}"`);
    expect(await at('neutral')).toBe(neutral);
    expect(new Set([neutral, await at('warning'), await at('negative')]).size).toBe(3);
    expect(await at('negative', 0)).toBe(neutral);
  });
});

describe('u-button affix-placement', () => {
  const measure = async (attrs: string) => {
    document.body.innerHTML = `<div style="width: 360px"><u-button ${attrs}><i slot="prefix" style="width: 16px; height: 16px"></i>New order</u-button></div>`;
    const button = document.querySelector('u-button') as UButton;
    await button.updateComplete;
    await new Promise((r) => setTimeout(r, 40));
    const icon = button.querySelector('i')!.getBoundingClientRect();
    const label = button.shadowRoot!.querySelector('.content > bdi')!.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    return { gap: label.left - icon.right, before: icon.left - box.left, after: box.right - label.right, width: box.width };
  };

  it('stretched: the icon stands by the label, the two in the middle', async () => {
    const edge = await measure('style="width: 100%"');
    expect(edge.gap).toBeGreaterThan(80);
    const label = await measure('style="width: 100%" affix-placement="label"');
    expect(label.gap).toBeLessThan(12);
    expect(Math.abs(label.before - label.after)).toBeLessThan(1.5);
  });

  it('at its natural width nothing changes', async () => {
    expect(await measure('affix-placement="label"')).toEqual(await measure(''));
  });
});
