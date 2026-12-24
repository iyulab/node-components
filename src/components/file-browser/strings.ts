import { Locale } from '../../utilities/Locale.js';
import type en from './locales/en.json';

/** The words of the file browser — its own locale table, so a page without one does not carry them. */
export type FileBrowserText = keyof typeof en;

export const strings = Locale.namespace<FileBrowserText>('u-file-browser');

for (const [path, table] of Object.entries(import.meta.glob('./locales/*.json', { eager: true, import: 'default' }))) {
  strings.register(path.slice(path.lastIndexOf('/') + 1, -5), table as Record<FileBrowserText, string>);
}

/** `count` items, in the singular where the language has one. */
export function countItems(count: number): string {
  const one = new Intl.PluralRules(Locale.get()).select(count) === 'one' && count === 1;
  return strings.text(one ? 'item' : 'items', { count: count.toLocaleString(Locale.get()) });
}
