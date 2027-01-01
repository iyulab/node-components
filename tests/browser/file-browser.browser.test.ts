import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '../../src/components/file-browser/UFileBrowser.js';
import type { FileBrowserItem, UFileBrowser } from '../../src/components/file-browser/UFileBrowser.js';
import { Locale } from '../../src/utilities/Locale.js';

/**
 * `<u-file-browser>` — the host owns the data, the element says what a person asked for. Driven with real clicks and keys.
 */
const PATH = [{ id: 'root', name: 'Shared' }, { id: 'plans', name: 'Plans' }];
const ITEMS: FileBrowserItem[] = [
  { id: 'b', name: 'Report (13).pdf', size: 2000, modified: '2026-01-02T00:00:00Z', by: 'Kim', actions: [{ id: 'versions', label: 'Versions' }] },
  { id: 'a', name: 'Report (6).pdf', size: 9000, modified: '2026-01-03T00:00:00Z', by: 'Lee', actions: [{ id: 'versions', label: 'Versions' }, { id: 'share', label: 'Share' }] },
  { id: 'z', name: 'Zebra', folder: true, count: 3 },
  { id: 'k', name: 'zz knowledge', folder: true, pinned: true, count: 5, can: ['open'] },
  { id: 'l', name: 'locked.docx', can: ['open', 'download'] },
];
const EVENTS = ['navigate', 'open', 'selection-change', 'rename', 'move', 'delete', 'download', 'action', 'upload', 'upload-refuse', 'upload-cancel',
  'upload-retry', 'upload-dismiss', 'folder-create', 'folder-expand', 'load-more', 'reload', 'sort-change', 'view-change', 'query-change', 'change', 'input', 'pick'];

let el: UFileBrowser;
let heard: [string, unknown][];
// The element measures itself in animation frames (scroll and resize ask for one), so frames are what to wait for:
// one brings the scroll or resize event, the next the measuring, the last what was drawn from it.
const settle = async () => {
  await new Promise((r) => setTimeout(r, 60));
  for (let i = 0; i < 4; i++) { await el.updateComplete; await new Promise((r) => requestAnimationFrame(r)); }
  await el.updateComplete;
};
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => el.shadowRoot!.querySelector<T>(selector);
const $$ = (selector: string) => [...el.shadowRoot!.querySelectorAll<HTMLElement>(selector)];
const row = (id: string) => $(`.item[data-id="${id}"]`)!;
const order = () => $$('.item').map((r) => r.dataset.id);
const last = (type: string) => heard.filter(([t]) => t === type).at(-1)?.[1];
const count = (type: string) => heard.filter(([t]) => t === type).length;
const focused = () => (el.shadowRoot!.activeElement as HTMLElement | null);
const keys = async (text: string) => { await userEvent.keyboard(text); await settle(); };
const button = (scope: string, text: string) => $$(`${scope} u-button`).find((b) => b.textContent!.trim().includes(text))!;
const click = async (target: Element, options?: Parameters<typeof userEvent.click>[1]) => { await userEvent.click(target, { timeout: 2500, ...options }); await settle(); };

async function mount(props: Partial<UFileBrowser> = {}, width = 900, height = 520) {
  el = document.createElement('u-file-browser');
  Object.assign(el, { path: PATH, items: ITEMS }, props);
  el.style.cssText = `width:${width}px;height:${height}px`;
  heard = [];
  for (const type of EVENTS) el.addEventListener(type, (e) => { heard.push([type, (e as CustomEvent).detail]); });
  document.body.append(el);
  await settle();
}
/** Put the keyboard on a row the way a person does: press its row. */
const stand = (id: string) => click(row(id).querySelector('.cell.name')!);

beforeEach(async () => { await page.viewport(1000, 700); Locale.set('en'); });
afterEach(() => el.remove());

