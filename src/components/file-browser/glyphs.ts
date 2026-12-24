import { svg, html, type SVGTemplateResult } from 'lit';

/** Line icons of the file browser. They live here so a page without a file browser does not carry them. */
const SHAPES = {
  folder: svg`<path d="M5 4h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2" />`,
  'folder-plus': svg`<path d="M12 19h-7a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2h4l3 3h7a2 2 0 0 1 2 2v3.5" /><path d="M16 19h6" /><path d="M19 16v6" />`,
  'folder-move': svg`<path d="M12 19h-7a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2h4l3 3h7a2 2 0 0 1 2 2v4" /><path d="M16 19h6" /><path d="M19 16l3 3l-3 3" />`,
  file: svg`<path d="M14 3v4a1 1 0 0 0 1 1h4" /><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z" />`,
  image: svg`<path d="M15 8h.01" /><path d="M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3z" /><path d="M3 16l5 -5c.93 -.9 2.07 -.9 3 0l5 5" /><path d="M14 14l1 -1c.93 -.9 2.07 -.9 3 0l3 3" />`,
  upload: svg`<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" /><path d="M7 9l5 -5l5 5" /><path d="M12 4v12" />`,
  download: svg`<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" /><path d="M7 11l5 5l5 -5" /><path d="M12 4v12" />`,
  pencil: svg`<path d="M4 20h4l10.5 -10.5a2.83 2.83 0 1 0 -4 -4l-10.5 10.5v4" /><path d="M13.5 6.5l4 4" />`,
  trash: svg`<path d="M4 7h16" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" /><path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />`,
  dots: svg`<path d="M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" /><path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" /><path d="M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />`,
  rows: svg`<path d="M4 6h16" /><path d="M4 12h16" /><path d="M4 18h16" />`,
  tiles: svg`<path d="M4 4h6v6h-6z" /><path d="M14 4h6v6h-6z" /><path d="M4 14h6v6h-6z" /><path d="M14 14h6v6h-6z" />`,
  lock: svg`<path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2z" /><path d="M8 11v-4a4 4 0 1 1 8 0v4" />`,
  pin: svg`<path d="M9 4v6l-2 4v2h10v-2l-2 -4v-6" /><path d="M12 16v5" /><path d="M8 4h8" />`,
  reload: svg`<path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4" /><path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4" />`,
  warning: svg`<path d="M12 9v4" /><path d="M12 17h.01" /><path d="M10.4 3.6l-8.1 13.5a1.9 1.9 0 0 0 1.6 2.9h16.2a1.9 1.9 0 0 0 1.6 -2.9l-8.1 -13.5a1.9 1.9 0 0 0 -3.2 0z" />`,
  sort: svg`<path d="M12 5v14" /><path d="M18 13l-6 6" /><path d="M6 13l6 6" />`,
  back: svg`<path d="M15 6l-6 6l6 6" />`,
  x: svg`<path d="M18 6l-12 12" /><path d="M6 6l12 12" />`,
  search: svg`<path d="M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" /><path d="M21 21l-6 -6" />`,
} satisfies Record<string, SVGTemplateResult>;

export type FileBrowserGlyph = keyof typeof SHAPES;

/** One line icon — decoration, hidden from assistive technology. `slot` puts it in a slot of the element around it. */
export const glyph = (name: FileBrowserGlyph, slot = '') => html`<svg class=${`glyph icon-${name}`} slot=${slot} viewBox="0 0 24 24" fill="none"
  stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SHAPES[name]}</svg>`;
