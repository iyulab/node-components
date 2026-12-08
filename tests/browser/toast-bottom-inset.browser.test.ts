import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Toast } from '../../src/utilities/Toast.js';
import '../../src/assets/styles/tokens.css';

/** Toasts stand above what an app docks to the bottom of the screen, and take presses only where they are drawn. */
const root = document.documentElement;
const shown = () => new Promise((r) => setTimeout(r, 350));
const alerts = () => [...document.querySelectorAll('u-alert')].map((el) => el.getBoundingClientRect());

describe('Toast — the bottom of the screen', () => {
  let below: HTMLDivElement;
  beforeEach(() => {
    document.body.innerHTML = '';
    below = document.createElement('div');
    below.style.cssText = 'position:fixed;inset:0;';
    document.body.appendChild(below);
  });
  afterEach(() => {
    root.style.removeProperty('--u-viewport-inset-bottom');
    document.body.innerHTML = '';
  });

  it('stands 20px from the edge when nothing is docked', async () => {
    await Toast.message('Saved', { position: 'bottom-center', duration: 0 });
    await shown();
    expect(Math.round(window.innerHeight - alerts()[0].bottom)).toBe(20);
  });

  it('stands above the docked height, and follows it while shown', async () => {
    root.style.setProperty('--u-viewport-inset-bottom', '56px');
    await Toast.message('Saved', { position: 'bottom-center', duration: 0 });
    await shown();
    expect(Math.round(window.innerHeight - alerts()[0].bottom)).toBe(76);
    root.style.removeProperty('--u-viewport-inset-bottom');
    expect(Math.round(window.innerHeight - alerts()[0].bottom)).toBe(20);
  });

  it('a toast placed in an element ignores it', async () => {
    root.style.setProperty('--u-viewport-inset-bottom', '56px');
    const target = document.createElement('div');
    target.style.cssText = 'position:relative;width:360px;height:300px;';
    document.body.appendChild(target);
    await Toast.message('Saved', { target, position: 'bottom-center', duration: 0 });
    await shown();
    expect(Math.round(target.getBoundingClientRect().bottom - alerts()[0].bottom)).toBe(8);
  });

  it('between two toasts and beside the narrow one, a press reaches the page; on a toast it does not', async () => {
    await Toast.message('A longer message that makes this toast wide', { position: 'bottom-right', duration: 0 });
    await Toast.message('Short', { position: 'bottom-right', duration: 0 });
    await shown();
    const [wide, narrow] = alerts();
    expect(wide.left).toBeLessThan(narrow.left - 10);
    expect(wide.top - narrow.bottom).toBeGreaterThan(4);
    const at = (x: number, y: number) => document.elementFromPoint(x, y);
    expect(at(narrow.right - 20, (narrow.bottom + wide.top) / 2)).toBe(below);
    expect(at((wide.left + narrow.left) / 2, narrow.top + narrow.height / 2)).toBe(below);
    expect(at(narrow.left + narrow.width / 2, narrow.top + narrow.height / 2)!.localName).toBe('u-alert');
  });
});