describe('u-file-browser — list', () => {
  it('pinned first, then folders, then names in natural order — whatever the sort', async () => {
    await mount();
    expect(order()).toEqual(['k', 'z', 'l', 'a', 'b']);
    await click($$('.sorter')[2]); // size
    expect(last('sort-change')).toEqual({ column: 'size', direction: 'ascending' });
    // no size at all goes last
    expect(order()).toEqual(['k', 'z', 'b', 'a', 'l']);
    await click($$('.sorter')[2]);
    expect(order()).toEqual(['k', 'z', 'a', 'b', 'l']);
    expect($('[aria-sort]')!.getAttribute('aria-sort')).toBe('descending');
  });

  it('host-sorted keeps the order given and only tells what was asked', async () => {
    await mount({ hostSorted: true });
    expect(order()).toEqual(['b', 'a', 'z', 'k', 'l']);
    await click($$('.sorter')[0]);
    expect(count('sort-change')).toBe(1);
    expect(order()).toEqual(['b', 'a', 'z', 'k', 'l']);
  });

  it('selects by click, Ctrl, Shift and the check cell; what comes next needs every selected item to allow it', async () => {
    await mount();
    await stand('l');
    expect(last('selection-change')).toEqual({ ids: ['l'] });
    expect(button('.picked', 'Rename')).toBeUndefined();
    expect(button('.picked', 'Download')).toBeDefined();
    await stand('a');
    expect(button('.picked', 'Share')).toBeDefined();
    await click(row('b').querySelector('.cell.name')!, { modifiers: ['ControlOrMeta'] });
    expect(el.selected).toEqual(['a', 'b']);
    expect(button('.picked', 'Share')).toBeUndefined();
    expect(button('.picked', 'Rename')).toBeUndefined();
    await click(button('.picked', 'Versions'));
    expect(last('action')).toEqual({ id: 'versions', ids: ['a', 'b'] });
    await stand('z');
    await click(row('b').querySelector('.cell.name')!, { modifiers: ['Shift'] });
    expect(el.selected).toEqual(['z', 'l', 'a', 'b']);
    await click(row('l').querySelector('.check')!);
    expect(el.selected).toEqual(['z', 'a', 'b']);
    // nothing of the inner controls leaks out
    expect(count('change') + count('input') + count('pick')).toBe(0);
  });

  it('a name with an address is a real link: a plain press asks, a modified press is the browser’s', async () => {
    await mount({ items: [{ id: 'a', name: 'a.pdf', href: '#file-a' }] });
    const link = row('a').querySelector<HTMLAnchorElement>('a.open')!;
    expect(link.getAttribute('href')).toBe('#file-a');
    el.addEventListener('open', (e) => e.preventDefault(), { once: true });
    await click(link);
    expect(last('open')).toEqual({ id: 'a' });
    expect(location.hash).not.toBe('#file-a');
    const modified = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, ctrlKey: true });
    document.addEventListener('click', (e) => { expect(e.defaultPrevented).toBe(false); e.preventDefault(); }, { once: true });
    link.dispatchEvent(modified);
    expect(count('open')).toBe(1);
    await click(link);
    expect(location.hash).toBe('#file-a');
    history.replaceState(null, '', location.pathname + location.search);
  });

  it('5,000 items: only what is seen is drawn, and End reaches the last', async () => {
    await mount({ items: Array.from({ length: 5000 }, (_, i) => ({ id: `i${i}`, name: `file ${i}.txt` })) });
    expect($$('.item').length).toBeLessThan(80);
    expect($('[role="grid"]')!.getAttribute('aria-rowcount')).toBe('5001');
    await stand('i0');
    await keys('{End}');
    expect(focused()?.dataset.id).toBe('i4999');
    expect(focused()!.getAttribute('aria-rowindex')).toBe('5001');
    const seen = focused()!.getBoundingClientRect();
    const box = $('.scroll')!.getBoundingClientRect();
    expect(seen.bottom).toBeLessThanOrEqual(box.bottom + 1);
    expect(seen.top).toBeGreaterThanOrEqual(box.top);
    await settle();
    expect($$('.item').length).toBeLessThan(80);
    // scrolled in the middle: the box is full of rows, no blank
    $('.scroll')!.scrollTop = 90_000;
    await expect.poll(() => !!el.shadowRoot!.elementFromPoint(box.left + 300, box.top + 200)?.closest('.item')).toBe(true);
    expect(focused()?.dataset.id).toBe('i4999'); // the row with focus stays drawn
  });

  it('asks for more once when the end comes into view, and again after the next items', async () => {
    const some = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `i${i}`, name: `file ${i}.txt` }));
    await mount({ items: some(100), more: true });
    expect(count('load-more')).toBe(0);
    $('.scroll')!.scrollTop = 1e6;
    await settle();
    await settle();
    expect(count('load-more')).toBe(1);
    el.items = some(200);
    await settle();
    expect(count('load-more')).toBe(1);
    $('.scroll')!.scrollTop = 1e6;
    await settle();
    expect(count('load-more')).toBe(2);
  });
});

