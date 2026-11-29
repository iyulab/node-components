# u-file-item

```ts
import '@iyulab/components/dist/components/file-item/UFileItem.js';
```

**Tag:** `u-file-item`

One attached file: a type badge (the extension, else the MIME subtype), the name (long names wrap), the size and the
actions. Use it for files just chosen in a [`u-file-input`](./file-input.md) and for files already saved on a server.
The list is yours — the remove button only reports; update your data (or the input's `value`) and render again.

```html
<u-file-item name="taxi-receipt.pdf" size="154000" href="/files/42" removable></u-file-item>
```

```ts
import { html } from 'lit';

const files = () => html`
  ${picker.value?.map((file) => html`
    <u-file-item name=${file.name} size=${file.size} type=${file.type} removable
      @remove=${() => { const rest = picker.value!.filter((f) => f !== file); picker.value = rest.length ? rest : null; }}>
    </u-file-item>`)}
`;
```

`formatFileSize(bytes, locale?)` from the package writes sizes the same way elsewhere (decimal units, the locale's
`Intl` unit style).

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `name` | `string` | `''` | — | File name |
| `size` | `number` | — | — | Size in bytes; omitted when not given |
| `type` | `string` | — | — | MIME type — used for the badge when the name has no extension |
| `href` | `string` | — | — | Makes the name a link that opens in a new window |
| `removable` | `boolean` | `false` | ✓ | Show the remove button, named «Remove, {name}» |

## Events

| Event | Description |
|-------|-------------|
| `remove` | The remove button was activated. The item stays until you take it out |

## Slots

| Slot | Description |
|------|-------------|
| `actions` | Extra actions (download, preview) before the remove button |

## CSS Parts

| Part | Description |
|------|-------------|
| `base` | The bordered row |
| `badge` | The type badge |
| `name` | The file name (a link with `href`) |
| `size` | The size text |
| `remove` | The remove button |
