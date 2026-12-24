import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '../../src/components/file-browser/UFileBrowser.js';
import type { UFileBrowser } from '../../src/components/file-browser/UFileBrowser.js';
import { Locale } from '../../src/utilities/Locale.js';
import { axActive, axTree } from './ax.js';
import { commitWithEnter, compose } from './ime.js';

/** What a screen reader gets from `<u-file-browser>` (Chromium's accessibility tree), and Korean typed into a new name. */
let el: UFileBrowser;
// Frames, not only time: the element measures itself in animation frames.
const settle = async () => {
  await new Promise((r) => setTimeout(r, 60));
  for (let i = 0; i < 4; i++) { await el.updateComplete; await new Promise((r) => requestAnimationFrame(r)); }
  await el.updateComplete;
};
beforeEach(async () => {
  await page.viewport(1000, 700);
  Locale.set('en');
  el = document.createElement('u-file-browser');
  Object.assign(el, {
    path: [{ id: 'p', name: 'Plans' }],
    items: [{ id: 'z', name: 'Zebra', folder: true, count: 3 }, { id: 'a', name: 'a.pdf', size: 2000, by: 'Kim', can: ['open', 'rename'] }, { id: 'l', name: 'l.pdf', can: ['open'] }],
  });
  el.style.cssText = 'width:900px;height:500px';
  document.body.append(el);
  await settle();
  await userEvent.click(el.shadowRoot!.querySelector('.item[data-id="a"] .cell.name')!);
  await settle();
});
afterEach(() => el.remove());

describe('u-file-browser — assistive technology', () => {
  it('the focused row says its name and what the columns say, and that it is selected', async () => {
    const active = await axActive();
    expect(active?.role).toBe('row');
    expect(active?.name).toContain('a.pdf');
    expect(active?.name).toContain('Kim');
    expect(active?.props.selected).toBe(true);
    await userEvent.keyboard('{ArrowDown}');
    await settle();
    expect((await axActive())?.name).toBe('l.pdf, Read only');
  });

  it('a multi-select grid named after the folder, with heads that say the sort', async () => {
    const nodes = (await axTree()).filter((n) => !n.ignored);
    const grid = nodes.find((n) => n.role?.value === 'grid')!;
    expect(grid.name?.value).toBe('Items in “Plans”');
    expect(grid.properties?.find((p) => p.name === 'multiselectable')?.value.value).toBe(true);
    expect(nodes.filter((n) => n.role?.value === 'columnheader').map((n) => n.name?.value)).toContain('Name');
    expect(nodes.filter((n) => n.role?.value === 'checkbox').every((n) => n.name?.value)).toBe(true);
  });
});

describe('u-file-browser — typing a composed name', () => {
  it('the Enter that ends a composition does not send the name; the next one does', async () => {
    const names: string[] = [];
    el.addEventListener('rename', (e) => names.push(e.detail.name));
    await userEvent.keyboard('{F2}');
    await settle();
    await compose(['ㄷ', '도', '돔', '도면']);
    await commitWithEnter('도면');
    await settle();
    expect(names).toEqual([]);
    await userEvent.keyboard('{Enter}');
    expect(names).toEqual(['도면.pdf']);
  });
});