describe('u-file-browser — keyboard', () => {
  it('one Tab stop; arrows, Shift, Space, Ctrl+A, Enter, Backspace, Escape', async () => {
    await mount();
    expect($$('.item[tabindex="0"]').length).toBe(1);
    await stand('z');
    await keys('{ArrowDown}');
    expect(focused()?.dataset.id).toBe('l');
    expect(el.selected).toEqual(['l']);
    await keys('{Shift>}{ArrowDown}{/Shift}');
    expect(el.selected).toEqual(['l', 'a']);
    await keys(' ');
    expect(el.selected).toEqual(['l']);
    await keys('{Control>}a{/Control}');
    expect(el.selected.length).toBe(5);
    await keys('{Escape}');
    expect(el.selected).toEqual([]);
    await keys('{Enter}');
    expect(last('open')).toEqual({ id: 'a' });
    await keys('{Home}{ArrowDown}{Enter}');
    expect(last('navigate')).toEqual({ id: 'z' });
    await keys('{Backspace}');
    expect(last('navigate')).toEqual({ id: 'root' });
  });

  it('reaches the column heads with ArrowUp from the first row', async () => {
    await mount();
    await stand('k');
    await keys('{ArrowUp}');
    expect(focused()?.className).toBe('sorter');
    await keys('{ArrowRight}{Enter}');
    expect(last('sort-change')).toEqual({ column: 'modified', direction: 'ascending' });
    await keys('{ArrowDown}');
    expect(focused()?.dataset.id).toBe('k');
  });

  it('coming up from a folder stands on that folder', async () => {
    await mount({ path: [...PATH, { id: 'z', name: 'Zebra' }], items: [{ id: 'q', name: 'q.txt' }] });
    await stand('q');
    Object.assign(el, { path: PATH, items: ITEMS });
    await settle();
    expect(focused()?.dataset.id).toBe('z');
    expect(el.selected).toEqual([]);
  });

  it('cut in one folder, paste in another; the same folder takes nothing', async () => {
    await mount();
    await stand('a');
    await keys('{Control>}x{/Control}');
    expect(row('a').classList.contains('cut')).toBe(true);
    expect($('[role="status"]')!.textContent).toContain('Ctrl+V');
    await keys('{Control>}v{/Control}');
    expect(count('move')).toBe(0);
    Object.assign(el, { path: [...PATH, { id: 'z', name: 'Zebra' }], items: [{ id: 'q', name: 'q.txt' }] });
    await settle();
    await stand('q');
    await keys('{Control>}v{/Control}');
    expect(last('move')).toEqual({ ids: ['a'], to: 'z' });
  });

  it('tiles: a line is a row, left and right go one, down goes a line', async () => {
    await mount({ view: 'tile', items: Array.from({ length: 30 }, (_, i) => ({ id: `i${i}`, name: `f${String(i).padStart(2, '0')}` })) });
    const per = $('.tiles')!.children.length;
    expect(per).toBeGreaterThan(3);
    await click(row('i0').querySelector('.sub, .thumb')!);
    await keys('{ArrowRight}{ArrowDown}');
    expect(focused()?.dataset.id).toBe(`i${1 + per}`);
    await keys('{ArrowLeft}');
    expect(focused()?.dataset.id).toBe(`i${per}`);
  });
});

describe('u-file-browser — rename', () => {
  it('keeps what was typed and says why under it when the app refuses; Escape puts the name back', async () => {
    await mount();
    await stand('a');
    await keys('{F2}');
    const input = () => $<HTMLInputElement>('.rename input')!;
    expect(focused()).toBe(input());
    expect(input().value.slice(input().selectionStart!, input().selectionEnd!)).toBe('Report (6)');
    await keys('Final{Enter}');
    expect(last('rename')).toEqual({ id: 'a', name: 'Final.pdf' });
    expect(input().readOnly).toBe(true);
    el.reject('a', 'That name is taken');
    await settle();
    expect(input().value).toBe('Final.pdf');
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(el.shadowRoot!.getElementById(input().getAttribute('aria-describedby')!)!.textContent).toContain('That name is taken');
    expect(focused()).toBe(input());
    await keys('{Escape}');
    expect(input()).toBeNull();
    expect(focused()?.dataset.id).toBe('a');
    expect(row('a').textContent).toContain('Report (6).pdf');
  });

  it('closes when the new name arrives and stands on the item — also when the id is the name', async () => {
    await mount({ items: [{ id: 'one.txt', name: 'one.txt' }, { id: 'two.txt', name: 'two.txt' }] });
    await stand('one.txt');
    await keys('{F2}zed{Enter}');
    el.items = [{ id: 'zed.txt', name: 'zed.txt' }, { id: 'two.txt', name: 'two.txt' }];
    await settle();
    expect($('.rename')).toBeNull();
    expect(focused()?.dataset.id).toBe('zed.txt');
  });

  it('keys typed in the name do not work the list', async () => {
    await mount();
    await stand('a');
    await keys('{F2}{Backspace}{Delete}{Home}');
    expect(count('navigate')).toBe(0);
    expect($('u-dialog')!.hasAttribute('open')).toBe(false);
  });
});

