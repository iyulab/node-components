# u-menu / u-menu-item / u-menu-button

```ts
import '@iyulab/components/menu';
import '@iyulab/components/menu-item';
import '@iyulab/components/menu-button';
```

**Tags:** `u-menu`, `u-menu-item`, `u-menu-button`

Keyboard-navigable menu. Supports single/multiple selection, highlight or checkmark indicator, and nested sub-menus.

```html
<u-menu selection="single" indicator="check">
  <u-menu-item value="home">Home</u-menu-item>
  <u-menu-item value="about">About</u-menu-item>
  <u-divider></u-divider>
  <u-menu-item value="settings">
    <u-icon slot="prefix" lib="tabler" name="settings"></u-icon>
    Settings
    <!-- Nested items form the sub-menu -->
    <u-menu-item value="profile">Profile</u-menu-item>
    <u-menu-item value="security">Security</u-menu-item>
  </u-menu-item>
</u-menu>
```

---

## u-menu-button

One button that opens a list of actions — a «⋯» on a row, an «Actions» button in a toolbar. Use it instead of wiring
a `u-popover` and a `u-menu` yourself: it also moves focus in and back.

```html
<u-menu-button>
  <u-icon-button slot="trigger" name="dots" lib="tabler" aria-label="Row actions"></u-icon-button>
  <u-menu-item value="edit">Edit</u-menu-item>
  <u-menu-item value="approve" disabled disabled-reason="Already approved">Approve</u-menu-item>
  <u-divider></u-divider>
  <u-menu-item value="delete">Delete</u-menu-item>
</u-menu-button>
```

```js
menuButton.addEventListener('pick', (e) => run(e.detail.value));
```

| Action | Result |
|--------|--------|
| Click, `Enter`, `Space`, `ArrowDown` on the button | Opens with focus on the first item |
| `ArrowUp` on the button | Opens with focus on the last item |
| Arrow keys, `Home`, `End` in the menu | Move between items (wrapping) |
| Picking an item · `Escape` | Closes; focus returns to the button |
| `Tab` · `Shift+Tab` | Closes; focus moves on from the button |
| Click outside | Closes; focus stays where you clicked |

While an item is showing its `disabled-reason`, the first `Escape` dismisses that tooltip and the next closes the menu.

A disabled button opens nothing. The trigger gets `aria-haspopup="menu"` and `aria-expanded`, and the menu is named
after it — so an icon-only trigger needs its own `aria-label`.

### Slots

| Name | Description |
|------|-------------|
| `trigger` | The button that opens the menu (`u-button`, `u-icon-button` or `<button>`) |
| *(default)* | `u-menu-item` or `u-divider` elements |

### Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `open` | `boolean` | `false` | ✓ | Whether the menu is open |
| `placement` | `Placement` | `'bottom-start'` | — | Side of the button; flips when there is no room |
| `indicator` | `'highlight'\|'check'` | `'highlight'` | ✓ | How an item with `selected` looks — `check` for a "View" menu that sorts or groups |
| `inline` | `boolean` | `false` | ✓ | Sub-menus unfold in place instead of floating beside the item — for a narrow screen |

### Events

| Event | Description |
|-------|-------------|
| `pick` | An item was picked (the item's own event, `detail.value`) |

### CSS Custom Properties

| Property | Description |
|----------|-------------|
| `--menu-button-min-width` | Minimum width of the menu (default `160px`) |

---

## u-menu

### Slots

| Name | Description |
|------|-------------|
| *(default)* | `u-menu-item` or `u-divider` elements |

### Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `selection` | `'none'\|'single'\|'multiple'` | `'none'` | ✓ | Selection mode |
| `indicator` | `'highlight'\|'check'` | `'highlight'` | ✓ | Selected item indicator style |
| `align` | `'left'\|'center'\|'right'` | `'left'` | ✓ | Item text alignment |
| `loop` | `boolean` | `false` | ✓ | Keyboard navigation wraps around |
| `inline` | `boolean` | `false` | ✓ | Sub-menus unfold in place instead of floating beside the item |
| `appearance` | `'outlined'\|'plain'` | `'outlined'` | ✓ | `outlined` bordered box · `plain` no border and no padding |

### Events

| Event | Description |
|-------|-------------|
| `change` | Fires when selection changes |

### Getters

| Getter | Type | Description |
|--------|------|-------------|
| `items` | `readonly UMenuItem[]` | All direct menu items |
| `selectedItems` | `UMenuItem[]` | Currently selected items |

### CSS Custom Properties

| Property | Description |
|----------|-------------|
| `--menu-indent-size` | Indentation per nesting level |

---

## u-menu-item

### Slots

| Name | Description |
|------|-------------|
| `prefix` | Leading content |
| *(default)* | Item label |
| `suffix` | Trailing content |
| `children` | Nested `u-menu-item`s — assigned here by themselves when they are direct children |

A control placed in a slot (a button, a link) keeps its own keys and clicks — it does not select or
activate the menu item, and the menu item's arrow-key navigation applies only while the menu item itself has focus.

### Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `value` | `string` | `''` | — | Unique identifier |
| `disabled` | `boolean` | `false` | ✓ | Disable the item |
| `disabledReason` | `string` | — | ✓ | Why the item is disabled (attribute `disabled-reason`). The item stays reachable by keyboard and pointer, shows the reason as a tooltip and as its accessible description, and still cannot be picked |
| `selected` | `boolean` | `false` | ✓ | Selected state |
| `expanded` | `boolean` | `false` | ✓ | Whether the sub-menu is open. A floating sub-menu also sets it when the pointer opens or closes it, and it closes with the popover around the menu |
| `indicator` | `'highlight'\|'check'` | `'highlight'` | ✓ | Selection indicator |
| `align` | `'left'\|'center'\|'right'` | `'left'` | ✓ | Text alignment |

### Accessibility

With `selection` on the menu, its items say whether they are chosen: `menuitemradio` or `menuitemcheckbox` with `aria-checked`
from `selected`. In a menu that mixes choices and actions leave `selection` off, set `selected` yourself and write the role on
the items that are choices: `<u-menu-item role="menuitemradio" selected>`.

An item with a submenu is named by its own label (the default slot) — not by its children's labels — and
carries `aria-haspopup="menu"` and `aria-expanded`; the submenu is a `role="menu"`. An `aria-label` you set on
the item wins.

### Events

| Event | Description |
|-------|-------------|
| `pick` | Fires when item (with no children) is selected |

### CSS Parts

| Part | Description |
|------|-------------|
| `base` | Outer menu box (on `u-menu` itself; the rows below are `u-menu-item` parts) |
| `header` | Item header row |
| `content` | Label content area |
| `submenu` | Inline sub-menu wrapper |
| `popover` | Popover sub-menu wrapper (`u-menu-item`) · the floating box (`u-menu-button`) |
| `menu` | The `u-menu` holding the items (`u-menu-button`) |
