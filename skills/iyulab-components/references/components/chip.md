# u-chip

```ts
import '@iyulab/components/chip';
```

**Tag:** `u-chip`

Interactive chip tag. Supports selectable toggle, removable button, and tooltip.

```html
<u-chip>React</u-chip>

<u-chip selectable color="blue">TypeScript</u-chip>

<u-chip removable @remove=${() => console.log('removed')}>
  Delete me
</u-chip>

<!-- Tooltip on hover -->
<u-chip>
  Tag
  <span slot="tooltip">More details here</span>
</u-chip>
```

To choose one or several of a set, put chips in a [`u-chip-group`](./chip-group.md).

---

## Slots

| Name | Description |
|------|-------------|
| `prefix` | Content before the label |
| *(default)* | Chip label |
| `suffix` | Content after the label |
| `tooltip` | Tooltip content shown on hover |

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `appearance` | `'solid'\|'soft'\|'outlined'\|'plain'` | `'soft'` | ✓ | How much chrome (same as [`u-tag`](./tag.md)) |
| `color` | `'neutral'\|'primary'\|'secondary'\|'info'\|'success'\|'warning'\|'danger'\|'blue'\|'green'\|'yellow'\|'red'\|'orange'\|'teal'\|'cyan'\|'purple'\|'pink'` | `'neutral'` | ✓ | Color — `neutral` (the default) is grey; `primary` is the brand colour |
| `rounded` | `boolean` | `false` | ✓ | Pill-shaped |
| `removable` | `boolean` | `false` | ✓ | Show remove button |
| `selectable` | `boolean` | `false` | ✓ | Can be toggled selected |
| `selected` | `boolean` | `false` | ✓ | Selected state |
| `indicator` | `'check'\|'highlight'` | `'check'` | ✓ | How a selected chip shows it: a check mark and outline, or a filled face that keeps its width |
| `disabled` | `boolean` | `false` | ✓ | Cannot be selected or removed |
| `value` | `string` | `''` | — | Unique identifier value |

## Events

| Event | Description |
|-------|-------------|
| `pick` | Fires when the chip is selected/deselected |
| `remove` | Fires when the remove button is clicked |

## Keyboard and accessibility

A `selectable` chip is a toggle button: it is a stop in the tab order, carries `role="button"` and
`aria-pressed`, and `Enter` / `Space` toggle it and fire `pick` exactly like a click. A chip that is
not selectable is a status label — no role, not in the tab order. A `tabindex` you set yourself is
kept. The remove button of a `removable` chip is its own tab stop, named after the chip ("Remove, Invoice"). A chip
without text (an icon only) takes its name from an `aria-label` on the element.

A `selectable` chip is at least `--u-target-size` wide and tall when the page sets that token.

## CSS Parts

| Part | Description |
|------|-------------|
| `tag` | Main chip wrapper |
| `check` | Check icon shown when selected |
| `remove` | Remove button |
| `tooltip` | Tooltip element |
