import { describe, it, expect, afterEach } from 'vitest';
import '../../src/components/tooltip/UTooltip.js';
import '../../src/components/popover/UPopover.js';
import type { UTooltip } from '../../src/components/tooltip/UTooltip.js';

/**
 * An open floating element is drawn above everything, whatever stacking context its anchor sits in: a sticky header
 * and a pinned column of a scrolling board, an ancestor with a `transform`. Its `z-index` only counts inside the nearest
 * stacking context, so without the top layer the board's sticky cells covered it, and a transformed ancestor became
 * the containing block of `position: fixed` and carried it away.
 */

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

async function openTip(tip: UTooltip, target: HTMLElement) {
  await tip.show(target);
  await tip.updateComplete;
  await frame();
}

/** Every corner of the tooltip box (inset by 2px) hit-tests to the tooltip or something inside it. */
function cornersHitTip(tip: HTMLElement): string[] {
  const r = tip.getBoundingClientRect();
  const points = [[r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2]];
  const prev = tip.style.pointerEvents;
  tip.style.pointerEvents = 'auto';
  const misses = points
    .map(([x, y]) => document.elementFromPoint(x, y))
    .filter((el) => !(el && (el === tip || tip.contains(el))))
    .map((el) => (el as HTMLElement | null)?.className || String(el));
  tip.style.pointerEvents = prev;
  return misses;
}

describe('floating elements — the top layer', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('🔴a tooltip in a cell of a board with a sticky header and a pinned column is not covered by them', async () => {
    document.body.innerHTML = `
      <div style="width: 360px; height: 240px; overflow: auto; position: relative;">
        <div style="width: 900px; height: 900px; position: relative;">
          <div class="sticky-head" style="position: sticky; top: 0; z-index: 4; height: 60px; background: rgb(200, 0, 0);"></div>
          <div style="display: flex;">
            <div class="sticky-col" style="position: sticky; left: 0; z-index: 3; width: 120px; height: 300px; background: rgb(0, 0, 200);"></div>
            <div style="position: relative; z-index: 2; padding: 4px;">
              <span id="mark" style="display: inline-block; width: 16px; height: 16px; background: black;">
                <u-tooltip strategy="fixed" placement="top">Basis for this mark, read here</u-tooltip>
              </span>
            </div>
          </div>
        </div>
      </div>`;
    const tip = document.querySelector('u-tooltip') as UTooltip;
    await openTip(tip, document.querySelector('#mark') as HTMLElement);
    expect(cornersHitTip(tip)).toEqual([]);
  });

  it('🔴an ancestor with a transform does not carry a fixed tooltip away from its anchor', async () => {
    document.body.innerHTML = `
      <div style="padding: 120px 160px;">
        <div style="transform: rotate(45deg); width: 20px; height: 20px; background: black;">
          <span id="mark" style="display: block; width: 20px; height: 20px;">
            <u-tooltip strategy="fixed" placement="top" offset="4">Basis</u-tooltip>
          </span>
        </div>
      </div>`;
    const tip = document.querySelector('u-tooltip') as UTooltip;
    const mark = document.querySelector('#mark') as HTMLElement;
    await openTip(tip, mark);
    const a = mark.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    // Above the anchor's box, centred on it — not somewhere relative to the rotated box.
    expect(Math.abs(t.bottom + 4 - a.top), `tooltip bottom ${t.bottom} vs anchor top ${a.top}`).toBeLessThan(2);
    expect(Math.abs((t.left + t.right) / 2 - (a.left + a.right) / 2), 'centred').toBeLessThan(2);
  });

  it('leaves the top layer when closed, and the default strategy is placed the same', async () => {
    document.body.innerHTML = `
      <div style="padding: 80px;"><button id="b">Save</button><u-tooltip for="#b" placement="bottom">Saves</u-tooltip></div>`;
    const tip = document.querySelector('u-tooltip') as UTooltip;
    const b = document.querySelector('#b') as HTMLElement;
    await openTip(tip, b);
    expect(tip.matches(':popover-open')).toBe(true);
    const t = tip.getBoundingClientRect();
    expect(Math.abs(t.top - b.getBoundingClientRect().bottom)).toBeLessThan(2);

    await tip.hide();
    await tip.updateComplete;
    await Promise.all(tip.getAnimations().map((a) => a.finished.catch(() => undefined)));
    await frame();
    expect(tip.matches(':popover-open')).toBe(false);
    expect(tip.hasAttribute('popover')).toBe(false);
  });
});
