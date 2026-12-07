// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { UAutoScroll } from '../src/components/auto-scroll/UAutoScroll.js';
import { UInput } from '../src/components/input/UInput.js';

/** A test DOM such as jsdom has neither `ResizeObserver` nor `IntersectionObserver` — elements still attach and render. */
describe('where the observers are missing', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
  });

  const withoutObservers = () => {
    vi.stubGlobal('ResizeObserver', undefined);
    vi.stubGlobal('IntersectionObserver', undefined);
  };

  it('u-auto-scroll attaches and detaches', () => {
    withoutObservers();
    const el = new UAutoScroll();
    expect(() => document.body.appendChild(el)).not.toThrow();
    expect(() => el.remove()).not.toThrow();
  });

  it('a field sized by chars keeps the width in ch', async () => {
    withoutObservers();
    const el = new UInput();
    el.chars = 8;
    document.body.appendChild(el);
    await expect(el.updateComplete).resolves.toBeDefined();
    expect(el.shadowRoot!.innerHTML).toContain('8ch');
  });
});
