// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

/**
 * The public paths are the named subpaths in `exports`, not the file layout. Every element the barrel registers has
 * `./<dir>`, every utility the barrel exports has `./utilities/<kebab-name>`, and every target is a source module that
 * exists. A wildcard over the build output would make each file name a public contract again.
 */
const ROOT = resolve(__dirname, '..');
const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf-8'));
const exportsMap = pkg.exports as Record<string, unknown>;
const barrel = readFileSync(resolve(ROOT, 'src/index.ts'), 'utf-8');
const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

const elements = [...barrel.matchAll(/^export \* from '\.\/components\/([a-z-]+)\/(U[A-Za-z]+)\.js'/gm)];
const utilities = [...barrel.matchAll(/^export \* from '\.\/utilities\/([A-Za-z]+)\.js'/gm)].map(m => m[1]);

describe('exports — named subpaths', () => {
  it('has no wildcard over the build output', () => {
    expect(Object.keys(exportsMap).filter(k => k.startsWith('./dist'))).toEqual([]);
  });

  it('gives every element the barrel exports its own subpath, pointing at the module that registers it', () => {
    expect(elements.length).toBeGreaterThan(50);
    const missing = elements
      .filter(([, dir, cls]) => exportsMap[`./${dir}`] !== `./src/components/${dir}/${cls}.js`)
      .map(([, dir]) => dir);
    expect(missing).toEqual([]);
  });

  it('gives every utility the barrel exports a ./utilities/ subpath', () => {
    expect(utilities.length).toBeGreaterThan(10);
    const missing = utilities.filter(u => exportsMap[`./utilities/${kebab(u)}`] !== `./src/utilities/${u}.js`);
    expect(missing).toEqual([]);
  });

  it('points every source subpath at a module that exists', () => {
    const broken = Object.entries(exportsMap)
      .filter(([k, v]) => typeof v === 'string' && v.startsWith('./src/') && !k.includes('*'))
      .filter(([, v]) => !existsSync(resolve(ROOT, (v as string).replace(/\.js$/, '.ts'))))
      .map(([k]) => k);
    expect(broken).toEqual([]);
  });

  it('keeps base classes and events reachable without registering anything', () => {
    expect(exportsMap['./base']).toBe('./src/base.js');
    expect(exportsMap['./events']).toBe('./src/events/index.js');
    for (const file of ['src/base.ts', 'src/events/index.ts']) {
      const src = readFileSync(resolve(ROOT, file), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(src.trim().split(/\r?\n/).every(l => /^export \* from '\.\/[A-Za-z/]+\.js';$/.test(l.trim()))).toBe(true);
    }
  });
});
