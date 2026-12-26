/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import { cdp } from 'vitest/browser';
import '../../src/components/input/UInput.js';
import '../../src/components/select/USelect.js';
import '../../src/components/date-picker/UDatePicker.js';

/** On paper nothing can be pressed: a field prints its value and unit, not its buttons or the room they take. */
const setMedia = async (media: 'print' | '') => {
  await cdp().send('Emulation.setEmulatedMedia', { media });
  await new Promise((r) => setTimeout(r, 60));
};
const shown = (el: Element) => [...el.shadowRoot!.querySelectorAll<HTMLElement>('.suffix-item, .side')]
  .filter((item) => item.getClientRects().length > 0).length;

afterEach(async () => { await setMedia(''); document.body.replaceChildren(); });

describe('fields on paper', () => {
  it.each([
    ['<u-input type="number" value="10" clearable></u-input>'],
    ['<u-input type="number" stepper="sides" value="10"></u-input>'],
    ['<u-input type="password" value="x"></u-input>'],
    ['<u-select value="a" clearable><u-option value="a">A</u-option></u-select>'],
    ['<u-date-picker value="2026-12-01" clearable></u-date-picker>'],
  ])('%s prints no buttons', async (markup) => {
    document.body.innerHTML = markup;
    const el = document.body.firstElementChild as HTMLElement & { updateComplete: Promise<unknown> };
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 60));
    expect(shown(el)).toBeGreaterThan(0);
    await setMedia('print');
    expect(shown(el)).toBe(0);
  });

  it('the narrowest width no longer counts the buttons', async () => {
    document.body.innerHTML = '<u-input type="number" value="10" style="width: 10px"></u-input>';
    const el = document.body.firstElementChild as HTMLElement & { updateComplete: Promise<unknown> };
    await el.updateComplete;
    const width = () => el.shadowRoot!.querySelector('.container')!.getBoundingClientRect().width;
    const onScreen = width();
    await setMedia('print');
    expect(onScreen - width()).toBeGreaterThanOrEqual(47);
  });
});
