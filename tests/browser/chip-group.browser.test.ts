import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { server, userEvent } from 'vitest/browser';
import '../../src/components/chip-group/UChipGroup.js';
import type { UChipGroup } from '../../src/components/chip-group/UChipGroup.js';
import type { UChip } from '../../src/components/chip/UChip.js';
import { expectPaintMode, forcedColors } from './forced-colors.js';
import { Locale } from '../../src/utilities/Locale.js';

async function settle(el: UChipGroup) {
  await el.updateComplete;
  await el.updateComplete;
  await Promise.all(chips(el).map((c) => c.updateComplete));
}
const chips = (el: Element) => [...el.querySelectorAll<UChip>('u-chip')];
const on = (el: Element) => chips(el).filter((c) => c.selected).map((c) => c.textContent);

async function mount(attrs = '', inner = '<u-chip>Smear</u-chip><u-chip value="dent">Dent</u-chip><u-chip>Stain</u-chip>', host: HTMLElement = document.body) {
  host.insertAdjacentHTML('beforeend', `<u-chip-group label="Reason" ${attrs}>${inner}</u-chip-group>`);
  const el = host.querySelector('u-chip-group')!;
  await settle(el);
  return el;
}

beforeEach(() => { Locale.set('en'); document.body.style.margin = '20px'; });
afterEach(() => { document.body.replaceChildren(); document.body.removeAttribute('style'); });

describe('u-chip-group', () => {
  it('keeps one, and lets it go when pressed again', async () => {
    const el = await mount();
    const seen: unknown[] = [];
    el.addEventListener('change', () => seen.push(el.value));
    await userEvent.click(chips(el)[0]);
    await userEvent.click(chips(el)[1]);
    await settle(el);
    expect(on(el)).toEqual(['Dent']);
    await userEvent.click(chips(el)[1]);
    await settle(el);
    expect(on(el)).toEqual([]);
    expect(seen).toEqual(['Smear', 'dent', undefined]);
  });

  it('does not let the only one go when required', async () => {
    const el = await mount('required value="Smear"');
    let changes = 0;
    el.addEventListener('change', () => changes++);
    await userEvent.click(chips(el)[0]);
    await settle(el);
    expect(el.value).toBe('Smear');
    expect(on(el)).toEqual(['Smear']);
    expect(chips(el)[0].getAttribute('aria-pressed')).toBe('true');
    expect(changes).toBe(0);
  });

  it('keeps several, in the order they stand', async () => {
    const el = await mount('multiple');
    await userEvent.click(chips(el)[2]);
    await userEvent.click(chips(el)[0]);
    expect(el.value).toEqual(['Smear', 'Stain']);
    await userEvent.click(chips(el)[2]);
    expect(el.value).toEqual(['Smear']);
  });

  it('follows a value set by the app without firing, chips added later included', async () => {
    const el = await mount(`multiple value='["dent","Other"]'`);
    let changes = 0;
    el.addEventListener('change', () => changes++);
    expect(on(el)).toEqual(['Dent']);
    el.insertAdjacentHTML('beforeend', '<u-chip>Other</u-chip>');
    await new Promise((r) => requestAnimationFrame(r));
    await settle(el);
    expect(on(el)).toEqual(['Dent', 'Other']);
    el.value = [];
    await settle(el);
    expect(on(el)).toEqual([]);
    expect(changes).toBe(0);
  });

  it('is one stop for Tab; arrows move focus without choosing, Space chooses', async () => {
    const before = document.createElement('button');
    document.body.append(before);
    const el = await mount('value="dent"');
    before.focus();
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(chips(el)[1]);
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(chips(el)[2]);
    expect(el.value).toBe('dent');
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(chips(el)[0]);
    await userEvent.keyboard(' ');
    expect(el.value).toBe('Smear');
    expect(chips(el).map((c) => c.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
  });

  it('passes over a chip that is off, and gives its own state back after the group was off', async () => {
    const el = await mount('', '<u-chip>A</u-chip><u-chip disabled>B</u-chip><u-chip>C</u-chip>');
    chips(el)[0].focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(chips(el)[2]);
    await userEvent.click(chips(el)[1], { force: true });
    expect(el.value).toBeUndefined();
    expect(chips(el)[1].getAttribute('aria-disabled')).toBe('true');
    el.disabled = true;
    await settle(el);
    expect(chips(el).map((c) => c.disabled)).toEqual([true, true, true]);
    el.disabled = false;
    await settle(el);
    expect(chips(el).map((c) => c.disabled)).toEqual([false, true, false]);
    expect(chips(el)[0].hasAttribute('aria-disabled')).toBe(false);
  });

  it('sends what is chosen with the form, one entry each, and returns to its default on reset', async () => {
    const form = document.createElement('form');
    document.body.append(form);
    const el = await mount(`multiple name="why" value='["dent"]'`, undefined, form);
    await userEvent.click(chips(el)[0]);
    await settle(el);
    expect(new FormData(form).getAll('why')).toEqual(['Smear', 'dent']);
    form.reset();
    await settle(el);
    expect(new FormData(form).getAll('why')).toEqual(['dent']);
  });

  it('holds back a required form until something is chosen', async () => {
    const form = document.createElement('form');
    document.body.append(form);
    const el = await mount('required name="why"', undefined, form);
    expect(form.checkValidity()).toBe(false);
    await userEvent.click(chips(el)[0]);
    await settle(el);
    expect(form.checkValidity()).toBe(true);
  });

  it('names the group, and a choice does not move its neighbours', async () => {
    const el = await mount('multiple');
    const group = el.shadowRoot!.querySelector('[role="group"]')!;
    expect(group.getAttribute('aria-label')).toBe('Reason');
    const lefts = () => chips(el).map((c) => c.getBoundingClientRect().left);
    const before = lefts();
    await userEvent.click(chips(el)[0]);
    await settle(el);
    expect(lefts()).toEqual(before);
    const tag = chips(el)[0].shadowRoot!.querySelector('u-tag')!;
    expect(getComputedStyle(tag).backgroundColor).not.toBe(getComputedStyle(chips(el)[1].shadowRoot!.querySelector('u-tag')!).backgroundColor);
  });

  it('gives each chip the size a finger needs when the page asks for it', async () => {
    const el = await mount();
    el.style.setProperty('--u-target-size', '48px');
    for (const chip of chips(el)) {
      expect(chip.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
      expect(chip.getBoundingClientRect().width).toBeGreaterThanOrEqual(48);
    }
  });

  it.skipIf(server.browser !== 'chromium')('shows what is chosen in forced colours', async () => {
    await forcedColors(true);
    try {
      const el = await mount('value="dent"');
      expectPaintMode(true);
      const face = (c: UChip) => getComputedStyle(c.shadowRoot!.querySelector('u-tag')!).backgroundColor;
      expect(face(chips(el)[1])).not.toBe(face(chips(el)[0]));
    } finally {
      await forcedColors(false);
    }
  });
});
