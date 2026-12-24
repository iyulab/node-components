// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { resolve } from 'path';
import { resolveAsset, stripSheetComments } from '../../plugins/vite-plugin-glob-resolve';

describe('glob-resolve plugin', () => {
  const importer = resolve('src/components/a.ts');

  it('resolves a relative path from the importing file', () => {
    expect(resolveAsset('./b.css', importer)).toBe(resolve('src/components/b.css'));
    expect(resolveAsset('../b.css', importer)).toBe(resolve('src/b.css'));
  });

  it('resolves a package path the way node does, not as a file beside the importer', () => {
    expect(resolveAsset('vite/package.json', importer)).toMatch(/node_modules\/vite\/package\.json$/);
  });

  it('takes comments out of a sheet and leaves strings alone', () => {
    expect(stripSheetComments("/* it's a note */\n\na { content: '/* kept */'; /* gone */ color: red }")).toBe("a { content: '/* kept */';  color: red }");
  });
});
