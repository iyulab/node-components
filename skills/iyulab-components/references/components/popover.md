# u-popover

```ts
import '@iyulab/components/popover';
```

**Tag:** `u-popover`

Anchored floating panel attached to a `for` target element. Trigger and dismiss behavior are fully configurable.

```html
<u-button id="btn">Open Popover</u-button>

<u-popover for="#btn" placement="bottom" trigger="click">
  <div style="padding: 1rem;">Popover content</div>
</u-popover>

<!-- Hover tooltip-like -->
<u-popover for="#btn" trigger="hover" placement="top" shift arrow>
  Quick info
</u-popover>
```

---

## Slots

| Name | Description |
|------|-------------|
| *(default)* | Popover content |

## Properties

Inherits all `UFloatingElement` properties (see [floating.md](../extensions/floating.md)), plus:

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `for` | `string` | — | ✓ | CSS selector of the anchor element |
| `open` | `boolean` | `false` | ✓ | Visibility state |
| `disabled` | `boolean` | `false` | ✓ | Disable opening |
| `placement` | `Placement` | — | — | Preferred placement (`top`, `bottom`, `left`, `right`, `*-start`, `*-end`) |
| `offset` | `OffsetOptions` | `0` | — | Distance from anchor |
| `shift` | `boolean` | `false` | — | Correct the cross-axis position *within* the placed side (see note below) |
| `arrow` | `boolean` | `false` | — | Show arrow pointing to anchor |
| `showDelay` | `number` | `0` | — | Open delay in ms |
| `hideDelay` | `number` | `0` | — | Close delay in ms |
| `trigger` | `'click'\|'contextmenu'\|'hover'\|'focus'\|'manual'` | `'click'` | ✓ | Open trigger |
| `dismiss` | `string[]` | `['click','escape','scroll','resize']` | ✓ | Close triggers — see note below |
| `dismissEvent` | `string[]` | `[]` | ✓ | Events from the content that close the popover (attribute `dismiss-event`, e.g. `pick`) |
| `autofocus` | `boolean` | `false` | ✓ | Focus the first focusable element on open — in a list, the selected option |

> **Placement fallback**: whenever `placement` is set, floating-ui's `flip` middleware is
> always applied — if the placed side has no room, the element switches to another side.
> The opposite side on the same axis is tried first; only when that is also out of room does
> it move to the perpendicular axis, so `right-end` falls back through `left-end` to
> `top-end`/`bottom-end`. That last step is what a full-width trigger needs — with room on
> neither the left nor the right, staying on the horizontal axis means going off-screen.
> `shift` is a separate, narrower correction: it nudges the element along the cross axis
> *within* whichever side ended up being used. Neither can be turned off independently.


### `dismiss` semantics

`click` and `escape` express user intent and always close the popover.

**Only an open popover consumes `Escape`.** When it closes on `Escape` it calls `preventDefault()`;
a closed popover leaves the event alone. So `event.defaultPrevented` at the document or window
level reliably means *something above already handled this key* — use it to decide whether your
own panel should close:

```ts
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return; // an open list or popover took it
  closeMyPanel();
});
```

`trigger="contextmenu"` also opens from the keyboard: the menu key or Shift+F10 on the anchor opens it at the focused
element, in every browser (Safari fires no `contextmenu` for those keys, so the popover takes them).

A context menu closes on the menu's `pick` event — a menu item does not let its click reach the document, so say so
with `dismiss-event`:

```html
<div id="list">…</div>
<u-popover for="#list" trigger="contextmenu" dismiss-event="pick">
  <u-menu>
    <u-menu-item value="rename">Rename</u-menu-item>
    <u-menu-item value="delete">Delete</u-menu-item>
  </u-menu>
</u-popover>
```

`scroll` and `resize` are viewport-geometry changes and **only close the popover when it is
anchored to a coordinate** — i.e. the virtual anchor created by `trigger="contextmenu"`, whose
`clientX`/`clientY` stop matching whatever they pointed at once the page reflows. A scroll closes it only when the box
that scrolled holds the right-clicked element; a log scrolling beside the anchor, or the menu's own content, does not.

A popover anchored to a **real element** is not closed by scrolling or resizing: `autoUpdate`
keeps it pinned to its anchor. If the anchor scrolls out of its clipping area entirely, the
popover is *hidden* rather than closed (see `anchor-hidden` in
[extensions/floating.md](../extensions/floating.md)) and returns when the anchor comes back.

> Before 1.8.2 `scroll`/`resize` closed unconditionally, which contradicted `autoUpdate` and
> collapsed open `u-select`/`u-input` listboxes on any page scroll.

## Events

| Event | Cancelable | Description |
|-------|------------|-------------|
| `show` | ✓ | Before popover opens |
| `hide` | ✓ | Before popover closes |
| `after-show` | — | Open, and the opening transition has ended |
| `after-hide` | — | Closed, and the closing transition has ended: nothing of it is left on screen |

## Methods

| Method | Description |
|--------|-------------|
| `focusTo(index)` | Move focus to nth focusable element inside popover |
