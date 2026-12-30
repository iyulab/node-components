# Events

All custom events are declared in `src/events/` and registered on `GlobalEventHandlersEventMap` for TypeScript autocomplete and type safety.

## How events work

Events are dispatched via `UElement.fire()`:

```ts
// Default: bubbles=true, composed=true, cancelable=true
this.fire('show');

// With detail
this.fire<PickEventDetail>('pick', {
  detail: { value: this.value, selected: true, shiftKey: false, metaKey: false, ctrlKey: false }
});

// Non-cancelable
this.fire('change', { cancelable: false });
```

`fire()` returns `false` if `preventDefault()` was called — use this for cancellable operations:

```ts
if (!this.fire('show')) return; // cancelled by consumer
this.open = true;
```

## Relaying native events

Use `relay()` to surface a shadow DOM native event on the host element:

```ts
// Inside a component
private handleInput(e: Event) {
  this.relay(e); // re-dispatches 'input' from the host element
}
```

The re-dispatched event keeps the original's type and init — `bubbles`, `cancelable`, `InputEvent.data` and
`inputType`, `CustomEvent.detail` — and is `composed`, so a listener on any ancestor of the host receives it once.
A native `change` from an inner `<input>` does not cross the shadow root on its own; the relayed one does.

---

## Event Catalog

| Event | Detail type | Cancelable | Fired by |
|-------|-------------|------------|---------|
| `show` | `unknown` | ✓ | `u-alert`, `u-dialog`, `u-drawer`, `u-popover`, `u-tooltip` |
| `hide` | `unknown` | ✓ | `u-alert`, `u-dialog`, `u-drawer`, `u-popover`, `u-tooltip` |
| `after-show` | `null` | ✗ | `u-dialog`, `u-drawer`, `u-command-palette`, `u-popover`, `u-tooltip` — open, and the transition has ended |
| `after-hide` | `null` | ✗ | the same — closed, and the transition has ended |
| `change` | `unknown` | ✗ | `u-checkbox`, `u-radio`, `u-select`, `u-slider`, `u-switch`, `u-rating`, `u-menu`, `u-tree`, `u-form` |
| `input` | `unknown` | ✗ | `u-input`, `u-textarea`, `u-slider` (each new value during a drag, and each key) |
| `query-change` | `{ query: string }` | ✗ | `u-select` (when `searchable`) — the text that filters the options changed. Not fired during an IME composition: it fires once with the finished text when the composition ends |
| `pick` | `PickEventDetail` | ✗ | `u-chip`, `u-menu-item`, `u-tree-item` |
| `check` | `unknown` | ✗ | `u-tree-item` |
| `remove` | `unknown` | ✓ | `u-chip`, `u-tab` |
| `navigate` | `unknown` | ✓ | `u-breadcrumb-item` |
| `expand` | `unknown` | ✗ | `u-tree-item` |
| `collapse` | `unknown` | ✗ | `u-tree-item` |
| `shift` | `ShiftEventDetail` | ✗ | `u-split-panel` (during drag) |
| `shift-start` | `ShiftEventDetail` | ✗ | `u-split-panel` (drag start) |
| `shift-end` | `ShiftEventDetail` | ✗ | `u-split-panel` (drag end) |

> **`change` semantics** — `change` follows the native form-control convention: it fires only as a result of **user interaction** (option click, keyboard, drag commit, clear). Programmatic `value` assignment and option/slot registration never fire `change`, so controlled wrappers (React state binding etc.) can write values without echo loops or state pollution. `u-slider` fires on drag commit (`pointerup`), not on every move; `input` is the event for every move.

---

## Listening to events

```ts
// Typed via GlobalEventHandlersEventMap
document.querySelector('u-chip')?.addEventListener('pick', (e) => {
  const detail = e.detail; // PickEventDetail
  console.log(detail.value, detail.selected);
});

// Cancelling a show event
document.querySelector('u-dialog')?.addEventListener('show', (e) => {
  if (!userIsLoggedIn) {
    e.preventDefault(); // prevents the dialog from opening
  }
});
```

```html
<!-- Lit template -->
<u-select @change=${this.handleChange}></u-select>
```