describe('u-file-browser — move and delete', () => {
  const TREE = [{ id: 'root', name: 'Shared', children: [
    { id: 'plans', name: 'Plans', children: [{ id: 'z', name: 'Zebra', children: [{ id: 'zi', name: 'Inside' }] }, { id: 'k', name: 'zz knowledge' }] },
    { id: 'other', name: 'Other', lazy: true }] }];
  const node = (id: string) => $(`.picker u-tree-item[value="${id}"]`)!;
  const label = (id: string) => node(id).shadowRoot!.querySelector<HTMLElement>('.content')!;

  it('asks where, refuses this folder and the moved folder, and stays open with the reason', async () => {
    await mount({ tree: TREE });
    await stand('z');
    await click(button('.picked', 'Move'));
    const confirm = () => $$('u-dialog u-button')[1] as HTMLElement & { disabled: boolean };
    expect(confirm().disabled).toBe(true);
    expect(node('plans').getAttribute('aria-disabled')).toBe('true');
    expect(node('z').getAttribute('aria-disabled')).toBe('true');
    expect(node('zi').getAttribute('aria-disabled')).toBe('true');
    await click(label('plans'));
    expect(confirm().disabled).toBe(true);
    await click(label('other'));
    expect(confirm().textContent).toContain('Other');
    await click(confirm());
    expect(last('move')).toEqual({ ids: ['z'], to: 'other' });
    el.reject('z', 'Already there');
    await settle();
    expect($('u-dialog')!.hasAttribute('open')).toBe(true);
    expect($('u-dialog [role="alert"]')!.textContent).toContain('Already there');
    expect(confirm().textContent).toContain('Other');
    await click(confirm());
    el.items = ITEMS.filter((it) => it.id !== 'z');
    await settle();
    expect($('u-dialog')!.hasAttribute('open')).toBe(false);
    expect(el.selected).toEqual([]);
  });

  it('delete says what goes with it, sends the counts that were shown, and gives the row back its focus', async () => {
    await mount({ deleteNote: 'Kept for 30 days.' });
    await stand('z');
    await click(row('a').querySelector('.cell.name')!, { modifiers: ['ControlOrMeta'] });
    await keys('{Delete}');
    const text = $('u-dialog')!.textContent!;
    expect(text).toContain('3 items');
    expect(text).toContain('Kept for 30 days.');
    await keys('{Enter}');
    expect(last('delete')).toEqual({ ids: ['z', 'a'], counts: { z: 3 } });
    el.reject('z', 'It now holds 4');
    await settle();
    expect($('u-dialog [role="alert"]')!.textContent).toContain('It now holds 4');
    await click($$('u-dialog u-button')[1]);
    el.items = ITEMS.filter((it) => !['z', 'a'].includes(it.id));
    await settle();
    await new Promise((r) => setTimeout(r, 400));
    expect(focused()?.classList.contains('item')).toBe(true);
  });

  it('dragging a row onto a folder, the path or the tree moves it; onto itself or this folder does not', async () => {
    await mount({ tree: TREE });
    const drag = async (from: string, to: Element) => {
      const dataTransfer = new DataTransfer();
      const init = { dataTransfer, bubbles: true, composed: true, cancelable: true };
      row(from).dispatchEvent(new DragEvent('dragstart', init));
      const over = new DragEvent('dragover', init);
      to.dispatchEvent(over);
      if (over.defaultPrevented) to.dispatchEvent(new DragEvent('drop', init));
      row(from).dispatchEvent(new DragEvent('dragend', init));
      await settle();
      return over.defaultPrevented;
    };
    expect(await drag('a', row('z').querySelector('.meta')!)).toBe(true);
    expect(last('move')).toEqual({ ids: ['a'], to: 'z' });
    expect(await drag('a', $('button.step[data-drop="root"]')!)).toBe(true);
    expect(last('move')).toEqual({ ids: ['a'], to: 'root' });
    expect(await drag('a', $('.tree u-tree-item[value="other"]')!)).toBe(true);
    expect(await drag('z', row('z'))).toBe(false);
    expect(await drag('z', $('.tree u-tree-item[value="zi"]')!)).toBe(false);
    expect(await drag('a', $('.tree u-tree-item[value="plans"]')!)).toBe(false);
    expect(count('move')).toBe(3);
    // refused without a dialog: the reason stands above the list
    el.reject(['a'], 'Not there');
    await settle();
    expect($('.notice')!.textContent).toContain('Not there');
  });
});

