# u-file-browser

```ts
import '@iyulab/components/file-browser';
```

**Tag:** `u-file-browser`

Shows one folder and lets people open, select, rename, move, delete, download and upload. It does not know where the files
are: the app gives the folder on screen, and the element says what a person asked for with events. It never changes the
items itself — give it new `items` when something was done, or call `reject()` when it was not.

```html
<u-file-browser id="files" style="height: 600px"></u-file-browser>
```

```ts
import type { UFileBrowser } from '@iyulab/components/file-browser';

const files = document.querySelector<UFileBrowser>('#files')!;

files.path = [{ id: 'root', name: 'Shared' }, { id: 'plans', name: 'Plans' }]; // the last one is on screen
files.items = [
  { id: 'f1', name: 'Structure', folder: true, count: 42 },
  { id: 'a1', name: 'A-101.pdf', href: '/files/a1', size: 4_200_000, modified: '2026-12-16T09:00:00Z', by: 'Kim' },
];

files.addEventListener('navigate', (e) => console.log('open folder', e.detail.id));
files.addEventListener('rename', (e) => {
  const { id, name } = e.detail;
  if (files.items.some((it) => it.name === name)) files.reject(id, `“${name}” is already in this folder.`);
  else files.items = files.items.map((it) => (it.id === id ? { ...it, name } : it));
});
```

Give the element a height; the list scrolls inside it. Thousands of items are fine: only the rows on screen are drawn.

## Answering

`rename`, `move` and `delete` wait for an answer.

- **It was done** — set new `items`. The name field or dialog closes when the item has its new name or is gone.
- **It was not** — `reject(ids, reason)`. A name keeps what was typed with the reason under it; the move and delete dialogs
  stay open with the reason inside. After dragging, where there is no dialog, the reason stands above the list.
- **Cancel the event** (`preventDefault()`) to stop waiting without a reason.

`delete` carries `counts`: how many items each folder showed when the person agreed. If a folder holds more by now, reject it.

## What a person may do

`can` on an item lists `'open' | 'download' | 'rename' | 'move' | 'delete'`; left out, everything. With several items selected
an action is offered only when every one of them allows it. `folderCan` lists `'upload' | 'create-folder'`. `readonly` leaves
opening and downloading.

`actions` on an item adds the app's own (`{ id, label, icon? }`) to its menu and to the selection bar; `action` reports the choice.

## Items

| Field | Meaning |
|-------|---------|
| `folder` | Sorted before files. Opening it fires `navigate`; files fire `open` |
| `href` | The name is a real link. A plain press fires `open` (or `navigate`) first — cancel it to stay on the page. Ctrl/⌘ and middle presses are the browser's |
| `pinned` | On top whatever the sort is |
| `count` | How many items a folder holds |
| `kind` | Badge colour: `'pdf' \| 'sheet' \| 'document' \| 'slides' \| 'image' \| 'media' \| 'archive' \| 'other'`. Read from the extension when left out |
| `icon`, `iconLib` | A `u-icon` instead of the badge |
| `note` | A short remark beside the name |
| `location` | Where it is, under the name — for what was found in other folders |
| `thumbnail` | Picture address for the tile view |

## Moving without dragging

Rows can be dragged onto a folder in the list, a step of the path or the tree. The same is done with *Move…*, a dialog with
the folder tree, and with Ctrl/⌘+X here and Ctrl/⌘+V in another folder. Set `tree` to give the dialog the whole tree; without
it the dialog knows only the path and the folders on screen. A node with `lazy: true` fires `folder-expand` when it is opened;
answer with a `tree` that has its `children`.

## Uploading

`upload` has the files in the order they were chosen. The element does not stop a file whose name is already there — a new version
is the app's to decide. `accept` and `max-size` are checked, and what is not taken is listed with the reason. Show what is on its
way with `uploads`:

```ts
files.addEventListener('upload', (e) => {
  files.uploads = e.detail.files.map((f, i) => ({ id: `${i}`, name: f.name, loaded: 0, total: f.size }));
});
files.addEventListener('upload-cancel', (e) => {
  files.uploads = files.uploads.filter((u) => u.id !== e.detail.id);
});
```

A failed upload has `error`; it offers *Retry* (`upload-retry`) and *Dismiss* (`upload-dismiss`).

## Folders read in parts

Set `more` while there is more to read; `load-more` fires when the end comes into view. Sorting and finding only know the items
read so far, so set `host-sorted` and sort where the files are when `sort-change` fires, and `host-found` for finding.

## Finding in other folders

The element narrows the items it has. To look further — in the folders below, or on a server — set `host-found` and answer
`query-change` with new `items`; the element draws them as they come. Give each its `location`, which stands under the name.

```ts
files.hostFound = true;
let asked = 0;
files.addEventListener('query-change', async (e) => {
  const turn = ++asked;
  files.loading = true;
  const items = e.detail.query ? await searchFiles(e.detail.query) : await readFolder(files.path.at(-1)!.id);
  if (turn !== asked) return; // a later word is on its way
  files.items = items;
  files.loading = false;
});
```

It fires for every change, so wait a moment before asking a server; not while a letter is being composed. An empty `query` means it was
cleared: give the items of the folder again. No items means nothing was found, not that the folder is empty. Always answer with a
new array. The results are sorted like a folder; add `host-sorted` to keep the best match first.

