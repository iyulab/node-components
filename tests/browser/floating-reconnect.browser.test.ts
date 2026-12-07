import { describe, it, expect, afterEach } from 'vitest';
import '../../src/components/tooltip/UTooltip.js';
import '../../src/components/popover/UPopover.js';
import type { UTooltip } from '../../src/components/tooltip/UTooltip.js';
import type { UPopover } from '../../src/components/popover/UPopover.js';

/**
 * A list that reorders its rows takes elements out and puts them back. A floating element must keep working after that,
 * and one moved to another parent must follow the new parent.
 */
const settle = () => new Promise((r) => setTimeout(r, 400));

describe('floating elements taken out and put back', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('a tooltip still opens after its row moved', async () => {
    document.body.innerHTML = '<ul><li id="a"><button>A<u-tooltip show-delay="0">tip</u-tooltip></button></li><li id="b">B</li></ul>';
    const tip = document.querySelector('u-tooltip') as UTooltip;
    const button = document.querySelector('button')!;
    await tip.updateComplete;
    document.querySelector('ul')!.append(document.querySelector('#a')!);
    await tip.updateComplete;
    button.focus();
    await settle();
    expect(tip.open).toBe(true);
    expect(button.getAttribute('aria-describedby')).toBe(tip.id);
  });

  it('a popover still opens after its row moved', async () => {
    document.body.innerHTML = '<ul><li id="a"><button id="t">A</button><u-popover for="#t">menu</u-popover></li><li id="b">B</li></ul>';
    const pop = document.querySelector('u-popover') as UPopover;
    await pop.updateComplete;
    document.querySelector('ul')!.append(document.querySelector('#a')!);
    await pop.updateComplete;
    document.querySelector<HTMLElement>('#t')!.click();
    await settle();
    expect(pop.open).toBe(true);
  });

  it('a tooltip moved to another parent describes the new parent only', async () => {
    document.body.innerHTML = '<button id="one">1<u-tooltip>tip</u-tooltip></button><button id="two">2</button>';
    const tip = document.querySelector('u-tooltip') as UTooltip;
    const [one, two] = [document.querySelector('#one')!, document.querySelector('#two')!];
    await tip.updateComplete;
    two.append(tip);
    await tip.updateComplete;
    expect(one.hasAttribute('aria-describedby')).toBe(false);
    expect(two.getAttribute('aria-describedby')).toBe(tip.id);
  });

  it('anchors set by code stay after the element moved', async () => {
    document.body.innerHTML = '<button id="t">T</button><div id="one"><u-popover>menu</u-popover></div><div id="two"></div>';
    const pop = document.querySelector('u-popover') as UPopover;
    const target = document.querySelector('#t') as HTMLElement;
    pop.anchors = [target];
    await pop.updateComplete;
    document.querySelector('#two')!.append(pop);
    await pop.updateComplete;
    expect(pop.anchors).toEqual([target]);
    target.click();
    await settle();
    expect(pop.open).toBe(true);
  });
});
