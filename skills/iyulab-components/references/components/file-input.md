# u-file-input

```ts
import '@iyulab/components/file-input';
```

**Tag:** `u-file-input`

File picker with a design-system-styled trigger button and a selected-file(s) status display,
wrapping a hidden native `<input type="file">`. Form-associated (`formAssociated = true`).

`value` is always `File[] | null` — even with `multiple` off, a selected file is held as a
one-element array. On form submission: 0 files → nothing is sent for `name`; 1 file → the `File`
itself; more than 1 file → a `FormData` with the same `File` repeatedly appended under `name`,
matching what a native `<input type="file" multiple>` submits.

```html
<u-file-input name="attachment" required accept="image/*"></u-file-input>

<u-file-input name="attachments" multiple accept=".csv,.xlsx"></u-file-input>

<u-file-input name="drawings" directory label="Drawing folder"></u-file-input>
```

```ts
const picker = document.querySelector('u-file-input');
picker.addEventListener('change', () => {
  console.log(picker.value); // File[] | null
});
```

`directory` picks a folder instead of files: every file under it lands in `value`, and each `File`'s
`webkitRelativePath` is its path from the picked folder (`plans/sub/b.txt`). The trigger reads "Choose folder"
and the status shows the folder name and file count. A folder implies `multiple`; browsers ignore `accept` in
folder mode, so filter `value` in `change` if you need to.

## Drop zone and size limit

```html
<u-file-input name="receipts" multiple dropzone accept=".pdf,image/*" max-size="10000000"></u-file-input>
```

`dropzone` draws a box around the control that takes dropped files; a drop is handled like a choice (`value` is
replaced, `input` and `change` fire; without `multiple` the first file is taken). While files are dragged over it the
host has `:state(dragover)`. The zone adds no Tab stop — the trigger button stays the keyboard path. A disabled,
read-only or `directory` control takes no drop (and the browser does not open the file either).

A file that is not taken goes in no `value`: it is reported by the `reject` event and announced under the control.
`max-size` (bytes) applies to choosing and dropping; `accept` is checked on drop (the picker window applies it itself).
When nothing is left, the previous selection stays. List the chosen files with [`u-file-item`](./file-item.md).

```ts
picker.addEventListener('reject', (e) => {
  for (const { file, reason } of e.detail.files) log(file.name, reason); // 'type' | 'size' | 'count' | 'image'
});
```

## Photos: smaller, and without where they were taken

```html
<u-file-input name="photo" accept="image/*" image-max-dimension="1600"></u-file-input>
```

With `image-max-dimension` every photo that is chosen or dropped is drawn again with its longest side at most that many
pixels, and that copy is the `value`. Drawing it again drops what the camera wrote into the file — the place, the time, the
device — so this holds for photos that were already small enough, too. The rotation is applied.

- A JPEG, PNG or WebP keeps its format and anything else becomes JPEG, unless `image-type` names one. `image-quality`
  (0–1, default 0.85) is for JPEG and WebP. The file name's extension follows the format.
- `max-size` is checked on the copy, so a large photo passes once it is small enough.
- Other files, SVG and GIF are left as they are. An animated WebP or PNG keeps its first frame only.
- While it works the host has `:state(processing)`, the status says so, `value` is still the earlier one and the form does
  not submit. `input` and `change` fire when the copy is the value.
- A photo the browser cannot read (HEIC outside Safari) is refused with the reason `'image'`.

For a photo that comes from elsewhere (paste, a camera capture), call the same thing:

```ts
import { shrinkImage } from '@iyulab/components/utilities/shrink-image';

const photo = await shrinkImage(file, { maxDimension: 1600 }); // type?, quality?
```

---

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `value` | `File[] \| null` | `null` | — | Selected files (always an array, even for single-file selection). Setting it to `null` (or `[]`) clears the native input as `reset()` does, so the same file can be picked again |
| `accept` | `string` | — | — | Passed through to the native `accept` attribute |
| `multiple` | `boolean` | `false` | ✓ | Allow selecting more than one file |
| `directory` | `boolean` | `false` | ✓ | Pick a folder — all files under it, each with `webkitRelativePath`; implies `multiple`, `accept` is not applied |
| `dropzone` | `boolean` | `false` | ✓ | Take dropped files too (see *Drop zone and size limit*) |
| `maxSize` | `number` | — | — | Attribute `max-size`. Largest file taken, in bytes; larger ones are reported by `reject` |
| `imageMaxDimension` | `number` | — | — | Attribute `image-max-dimension`. Longest side of a photo, in pixels; photos are made smaller and lose the camera's record (see *Photos*) |
| `imageType` | `'image/jpeg' \| 'image/webp' \| 'image/png'` | — | — | Attribute `image-type`. Format of the smaller photo. Empty: its own |
| `imageQuality` | `number` | — | — | Attribute `image-quality`. 0–1 for JPEG and WebP. Empty: 0.85 |
| `disabled` | `boolean` | `false` | ✓ | Disable the control |
| `readonly` | `boolean` | `false` | ✓ | Read-only (trigger and clear button inert) |
| `required` | `boolean` | `false` | ✓ | Required field |
| `invalid` | `boolean` | `false` | ✓ | Validation failed state |
| `name` | `string` | — | — | Form field name |
| `label` | `string` | — | — | Label text |
| `description` | `string` | — | — | Helper text below the control |
| `descriptionDisplay` | `'inline' \| 'hint'` | — | — | Attribute `description-display`. This field only — `hint` puts the description in a tooltip beside the label, `inline` under the control. Empty: the app-wide `UField.descriptionDisplay` |
| `validationMessage` | `string` | — | — | Error text shown while `invalid` — replaces the message the browser computed (`validation-message="…"` in a template). Text only: it does not make the value invalid; `setCustomValidity()` does that |

## Methods

| Method | Returns | Description |
|--------|---------|-------------|
| `validate()` | `boolean` | Run validation; sets `invalid` |
| `reset()` | `void` | Clear the selection and validation state |
| `focus(options?)` | `void` | Focus the trigger button |
| `blur()` | `void` | Blur the trigger button |

## CSS Parts

| Part | Description |
|------|-------------|
| `field` | Inner `u-field` element (label/description/validation layout) |
| `container` | Wrapper around the trigger, status text, and clear button |
| `trigger` | The file-picker trigger button |
| `status` | Status text — "No file chosen", the filename, "N files selected", or (folder mode) "folder (N files)" |
| `clear-button` | Clear-selection button (a `u-icon`) |
| `input` | The hidden native `<input type="file">` |
| `dropzone` | The drop box around the control (`dropzone`) |
| `hint` | The drop box's *or drop files here* line |
| `rejected` | The status line naming files that were not taken (empty and hidden otherwise) |

## CSS Custom Properties

| Property | Description |
|----------|--------------|
| `--u-file-input-display` | Host `display` (default: `inline-block`) |
| `--u-file-input-width` | Host `width` (default: `auto`) |

## Events

| Event | Description |
|-------|-------------|
| `change` | Fires when the selection changes (picking files or clearing) |
| `reject` | Files were chosen or dropped and not taken (`detail: { files: { file, reason }[] }`) |