Opening a folder clears the word when its `path` comes, and that is not told. `query` can be set too, to bring back a search from
an address; give it together with `path`.

## Keyboard

↑ ↓ Home End move and select (Shift widens, Ctrl/⌘ moves only) · Space selects · Ctrl/⌘+A selects all · Enter opens ·
Backspace goes up · F2 renames · Ctrl/⌘+X, Ctrl/⌘+V move · Delete deletes · Shift+F10 opens the row menu · Escape clears.
↑ from the first row reaches the column heads.

---

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `path` | `FileBrowserFolder[]` | `[]` | — | From the top folder to the one on screen (`{ id, name }`) |
| `items` | `FileBrowserItem[]` | `[]` | — | What is in the folder |
| `tree` | `FileBrowserTreeNode[]` | — | — | Folder tree for the side and the move dialog |
| `hideTree` | `boolean` | `false` | ✓ | Attribute `hide-tree`. Keep the tree for the dialog only |
| `folderCan` | `FileBrowserFolderAbility[]` | — | — | What may be done in this folder; both when left out |
| `uploads` | `FileBrowserUpload[]` | `[]` | — | Files on their way (`{ id, name, loaded, total, error? }`) |
| `fields` | `FileBrowserField[]` | `['modified', 'size', 'by']` | — | Built-in columns after the name |
| `columns` | `FileBrowserColumn[]` | `[]` | — | Columns the app adds (`{ id, label, value, sortValue?, width?, align? }`) |
| `selected` | `string[]` | `[]` | — | Ids of the selected items |
| `sort` | `FileBrowserSort` | `{ column: 'name', direction: 'ascending' }` | — | `{ column, direction }`. Pinned items and folders stay first |
| `hostSorted` | `boolean` | `false` | ✓ | Attribute `host-sorted`. Keep the order given and only fire `sort-change` |
| `query` | `string` | `''` | — | What is looked for |
| `hostFound` | `boolean` | `false` | ✓ | Attribute `host-found`. The items are what the app found: do not narrow them, only fire `query-change` |
| `view` | `'list' \| 'tile'` | `'list'` | ✓ | Rows with columns, or tiles |
| `more` | `boolean` | `false` | ✓ | There is more to read |
| `loading` | `boolean` | `false` | ✓ | The folder is being read |
| `error` | `string` | `''` | — | Why the folder could not be read; offers *Read again* (`reload`) |
| `readonly` | `boolean` | `false` | ✓ | Only opening and downloading |
| `readonlyReason` | `string` | `''` | — | Attribute `readonly-reason`. Shown in the status line |
| `deleteNote` | `string` | `''` | — | Attribute `delete-note`. A line in the delete dialog — how to get things back, for instance |
| `accept` | `string` | — | — | File types to take, as in the native `accept` |
| `maxSize` | `number` | — | — | Attribute `max-size`. Largest file taken, in bytes |

## Methods

| Method | Returns | Description |
|--------|---------|-------------|
| `reject(ids, reason)` | `void` | What was asked for was not done — see *Answering* |
| `startRename(id)` | `void` | Open a name for editing, for a folder that was just made for instance |
| `focus(options?)` | `void` | Focus the list |

## Slots

| Slot | Description |
|------|-------------|
| `actions` | Buttons of the app in the toolbar |

## CSS Parts

| Part | Description |
|------|-------------|
| `base` | The box with the border |
| `toolbar` | Path, find, view and upload |
| `selection-bar` | Stands in place of the toolbar while something is selected (at the bottom when narrow) |
| `tree` | The folder tree at the side |
| `list` | The scrolling list |
| `status` | The line at the bottom |

## Events

All can be canceled except `selection-change`, `query-change`, `upload-refuse`, `folder-expand`, `load-more` and `reload`.

| Event | Description |
|-------|-------------|
| `navigate` | A folder was asked for (`detail: { id }`) |
| `open` | A file was opened (`detail: { id }`) |
| `selection-change` | The selection changed (`detail: { ids }`) |
| `rename` | A new name was entered (`detail: { id, name }`) |
| `move` | Items should move (`detail: { ids, to }`) |
| `delete` | Deleting was confirmed (`detail: { ids, counts }`) |
| `download` | Items should be downloaded (`detail: { ids }`) |
| `action` | One of the app's actions was chosen (`detail: { id, ids }`) |
| `upload` | Files were chosen or dropped (`detail: { files, to }`) |
| `upload-refuse` | Files that were not taken (`detail: { files: { file, reason }[] }`, `'type' \| 'size' \| 'folder'`) |
| `upload-cancel` | Stop an upload (`detail: { id }`) |
| `upload-retry` | Try a failed upload again (`detail: { id }`) |
| `upload-dismiss` | Clear a failed upload away (`detail: { id }`) |
| `folder-create` | A new folder was asked for (`detail: { to }`) |
| `folder-expand` | A `lazy` tree node was opened (`detail: { id }`) |
| `load-more` | The end came into view while `more` is set |
| `reload` | Reading the folder again was asked for |
| `sort-change` | Another sort was asked for (`detail: { column, direction }`) |
| `query-change` | What is looked for changed; empty when it was cleared (`detail: { query }`) |
| `view-change` | Another view was asked for (`detail: { view }`) |
