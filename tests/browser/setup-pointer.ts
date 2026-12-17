import { beforeEach } from 'vitest';
import { parkPointer } from './pointer.js';

/**
 * Every test starts with the pointer away from where elements are mounted. It otherwise stays where the last test — or the
 * last file — left it, and whatever lands under it is measured hovered: a sub-menu opens, a button has its hover face. Which
 * test fails then depends on the order the files ran in. Parks only when the pointer has been in the page since.
 */
let moved = true;
for (const type of ['pointerover', 'pointermove']) {
  window.addEventListener(type, () => { moved = true; }, { capture: true, passive: true });
}

beforeEach(async () => {
  if (!moved) return;
  await parkPointer();
  moved = false;
});
