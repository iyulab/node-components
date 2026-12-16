import { describe, it, expect, afterEach } from 'vitest';
import '../../src/components/popover/UPopover.js';
import '../../src/components/menu/UMenu.js';
import '../../src/components/menu-item/UMenuItem.js';
import type { UPopover } from '../../src/components/popover/UPopover.js';

/**
 * A popover opened by right-click sits at a coordinate. Only a scroll that moves what the coordinate points at — the
 * boxes around the pressed element — closes it; a log beside it that follows its newest line does not.
 */
let host: HTMLElement;
afterEach(() => host?.remove());

const settle = () => new Promise((r) => setTimeout(r, 150));
const BOX = 'height:120px;overflow:auto';
const TALL = '<div style="width:80px;height:900px"></div>';

async function open(): Promise<UPopover> {
  const pop = host.querySelector('u-popover') as UPopover;
  await pop.updateComplete;
  return pop;
}

async function rightClick(target: Element): Promise<void> {
  const box = target.getBoundingClientRect();
  target.dispatchEvent(new MouseEvent('contextmenu', {
    bubbles: true, composed: true, cancelable: true, clientX: box.left + 5, clientY: box.top + 5,
  }));
  await settle();
}

function mount(content: string): void {
  host = document.body.appendChild(document.createElement('div'));
  host.innerHTML = content;
}

describe('u-popover trigger="contextmenu" — scroll', () => {
  it('stays open while a box beside its anchor scrolls', async () => {
    mount(`<div id="list" style="${BOX}"><button id="row">Row</button>${TALL}</div>
      <div id="log" style="${BOX}">${TALL}</div>
      <u-popover for="#list" trigger="contextmenu">Menu</u-popover>`);
    const pop = await open();
    await rightClick(host.querySelector('#row')!);
    expect(pop.open).toBe(true);
    host.querySelector('#log')!.scrollTop = 200;
    await settle();
    expect(host.querySelector('#log')!.scrollTop).toBe(200);
    expect(pop.open).toBe(true);
  });

  it('stays open while its own content scrolls', async () => {
    mount(`<div id="list" style="${BOX}"><button id="row">Row</button></div>
      <u-popover for="#list" trigger="contextmenu"><div id="inner" style="${BOX}">${TALL}</div></u-popover>`);
    const pop = await open();
    await rightClick(host.querySelector('#row')!);
    host.querySelector('#inner')!.scrollTop = 200;
    await settle();
    expect(host.querySelector('#inner')!.scrollTop).toBe(200);
    expect(pop.open).toBe(true);
  });

  it('closes when the box holding the pressed element scrolls', async () => {
    mount(`<div id="list" style="${BOX}"><button id="row">Row</button>${TALL}</div>
      <u-popover for="#list" trigger="contextmenu">Menu</u-popover>`);
    const pop = await open();
    await rightClick(host.querySelector('#row')!);
    expect(pop.open).toBe(true);
    host.querySelector('#list')!.scrollTop = 50;
    await settle();
    expect(pop.open).toBe(false);
  });

  it('closes when that box is inside a shadow root, every time it is opened', async () => {
    mount('<div id="list"></div><u-popover for="#list" trigger="contextmenu">Menu</u-popover>');
    const root = host.querySelector('#list')!.attachShadow({ mode: 'open' });
    root.innerHTML = `<div id="scroller" style="${BOX}"><button id="row">Row</button>${TALL}</div>`;
    const pop = await open();
    for (const top of [50, 100]) {
      await rightClick(root.querySelector('#row')!);
      expect(pop.open).toBe(true);
      root.querySelector('#scroller')!.scrollTop = top;
      await settle();
      expect(pop.open, `scrolled to ${top}`).toBe(false);
    }
  });

  it('closes on a picked item with dismiss-event="pick" (the documented context menu)', async () => {
    mount(`<div id="list"><button id="row">Row</button></div>
      <u-popover for="#list" trigger="contextmenu" dismiss-event="pick">
        <u-menu><u-menu-item value="rename">Rename</u-menu-item></u-menu>
      </u-popover>`);
    const pop = await open();
    await rightClick(host.querySelector('#row')!);
    expect(pop.open).toBe(true);
    (host.querySelector('u-menu-item') as HTMLElement).click();
    await settle();
    expect(pop.open).toBe(false);
  });
});