describe('u-file-browser — upload', () => {
  const file = (name: string, size = 4) => new File(['x'.repeat(size)], name);
  const outside = (type: string, files: File[], target = $('.base')!) => {
    const dataTransfer = new DataTransfer();
    for (const f of files) dataTransfer.items.add(f);
    const e = new DragEvent(type, { dataTransfer, bubbles: true, composed: true, cancelable: true });
    target.dispatchEvent(e);
    return e;
  };

  it('takes dropped files in order and says which it did not take and why', async () => {
    await mount({ accept: '.pdf', maxSize: 10 });
    outside('dragover', [file('b.pdf')]);
    await settle();
    expect($('.overlay')!.textContent).toContain('Plans');
    // moving on to a row inside is not leaving
    $('.base')!.dispatchEvent(new DragEvent('dragleave', { relatedTarget: row('a'), bubbles: true }));
    await settle();
    expect($('.overlay')).not.toBeNull();
    outside('drop', [file('b.pdf'), file('big.pdf', 11), file('a.pdf'), file('c.exe')]);
    await settle();
    const sent = last('upload') as { files: File[]; to: string };
    expect(sent.files.map((f) => f.name)).toEqual(['b.pdf', 'a.pdf']);
    expect(sent.to).toBe('plans');
    expect((last('upload-refuse') as { files: { file: File; reason: string }[] }).files.map((r) => [r.file.name, r.reason])).toEqual([['big.pdf', 'size'], ['c.exe', 'type']]);
    expect($$('.upload').length).toBe(2);
    await click($$('.upload .link')[0]);
    expect($$('.upload').length).toBe(1);
    expect($('.overlay')).toBeNull();
  });

  it('a read-only folder never lets the browser open a dropped file, and takes nothing', async () => {
    await mount({ readonly: true, readonlyReason: 'Closed project' });
    expect(outside('dragover', [file('b.pdf')]).defaultPrevented).toBe(true);
    expect(outside('drop', [file('b.pdf')]).defaultPrevented).toBe(true);
    await settle();
    expect(count('upload')).toBe(0);
    expect($('.overlay')).toBeNull();
    expect($('.status')!.textContent).toContain('Closed project');
    expect(button('.browse', 'Upload')).toBeUndefined();
    await stand('a');
    expect($$('.picked u-button').length).toBe(2); // clear, download
    await keys('{F2}');
    expect($('.rename')).toBeNull();
    await keys('{Delete}');
    expect($('u-dialog')!.hasAttribute('open')).toBe(false);
  });

  it('shows progress and offers retry after a failure', async () => {
    await mount({ uploads: [{ id: 'u1', name: 'one.pdf', loaded: 50, total: 100 }, { id: 'u2', name: 'two.pdf', loaded: 5, total: 100, error: 'Connection lost' }] });
    await click($$('.upload')[0].querySelector('.link')!);
    expect(last('upload-cancel')).toEqual({ id: 'u1' });
    expect($$('.upload')[1].textContent).toContain('Connection lost');
    await click($$('.upload')[1].querySelectorAll('.link')[0]);
    expect(last('upload-retry')).toEqual({ id: 'u2' });
  });
});

