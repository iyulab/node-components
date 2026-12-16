# u-copy-button

```ts
import '@iyulab/components/copy-button';
```

**Tag:** `u-copy-button`

Copies text to the clipboard and shows the result for a moment — `copied` or `failed` — by swapping its icon, its
accessible name and, in the labelled shape, its text. A screen reader is told too.

Two shapes:

- **Icon only** (default) — the default slot becomes the tooltip.
- **Icon + label** — set `label` to render visible text beside the icon.

The clipboard logic is identical in both.

```html
<!-- Icon only; slot content is the tooltip -->
<u-copy-button value="npm i @iyulab/components">Copy install command</u-copy-button>

<!-- Icon + label -->
<u-copy-button value="RESULT-1024" label="Copy result"></u-copy-button>

<!-- Stays in the copied state until reset explicitly -->
<u-copy-button value="token" .delay=${0}></u-copy-button>
```

## Changing or cancelling what gets copied

The `copy` event fires **before** the write, so a handler can rewrite the payload or cancel:

```ts
button.addEventListener('copy', (e: ClipboardEvent) => {
  e.clipboardData?.setData('text/plain', transform(button.value));
  e.preventDefault(); // cancel the built-in write
});
```

## Knowing whether it worked

A page without a secure context (plain HTTP outside localhost) has no Clipboard API, and a browser can refuse the write.
The button shows its `failed` state either way and can be pressed again; an app that wants to offer something else listens:

```ts
button.addEventListener('copied', (e) => log(e.detail.text));
button.addEventListener('clipboard-error', (e) => showTextToSelect(e.detail.error));
```

---

## Slots

| Name | Description |
|------|-------------|
| *(default)* | Tooltip content, icon-only shape. Unused when `label` is set |

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `appearance` | `'solid'\|'soft'\|'outlined'\|'plain'\|'link'` | `'plain'` | ✓ | Button appearance (see [`u-button`](./button.md)) |
| `rounded` | `boolean` | `false` | ✓ | Circular shape |
| `disabled` | `boolean` | `false` | ✓ | Disabled state |
| `copied` | `boolean` | `false` | ✓ | Currently showing the copied state |
| `failed` | `boolean` | `false` | ✓ | Currently showing that the copy failed; pressing again retries |
| `tooltipPlacement` | `Placement` | `"top"` | | Tooltip placement (`tooltip-placement`) |
| `tooltipOffset` | `OffsetOptions` | `4` | | Tooltip distance (`tooltip-offset`) |
| `delay` | `number` | `1_000` | | Milliseconds the result is shown (a failure: at least 3 seconds); `0` or less keeps it |
| `value` | `string` | — | | Text to copy |
| `label` | `string` | — | | Inline label; switches to the icon + label shape |

## Events

| Event | Detail | Description |
|-------|--------|-------------|
| `copy` | native `ClipboardEvent` | Fires before the write. `preventDefault()` cancels it; `clipboardData.setData` replaces the payload |
| `copied` | `{ text }` | The text is on the clipboard |
| `clipboard-error` | `{ action: 'copy', error }` | The text could not be written |

## CSS Parts

| Part | Description |
|------|-------------|
| `button` | Inner button element |
| `icon` | Icon element |
| `tooltip` | Tooltip element (icon-only shape) |

## Sizing

This component does not inherit the surrounding typography — it reads as an affordance next to text
of any size. Its size follows the control density instead: `--u-density` × 9/7, 18px at the default
density (14px), so it grows with the `u-button` text beside it on a denser screen. See
[design-tokens.md](../../../../docs/design-tokens.md) for the components that follow a scale rather than the
surrounding text.
