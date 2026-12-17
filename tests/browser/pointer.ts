/// <reference types="@vitest/browser-playwright" />
import { commands } from 'vitest/browser';

declare module 'vitest/browser' {
  interface BrowserCommands {
    /** Moves the real mouse to the far corner of the browser page (`vitest.config.ts`). */
    parkMouse: () => Promise<void>;
  }
}

/**
 * The pointer stays wherever the previous test (or the previous file) left it. A newly mounted element that lands under
 * it is hovered without any move: Chromium sends `pointerover` once layout puts the element there. That is correct
 * behaviour for a real user, so the pointer is parked in a far corner before every test (`setup-pointer.ts`); a test that
 * mounts several times may park it again. Moves the mouse directly — hovering an element waits for it to hold still, which
 * tripled the time of the whole run.
 */
export async function parkPointer(): Promise<void> {
  await commands.parkMouse();
}
