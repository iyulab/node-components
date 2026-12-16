import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { IconCache, IconRegistry } from '../../src/utilities/icons.js';
import { registerCdnIconLibraries } from '../../src/utilities/icon-cdn.js';

const CDN = ['tabler', 'heroicons', 'lucide', 'bootstrap'] as const;

afterEach(() => {
  for (const lib of CDN) IconRegistry.unregister(lib);
  IconCache.clear();
  vi.unstubAllGlobals();
});

describe('CDN icon libraries are opt-in', () => {
  it('importing the registry registers the built-in set only', () => {
    expect(IconRegistry.has('internal')).toBe(true);
    for (const lib of CDN) expect(IconRegistry.has(lib), lib).toBe(false);
  });

  it('the modules every u-icon loads carry no outside address', () => {
    // The registry and the element are always in an app that draws an icon; the CDN addresses live only in the
    // opt-in module, which is side-effect free, so a bundle without the call drops it.
    for (const file of ['src/utilities/icons.ts', 'src/components/icon/UIcon.ts']) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/jsdelivr|unpkg|cdnjs/);
    }
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { sideEffects: string[] };
    expect(pkg.sideEffects.some((g) => /icon|utilities\/\*/i.test(g))).toBe(false);
  });

  it('registerCdnIconLibraries() registers all four, or the ones named', () => {
    registerCdnIconLibraries(['lucide']);
    expect(IconRegistry.has('lucide')).toBe(true);
    expect(IconRegistry.has('tabler')).toBe(false);
    registerCdnIconLibraries();
    for (const lib of CDN) expect(IconRegistry.has(lib), lib).toBe(true);
  });

  it('a registered library fetches the name from its CDN path, style and size from the name', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response('<svg/>', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    registerCdnIconLibraries();
    await IconRegistry.resolve('tabler', 'home:filled');
    await IconRegistry.resolve('heroicons', 'academic-cap:solid:20');
    await IconRegistry.resolve('lucide', 'factory');
    await IconRegistry.resolve('bootstrap', 'pencil');
    expect(fetchMock.mock.calls.map(([u]) => u)).toEqual([
      'https://cdn.jsdelivr.net/npm/@tabler/icons@3.40.0/icons/filled/home.svg',
      'https://cdn.jsdelivr.net/npm/heroicons@2.2.0/20/solid/academic-cap.svg',
      'https://cdn.jsdelivr.net/npm/lucide-static@0.577.0/icons/factory.svg',
      'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.1/icons/pencil.svg',
    ]);
  });

  it('a 404 is a definitive not-found', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    registerCdnIconLibraries(['bootstrap']);
    expect(await IconRegistry.resolve('bootstrap', 'nope')).toBeUndefined();
  });
});
