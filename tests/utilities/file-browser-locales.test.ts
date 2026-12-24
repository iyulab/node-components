import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Every language of the file browser has every sentence with the same blanks — a missing one would show English among the rest. */
const read = (dir: string) => Object.fromEntries(readdirSync(resolve(__dirname, dir)).filter((f) => f.endsWith('.json'))
  .map((f) => [f, JSON.parse(readFileSync(resolve(__dirname, dir, f), 'utf-8')) as Record<string, string>]));
const own = read('../../src/components/file-browser/locales');
const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe('u-file-browser locales', () => {
  it('has the languages the package has', () => {
    expect(Object.keys(own).sort()).toEqual(Object.keys(read('../../src/assets/locales')).sort());
  });
  it.each(Object.keys(own))('%s', (file) => {
    expect(Object.keys(own[file]).sort()).toEqual(Object.keys(own['en.json']).sort());
    for (const [key, text] of Object.entries(own[file])) expect([key, blanks(text)]).toEqual([key, blanks(own['en.json'][key])]);
  });
});
