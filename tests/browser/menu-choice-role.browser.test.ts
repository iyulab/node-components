import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/menu/UMenu.js';
import '../../src/components/menu-item/UMenuItem.js';
import type { UMenu } from '../../src/components/menu/UMenu.js';
import type { UMenuItem } from '../../src/components/menu-item/UMenuItem.js';

/**
 * A menu one chooses from says what is chosen: the mark alone is only for the eye.
 * NEGATIVE: a menu of actions stays a menu of plain items, and an item that opens a submenu is never a choice.
 */
afterEach(() => document.body.replaceChildren());

async function mount(markup: string) {
  document.body.innerHTML = markup;
  const menu = document.querySelector('u-menu') as UMenu;
  await menu.updateComplete;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return { menu, says: () => [...document.querySelectorAll<UMenuItem>('u-menu-item')].map((i) => [i.getAttribute('role'), i.getAttribute('aria-checked')]) };
}

describe('u-menu — what is chosen is said', () => {
  it('one of several: radio items, and the check follows a pick', async () => {
    const { says } = await mount('<u-menu selection="single"><u-menu-item value="a" selected>A</u-menu-item><u-menu-item value="b">B</u-menu-item></u-menu>');
    expect(says()).toEqual([['menuitemradio', 'true'], ['menuitemradio', 'false']]);
    await userEvent.click(document.querySelectorAll('u-menu-item')[1]);
    await expect.poll(says).toEqual([['menuitemradio', 'false'], ['menuitemradio', 'true']]);
  });

  it('any of several: checkbox items, also in a submenu — the item that opens it is not one', async () => {
    const { menu, says } = await mount('<u-menu selection="multiple" inline><u-menu-item expanded>More<u-menu-item selected>C</u-menu-item></u-menu-item></u-menu>');
    await expect.poll(says).toEqual([['menuitem', null], ['menuitemcheckbox', 'true']]);
    menu.selection = 'none';
    await expect.poll(says).toEqual([['menuitem', null], ['menuitem', null]]);
  });

  it('actions stay plain; an item the author made a choice says so', async () => {
    const { says } = await mount('<u-menu><u-menu-item role="menuitemradio" selected>Lead</u-menu-item><u-menu-item>Sign out</u-menu-item></u-menu>');
    expect(says()).toEqual([['menuitemradio', 'true'], ['menuitem', null]]);
  });
});
