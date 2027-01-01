/** What a person may do with an item. */
export type FileBrowserAbility = 'open' | 'download' | 'rename' | 'move' | 'delete';
/** What a person may do in the folder itself. */
export type FileBrowserFolderAbility = 'upload' | 'create-folder';
export type FileBrowserView = 'list' | 'tile';
/** The built-in columns after the name. */
export type FileBrowserField = 'modified' | 'size' | 'by';
/** Decides the badge colour. Without it the kind is read from the extension. */
export type FileBrowserKind = 'pdf' | 'sheet' | 'document' | 'slides' | 'image' | 'media' | 'archive' | 'other';

/** One step of the way to the folder on screen. */
export interface FileBrowserFolder {
  id: string;
  name: string;
}

/** An action the app adds to an item (versions, share …). */
export interface FileBrowserAction {
  id: string;
  label: string;
  /** `u-icon` name. */
  icon?: string;
  /** `u-icon` library. */
  iconLib?: string;
}

/** A file or a folder in the folder on screen. */
export interface FileBrowserItem {
  id: string;
  name: string;
  /** A folder: sorted before files, opened with `navigate`, takes dropped items. */
  folder?: boolean;
  /** Bytes. */
  size?: number;
  modified?: Date | string | number;
  /** Who changed it last. */
  by?: string;
  /** How many items a folder holds. Shown in the size column and when the folder is deleted. */
  count?: number;
  kind?: FileBrowserKind;
  /** The name becomes a real link to this address. */
  href?: string;
  /** Stays on top whatever the sort is. */
  pinned?: boolean;
  /** `u-icon` name drawn instead of the type badge. */
  icon?: string;
  /** `u-icon` library of `icon`. */
  iconLib?: string;
  /** A short remark beside the name. */
  note?: string;
  /** Where it is, for an item that is not in the folder on screen (what was found in others). Stands under the name. */
  location?: string;
  /** Picture address for the tile view. */
  thumbnail?: string;
  /** Actions the app adds. With several items selected only the ones every item has are offered. */
  actions?: FileBrowserAction[];
  /** What may be done with it. Everything when left out. */
  can?: FileBrowserAbility[];
}

/** A folder in the folder tree. */
export interface FileBrowserTreeNode extends FileBrowserFolder {
  children?: FileBrowserTreeNode[];
  /** There are folders inside that are not in `children` yet. Opening the node dispatches `folder-expand`. */
  lazy?: boolean;
}

/** A file on its way up. */
export interface FileBrowserUpload {
  id: string;
  name: string;
  /** Bytes sent. */
  loaded: number;
  /** Bytes in all. */
  total: number;
  /** Why it failed. */
  error?: string;
}

/** A column the app adds after the built-in ones. */
export interface FileBrowserColumn {
  id: string;
  label: string;
  value: (item: FileBrowserItem) => string;
  /** What to sort by. `value` when left out. */
  sortValue?: (item: FileBrowserItem) => string | number;
  /** CSS width. */
  width?: string;
  align?: 'start' | 'end';
}

export interface FileBrowserSort {
  /** `name`, `modified`, `size`, `by` or the id of an added column. */
  column: string;
  direction: 'ascending' | 'descending';
}

/** A file that was chosen or dropped and not taken. */
export interface FileBrowserRefusal {
  file: File;
  /** `type`: not allowed by `accept`. `size`: larger than `maxSize`. `folder`: a folder was dropped. */
  reason: 'type' | 'size' | 'folder';
}

/** Events `<u-file-browser>` dispatches. The element never changes the data itself: it says what a person asked for. */
export interface UFileBrowserEventMap {
  /** A folder was asked for: a row, the path, the tree or the up key. */
  'navigate': CustomEvent<{ id: string }>;
  /** A file was opened. With `href` the browser follows the link unless this is canceled. */
  'open': CustomEvent<{ id: string }>;
  /** The selection changed. */
  'selection-change': CustomEvent<{ ids: string[] }>;
  /** A new name was entered. Answer with new `items` or `reject()`. */
  'rename': CustomEvent<{ id: string; name: string }>;
  /** Items should move to another folder. Answer with new `items` or `reject()`. */
  'move': CustomEvent<{ ids: string[]; to: string }>;
  /** Deleting was confirmed. `counts` has the item count each folder showed. Answer with new `items` or `reject()`. */
  'delete': CustomEvent<{ ids: string[]; counts: Record<string, number> }>;
  'download': CustomEvent<{ ids: string[] }>;
  /** An action the app added was chosen. */
  'action': CustomEvent<{ id: string; ids: string[] }>;
  /** Files were chosen or dropped, in the order they were chosen. */
  'upload': CustomEvent<{ files: File[]; to: string }>;
  /** Files that were chosen or dropped and not taken. */
  'upload-refuse': CustomEvent<{ files: FileBrowserRefusal[] }>;
  'upload-cancel': CustomEvent<{ id: string }>;
  'upload-retry': CustomEvent<{ id: string }>;
  /** A failed upload was cleared away. */
  'upload-dismiss': CustomEvent<{ id: string }>;
  /** A new folder was asked for. */
  'folder-create': CustomEvent<{ to: string }>;
  /** A `lazy` tree node was opened. */
  'folder-expand': CustomEvent<{ id: string }>;
  /** The end of the list came into view while `more` is set. */
  'load-more': CustomEvent<void>;
  /** Reading the folder again was asked for on the error screen. */
  'reload': CustomEvent<void>;
  'sort-change': CustomEvent<FileBrowserSort>;
  /** What is looked for changed; empty when it was cleared. Not told while a letter is being composed. */
  'query-change': CustomEvent<{ query: string }>;
  'view-change': CustomEvent<{ view: FileBrowserView }>;
}