describe('u-file-browser — menu, find, states, narrow', () => {
  it('the row button and the right button open the same menu; the choice works on the selection', async () => {
    await mount();
    await click(row('a').querySelector('.menu')!);
    await settle();
    const menu = () => $('u-popover.context')!;
    expect(menu().hasAttribute('open')).toBe(true);
    const texts = () => $$('u-popover.context u-menu-item').map((i) => i.textContent!.trim().split('\n')[0].trim());
    expect(texts().join()).toContain('Versions');
    await click($$('u-popover.context u-menu-item').find((i) => i.textContent!.includes('Rename'))!);
    expect($('.rename')).not.toBeNull();
    await keys('{Escape}');
    await click(row('l').querySelector('.cell.name')!, { button: 'right' });
    await settle();
    expect(menu().hasAttribute('open')).toBe(true);
    expect(el.selected).toEqual(['l']);
    expect(texts().join()).not.toContain('Rename');
    expect(count('pick')).toBe(0);
  });

  it('find narrows this folder; nothing found offers to clear; more to read says so', async () => {
    await mount({ more: true });
    await click($('.find')!);
    await keys('zeb');
    expect(order()).toEqual(['z']);
    await keys('xx');
    el.items = [...ITEMS]; // what was asked for on the way in has come
    await settle();
    const before = count('load-more');
    expect($('.blank')!.textContent).toContain('zebxx');
    await click(button('.blank', 'Load more'));
    expect(count('load-more')).toBe(before + 1);
    await click(button('.blank', 'Clear'));
    expect(order().length).toBe(5);
    expect(count('input') + count('change')).toBe(0);
  });

  describe('host-found', () => {
    const FOUND: FileBrowserItem[] = [
      { id: 'r1', name: 'Roof.pdf', location: 'Shared › Plans › Structure', size: 10 },
      { id: 'r2', name: 'Details', folder: true },
    ];
    const type = async (text: string) => { await click($('.find')!); await keys(text); };

    it('tells what is looked for and draws what the app found, without narrowing it', async () => {
      await mount({ hostFound: true });
      expect($('.find')!.getAttribute('placeholder')).toBe('Find files');
      await type('ro');
      expect(heard.filter(([t]) => t === 'query-change').map(([, d]) => d)).toEqual([{ query: 'r' }, { query: 'ro' }]);
      expect(order().length, 'the items of the folder stay until the answer comes').toBe(5);
      el.items = FOUND;
      await settle();
      expect(order()).toEqual(['r2', 'r1']);
      expect(row('r1').querySelector('.location')!.textContent).toBe('Shared › Plans › Structure');
      expect(row('r1').getAttribute('aria-label')).toContain('Shared › Plans › Structure');
      expect(row('r1').offsetHeight, 'rows keep one height').toBe(row('r2').offsetHeight);
      expect($('.sr[role="status"]')!.textContent).toBe('2 items');
      expect($('[role="grid"]')!.getAttribute('aria-label')).toBe('Find files: ro');
    });

    it('nothing found is not an empty folder; the next word does not inherit that answer; clearing is told', async () => {
      await mount({ hostFound: true });
      await type('x');
      el.items = [];
      await settle();
      expect($('.blank')!.textContent).toContain('Nothing found for “x”');
      expect($('.blank.dashed')).toBeNull();
      expect($('.sr[role="status"]')!.textContent).toBe('Nothing found for “x”');
      await keys('y');
      expect($('.blank'), 'waiting for the answer to “xy”').toBeNull();
      expect($('[role="grid"]')!.getAttribute('aria-busy')).toBe('true');
      el.items = [];
      await settle();
      await click(button('.blank', 'Clear'));
      expect(last('query-change')).toEqual({ query: '' });
      expect($('.blank'), 'the folder is not empty, its items are on the way').toBeNull();
      el.items = [...ITEMS];
      await settle();
      expect(order().length).toBe(5);
    });

    it('a word given by the app is not told back, and clearing it is; another folder clears it without a word', async () => {
      await mount({ hostFound: true, query: 'roof', items: FOUND });
      expect(el.query).toBe('roof');
      expect(order().length).toBe(2);
      expect(count('query-change')).toBe(0);
      await click($('.find')!);
      await keys('{Escape}');
      expect(heard.filter(([t]) => t === 'query-change').map(([, d]) => d)).toEqual([{ query: '' }]);
      el.query = 'roof';
      await settle();
      el.path = [...PATH, { id: 'r2', name: 'Details' }];
      el.items = [];
      await settle();
      expect(el.query).toBe('');
      expect(count('query-change')).toBe(1);
      expect($('.blank.dashed')!.textContent).toContain('Details');
    });

    it('reads on in what was found, and renames there without leaving it', async () => {
      await mount({ hostFound: true });
      await type('ro');
      const before = count('load-more');
      el.items = FOUND;
      el.more = true;
      await settle();
      expect(count('load-more')).toBe(before + 1);
      el.startRename('r1');
      await settle();
      expect(el.query).toBe('ro');
      expect($('.rename input')).not.toBeNull();
    });

    it('what was found elsewhere can be moved to the folder on screen', async () => {
      await mount({ hostFound: true, query: 'roof', items: FOUND });
      await stand('r1');
      await click(button('.picked', 'Move'));
      const nodes = $$('.picker u-tree-item');
      expect(nodes.map((n) => (n as HTMLElement & { value: string }).value), 'a folder that was found is not known to be in this one').toEqual(['root', 'plans']);
      expect(nodes[1].getAttribute('aria-disabled')).toBeNull();
    });

    it('NEGATIVE — without it the element narrows the folder itself, and tells', async () => {
      await mount();
      await type('zeb');
      expect(order()).toEqual(['z']);
      expect(last('query-change')).toEqual({ query: 'zeb' });
      expect($('.blank')).toBeNull();
    });
  });

  it('the box of the drag picture is never seen on the page, whatever stands above the element', async () => {
    await mount();
    const above = document.createElement('div');
    above.style.height = '400px';
    el.before(above);
    await settle();
    const ghost = $('.ghost')!;
    expect(ghost.getBoundingClientRect().height, 'nothing to show while nothing is dragged').toBe(0);
    ghost.textContent = 'Report.pdf'; // what a drag puts in it
    expect(ghost.getBoundingClientRect().bottom + window.scrollY).toBeLessThan(0);
    above.remove();
  });

  it('empty, loading and error each have their own screen', async () => {
    await mount({ items: [] });
    expect($('.blank.dashed')!.textContent).toContain('Plans');
    await click(button('.blank', 'New folder'));
    expect(last('folder-create')).toEqual({ to: 'plans' });
    el.loading = true;
    await settle();
    expect($('[role="grid"]')!.getAttribute('aria-busy')).toBe('true');
    Object.assign(el, { loading: false, error: 'Timed out' });
    await settle();
    expect($('.blank.failed')!.textContent).toContain('Timed out');
    await click(button('.blank', 'Read again') ?? $$('.blank u-button')[0]);
    expect(count('reload')).toBe(1);
  });

  it('opening a tree node that is not read yet asks for it once; pressing a folder goes there', async () => {
    await mount({ tree: [{ id: 'root', name: 'Shared', children: [{ id: 'plans', name: 'Plans' }, { id: 'o', name: 'Other', lazy: true }] }] });
    const other = $('.tree u-tree-item[value="o"]')!;
    await click(other.shadowRoot!.querySelector('.prefix-toggler')!);
    expect(last('folder-expand')).toEqual({ id: 'o' });
    await click(other.shadowRoot!.querySelector('.content')!);
    expect(last('navigate')).toEqual({ id: 'o' });
    // the app says where we are
    expect($('.tree u-tree-item[value="plans"]')!.hasAttribute('selected') || ($('.tree u-tree-item[value="plans"]') as unknown as { selected: boolean }).selected).toBe(true);
    expect((other as unknown as { selected: boolean }).selected).toBe(false);
    expect(count('change')).toBe(0);
  });

  it('on a phone: one way up, two-line rows, the tools behind one button', async () => {
    await mount({}, 360);
    const shown = (s: string) => { const e = $(s); return !!e && e.getClientRects().length > 0; };
    expect(shown('.head')).toBe(false);
    expect(shown('.keys')).toBe(false);
    expect(shown('.item .sub')).toBe(true);
    expect($('.base')!.scrollWidth).toBeLessThanOrEqual(360);
    await click($('.path .up .step')!);
    expect(last('navigate')).toEqual({ id: 'root' });
    expect(shown('.find')).toBe(false);
    await click($('.overflow u-button')!);
    await settle();
    await click($$('.overflow u-menu-item').find((i) => i.textContent!.includes('Find'))!);
    await settle();
    expect(shown('.find')).toBe(true);
    // the selection bar takes the place of the status line
    await stand('z').catch(() => click(row('z').querySelector('.badge')!));
    const bar = $('.picked')!.getBoundingClientRect();
    expect(bar.bottom).toBeGreaterThan($('.scroll')!.getBoundingClientRect().bottom);
  });
});
