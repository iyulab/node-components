import { describe, it, expect, afterAll } from 'vitest';
import { join } from 'path';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { computeImportPath, readPackageSpecs } from '../../plugins/vite-plugin-react-wrapper';

/** A wrapper points at the element's class through a public path of its own package — never one that does not resolve. */
const roots: string[] = [];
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

describe('react wrapper — the path a wrapper imports from', () => {
  it('uses the named subpath that exports the module', () => {
    const { root, out } = pkg({ './button': './src/components/button/UButton.js' });
    expect(computeImportPath(join(out, 'components/button/UButton.js'), out, readPackageSpecs(root))).toBe('@x/pkg/button');
  });

  it('uses the key of a module that only re-exports it', () => {
    const { root, out } = pkg({ './events': './src/events/index.js' }, { 'src/events/index.ts': "export * from './RemoveEvent.js';\n" });
    expect(computeImportPath(join(out, 'events/RemoveEvent.js'), out, readPackageSpecs(root))).toBe('@x/pkg/events');
  });

  it('keeps /dist/<path> for a package with the ./dist/* wildcard, string or condition object', () => {
    for (const wildcard of ['./src/*', { types: './src/*.d.ts', import: './src/*' }]) {
      const { root, out } = pkg({ './dist/*': wildcard });
      expect(computeImportPath(join(out, 'components/InfoField.js'), out, readPackageSpecs(root))).toBe('@x/pkg/dist/components/InfoField.js');
    }
  });

  it('stops the build when the module has no public path', () => {
    const { root, out } = pkg({ './button': './src/components/button/UButton.js' });
    expect(() => computeImportPath(join(out, 'components/button/forwarded-aria.js'), out, readPackageSpecs(root))).toThrow(/exports/);
  });
});
