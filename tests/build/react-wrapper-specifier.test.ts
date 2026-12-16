import { describe, it, expect, afterAll } from 'vitest';
import { join } from 'path';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { computeImportPath, readPackageSpecs, toSourceTarget } from '../../plugins/vite-plugin-react-wrapper';

/** A wrapper points at the element's class through a public path of its own package — never one that does not resolve. */
const roots: string[] = [];
/** The publish workflow rewrites `./src/` targets to `./dist/` **before** it builds, so a build meets both shapes. */
const rewritten = (v: unknown) => JSON.parse(JSON.stringify(v).replaceAll('"./src/', '"./dist/'));
function pkg(exportsMap: unknown, files: Record<string, string> = {}) {
  const root = mkdtempSync(join(tmpdir(), 'wrapper-spec-'));
  roots.push(root);
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: '@x/pkg', exports: exportsMap }));
  for (const [p, text] of Object.entries(files)) {
    mkdirSync(join(root, p, '..'), { recursive: true });
    writeFileSync(join(root, p), text);
  }
  return { root, out: join(root, 'dist') };
}
afterAll(() => roots.forEach(r => rmSync(r, { recursive: true, force: true })));

describe.each([['source targets', (v: unknown) => v], ['targets rewritten to ./dist/ for publishing', rewritten]])('react wrapper — the path a wrapper imports from (%s)', (_name, shape) => {
  it('uses the named subpath that exports the module', () => {
    const { root, out } = pkg(shape({ './button': './src/components/button/UButton.js' }));
    expect(computeImportPath(join(out, 'components/button/UButton.js'), out, readPackageSpecs(root))).toBe('@x/pkg/button');
  });

  it('uses the key of a module that only re-exports it', () => {
    const { root, out } = pkg(shape({ './events': './src/events/index.js' }), { 'src/events/index.ts': "export * from './RemoveEvent.js';\n" });
    expect(computeImportPath(join(out, 'events/RemoveEvent.js'), out, readPackageSpecs(root))).toBe('@x/pkg/events');
  });

  it('keeps /dist/<path> for a package with the ./dist/* wildcard, string or condition object', () => {
    for (const wildcard of ['./src/*', { types: './src/*.d.ts', import: './src/*' }]) {
      const { root, out } = pkg(shape({ './dist/*': wildcard }));
      expect(computeImportPath(join(out, 'components/InfoField.js'), out, readPackageSpecs(root))).toBe('@x/pkg/dist/components/InfoField.js');
    }
  });

  it('stops the build when the module has no public path', () => {
    const { root, out } = pkg(shape({ './button': './src/components/button/UButton.js' }));
    expect(() => computeImportPath(join(out, 'components/button/forwarded-aria.js'), out, readPackageSpecs(root))).toThrow(/exports/);
  });
});

it('maps a rewritten target back to its source, and leaves a source target alone', () => {
  expect(toSourceTarget('./dist/components/button/UButton.js')).toBe('./src/components/button/UButton.js');
  expect(toSourceTarget('./src/base.js')).toBe('./src/base.js');
});
