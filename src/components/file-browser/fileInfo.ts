import { Locale } from '../../utilities/Locale.js';
import { calendarDays, resolveMoment } from '../../utilities/relativeTime.js';
import type { FileBrowserItem, FileBrowserKind, FileBrowserTreeNode } from './types.js';

const KINDS: Record<Exclude<FileBrowserKind, 'other'>, string> = {
  pdf: 'pdf',
  sheet: 'xls xlsx xlsm csv tsv ods numbers',
  document: 'doc docx odt rtf txt md hwp hwpx pages',
  slides: 'ppt pptx odp key',
  image: 'png jpg jpeg gif webp avif svg bmp tif tiff heic',
  media: 'mp3 wav m4a flac ogg mp4 mov avi mkv webm',
  archive: 'zip 7z rar gz tar tgz bz2 xz',
};
const KIND_OF = new Map(Object.entries(KINDS).flatMap(([kind, list]) => list.split(' ').map((ext) => [ext, kind as FileBrowserKind])));

/** The extension without its dot, lower case. Empty for `README` and `.gitignore`. */
export function extensionOf(name: string): string {
  return /[^.]\.([^.\s/\\]+)$/.exec(name)?.[1].toLowerCase() ?? '';
}

/** Where the name ends and the extension begins — the part a person renames. */
export function stemLength(item: FileBrowserItem): number {
  const extension = item.folder ? '' : extensionOf(item.name);
  return extension ? item.name.length - extension.length - 1 : item.name.length;
}

export function kindOf(item: FileBrowserItem): FileBrowserKind {
  return item.kind ?? KIND_OF.get(extensionOf(item.name)) ?? 'other';
}

/** The badge letters: an extension of up to four characters. */
export function badgeOf(item: FileBrowserItem): string {
  const extension = extensionOf(item.name);
  return extension.length <= 4 ? extension.toUpperCase() : '';
}

/** Milliseconds, or `NaN` when it is missing or no date. */
export function timeOf(value: FileBrowserItem['modified']): number {
  if (value === undefined || value === null || value === '') return NaN;
  return typeof value === 'number' ? value : resolveMoment(value).date.getTime();
}

const formats = new Map<string, Intl.DateTimeFormat>();
function format(locale: string, options: Intl.DateTimeFormatOptions, date: Date): string {
  const key = locale + JSON.stringify(options);
  let made = formats.get(key);
  if (!made) formats.set(key, (made = new Intl.DateTimeFormat(locale, options)));
  return made.format(date);
}

/** «today 10:24», «yesterday 18:05», then the day and time, and the date alone in other years. */
export function formatModified(value: FileBrowserItem['modified'], now = new Date()): string {
  const time = timeOf(value);
  if (Number.isNaN(time)) return '';
  const locale = Locale.get();
  const date = new Date(time);
  const days = calendarDays(date, now);
  const clock: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  if (days === 0 || days === -1) {
    const day = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day');
    return `${day} ${format(locale, clock, date)}`;
  }
  return date.getFullYear() === now.getFullYear()
    ? format(locale, { month: 'numeric', day: 'numeric', ...clock }, date)
    : format(locale, { year: 'numeric', month: 'numeric', day: 'numeric' }, date);
}

/** The full date and time. */
export function fullModified(value: FileBrowserItem['modified']): string {
  const time = timeOf(value);
  return Number.isNaN(time) ? '' : format(Locale.get(), { dateStyle: 'full', timeStyle: 'short' }, new Date(time));
}

/** The node with this id. */
export function findNode(nodes: readonly FileBrowserTreeNode[], id: string): FileBrowserTreeNode | undefined {
  for (const node of nodes) {
    const found = node.id === id ? node : findNode(node.children ?? [], id);
    if (found) return found;
  }
  return undefined;
}
