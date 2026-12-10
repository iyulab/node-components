/// <reference types="@vitest/browser-playwright" />
import { userEvent } from 'vitest/browser';

/**
 * The pointer stays wherever the previous test (or the previous file) left it. A newly mounted element that lands under
 * it is hovered without any move: Chromium sends `pointerover` once layout puts the element there. That is correct
 * behaviour for a real user, so a test that counts what the pointer announces parks it first, in a corner nothing is
 * mounted in.
 */
export async function parkPointer(): Promise<void> {
  const away = document.createElement('button');
  away.style.cssText = 'position:fixed;right:0;bottom:0;width:12px;height:12px;padding:0';
  document.body.appendChild(away);
  await userEvent.hover(away);
  away.remove();
}
