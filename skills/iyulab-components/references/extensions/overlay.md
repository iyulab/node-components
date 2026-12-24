# UOverlayElement

```ts
import { UOverlayElement } from '@iyulab/components';
```

Abstract base class for full-screen or contained overlays (dialogs, drawers, side sheets). Manages:

- **Focus-trap** via `focus-trap` library
- **Body scroll lock** while open
- **ESC key** and **backdrop click** close — an `Escape` that something inside the overlay
  already consumed (`defaultPrevented`, e.g. an open select list closing itself) does not close
  the overlay, so one press closes one layer
- **OverlayManager** z-index stacking

## When to extend

Use when building a modal-style component that should block interaction with the rest of the page.

```ts
import { UOverlayElement } from '@iyulab/components';
import { customElement, property } from 'lit/decorators.js';
import { html } from 'lit';

@customElement('my-modal')
export class MyModal extends UOverlayElement {
  @property() title = '';

  render() {
    return html`
      <div class="backdrop" part="backdrop"></div>
      <div class="panel" part="panel">
        <h2>${this.title}</h2>
        <slot></slot>
        <button @click=${() => this.requestClose('button')}>Close</button>
      </div>
    `;
  }
}
```

## Inherited Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `open` | `boolean` | `false` | ✓ | Open/closed state |
| `mode` | `'modal'\|'non-modal'` | `'modal'` | ✓ | `modal` enables focus-trap |
| `contained` | `boolean` | `false` | ✓ | Use `position: absolute` relative to parent |
| `closeOn` | `string[]` | `['escape','backdrop','button']` | ✓ | Allowed close trigger sources |

## Methods

| Method | Returns | Description |
|--------|---------|-------------|
| `show()` | `boolean` | Open overlay; returns `false` if cancelled |
| `hide()` | `boolean` | Close overlay; returns `false` if cancelled |
| `requestClose(source)` | `void` | Request close from a source string; respects `closeOn` policy |

## Events

| Event | Cancelable | Description |
|-------|------------|-------------|
| `show` | ✓ | Before overlay opens |
| `hide` | ✓ | Before overlay closes |
| `after-show` | — | Open, and the opening transition has ended |
| `after-hide` | — | Closed, and the closing transition has ended: nothing of it is left on screen |

`hide` comes first and says a close was asked for; `after-hide` comes when the closing has been drawn. Empty the content, or
remove the element, on `after-hide` — on `hide` it would vanish while the panel is still sliding out. Both `after-` events
fire however `open` was changed (a method, the property, the attribute), once per opening or closing, also when there is no
transition (reduced motion). An overlay opened again before it had closed fires no `after-hide`.

```ts
drawer.addEventListener('after-hide', () => { this.selected = null; });
```

They do not bubble: listen on the overlay itself.

## Custom close policy

Override `requestClose` to add custom logic before closing:

```ts
override requestClose(source: string) {
  if (source === 'backdrop' && this.hasUnsavedChanges) {
    // show a confirmation prompt instead
    return;
  }
  super.requestClose(source);
}
```
