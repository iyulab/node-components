# u-scan-field

```ts
import '@iyulab/components/scan-field';
```

**Tag:** `u-scan-field`

An input for a barcode or QR reader. A reader types like a keyboard and ends each code with Enter, so every Enter fires
one `scan` event with what was read and empties the field — it is ready for the next code at once. A person typing a
number and pressing Enter gets the same event.

```html
<u-scan-field placeholder="Scan a work order or lot label" capture-keys></u-scan-field>
```

```ts
field.addEventListener('scan', (e) => {
  const code = e.detail.code.toUpperCase();   // case and format are the app's call
  if (!code) return;                          // Enter on an empty field
  const result = take(code);
  field.message = result.text;
  field.tone = result.ok ? 'success' : 'danger';
});
```

## Taking keystrokes typed anywhere

On a screen that waits for scans, focus drifts: someone presses a button, and the next scan would go nowhere. With
`capture-keys` the field takes the characters typed while focus is elsewhere on the page and puts them in itself, so
the whole code arrives — the first character included — and focus stays in the field for the rest.

It leaves keys alone where they already mean something:

- inside another text control, a select, a list, a menu, a tree, a grid or an editable region;
- while an overlay (`u-dialog`, `u-drawer`, a native modal `<dialog>`) is open that the field is not in;
- with Ctrl, Alt or Meta held, while an input method is composing, and for Space.

Only one field takes keystrokes: of the visible fields with `capture-keys`, the one attached last. Turn it on only while
the screen is waiting for scans.

## What the field shows

The mark beside the field says whether it can take a scan: **Ready to scan** while it has focus, **Paused** when it does
not (click it, or with `capture-keys`, just scan), **Offline** when `offline` is set. `offline` changes only the mark —
keeping scans on the device until the connection returns is the app's job. In a field narrower than 480px only the coloured dot
remains, so the words do not take the room the code needs.

Set `message` to show what the last scan did on a line under the field; screen readers announce it. `tone` colours it.
Leave `message` empty on a screen that shows the result elsewhere.

Escape empties the field.

## Not covered

- Telling a reader from a person typing (by keystroke timing) — the field treats both the same.
- A reader in a Korean IME mode sends Hangul instead of letters. The field does not translate it back; set the reader
  or the input method to English.

---

## Slots

| Name | Description |
|------|-------------|
| `end` | Actions at the end of the field, such as a camera scan button on a phone |

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `label` | `string` | — | | Accessible name of the field. Empty means the localized «Code» |
| `placeholder` | `string` | `''` | | Hint shown while empty |
| `captureKeys` | `boolean` | `false` | ✓ | Take characters typed while focus is elsewhere on the page (`capture-keys`) |
| `offline` | `boolean` | `false` | ✓ | Show that scans are being kept on the device |
| `disabled` | `boolean` | `false` | ✓ | Disabled state |
| `message` | `string` | `''` | | Status line under the field; empty draws none |
| `tone` | `'neutral'\|'success'\|'info'\|'warning'\|'danger'` | `'neutral'` | ✓ | Colour of the status line |
| `value` | `string` (read-only) | — | | What is in the field now |

## Methods

| Method | Description |
|--------|-------------|
| `clear()` | Empties the field |

## Events

| Event | Detail | Description |
|-------|--------|-------------|
| `scan` | `{ code }` | Enter ended a code. `code` is what was typed, trimmed; empty when Enter was pressed on an empty field. The field is already empty |

## CSS Parts

| Part | Description |
|------|-------------|
| `field` | The bordered field |
| `input` | The inner input |
| `ready` | The mark saying whether the field can take a scan |
| `message` | The status line |

## CSS Custom Properties

| Property | Description |
|----------|-------------|
| `--u-scan-field-height` | Height of the field (default 64px) |
