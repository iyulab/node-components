# u-menu / u-menu-item

```ts
import '@iyulab/components/dist/components/menu/UMenu.js';
import '@iyulab/components/dist/components/menu-item/UMenuItem.js';
```

**Tags:** `u-menu`, `u-menu-item`

Keyboard-navigable menu. Supports single/multiple selection, highlight or checkmark indicator, and nested sub-menus.

```html
<u-menu selection="single" indicator="check">
  <u-menu-item value="home">Home</u-menu-item>
  <u-menu-item value="about">About</u-menu-item>
  <u-divider></u-divider>
  <u-menu-item value="settings">
    <u-icon slot="prefix" lib="tabler" name="settings"></u-icon>
    Settings
    <!-- Nested sub-menu -->
    <u-menu slot="children">
      <u-menu-item value="profile">Profile</u-menu-item>
      <u-menu-item value="security">Security</u-menu-item>
    </u-menu>
  </u-menu-item>
</u-menu>
```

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
| `inline` | `boolean` | `false` | ✓ | Horizontal layout |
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
| `children` | Nested `u-menu` for sub-menu |

A control placed in a slot (a button, a link) keeps its own keys and clicks — it does not select or
activate the menu item, and the menu item's arrow-key navigation applies only while the menu item itself has focus.

### Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `value` | `string` | `''` | — | Unique identifier |
| `disabled` | `boolean` | `false` | ✓ | Disable the item |
| `disabledReason` | `string` | — | ✓ | Why the item is disabled (attribute `disabled-reason`). The item stays reachable by keyboard and pointer, shows the reason as a tooltip and as its accessible description, and still cannot be picked |
| `selected` | `boolean` | `false` | ✓ | Selected state |
| `expanded` | `boolean` | `false` | ✓ | Sub-menu expanded |
| `indicator` | `'highlight'\|'check'` | `'highlight'` | ✓ | Selection indicator |
| `align` | `'left'\|'center'\|'right'` | `'left'` | ✓ | Text alignment |

### Accessibility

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
| `popover` | Popover sub-menu wrapper |
