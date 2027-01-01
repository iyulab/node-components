/// <reference types="@vitest/browser-playwright" />
import { afterEach, expect, it } from 'vitest';
import '../../src/components/file-browser/UFileBrowser.js';
import { commit, compose } from './ime.js';

afterEach(() => { document.body.replaceChildren(); });

it('u-file-browser — a syllable being composed is not told; what it became is told once', async () => {
  const el = document.createElement('u-file-browser');
  Object.assign(el, { hostFound: true, path: [{ id: 'a', name: 'A' }], items: [{ id: '1', name: '도면.pdf' }] });
  el.style.cssText = 'width: 900px; height: 400px';
  const told: string[] = [];
  el.addEventListener('query-change', (e) => { told.push(e.detail.query); });
  document.body.append(el);
  await el.updateComplete;
  await new Promise((r) => setTimeout(r, 100));
  el.shadowRoot!.querySelector<HTMLElement>('.find')!.focus();
  await compose(['ㄷ', '도']);
  expect(told).toEqual([]);
  await commit('도');
  await compose(['ㅁ', '며', '면']);
  expect(told).toEqual(['도']);
  await commit('면');
  await new Promise((r) => setTimeout(r, 50));
  expect(told).toEqual(['도', '도면']);
});
