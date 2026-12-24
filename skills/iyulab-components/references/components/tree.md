# u-tree / u-tree-item

```ts
import '@iyulab/components/tree';
import '@iyulab/components/tree-item';
```

**Tags:** `u-tree`, `u-tree-item`

Hierarchical tree with support for selection, checkboxes, cascade check, and drag-and-drop.

```html
<u-tree selectable checkable check-cascade>
  <u-tree-item value="root" expanded>
    Root
    <u-tree-item value="child1">Child 1</u-tree-item>
    <u-tree-item value="child2">
      Child 2
      <u-tree-item value="leaf1">Leaf</u-tree-item>
    </u-tree-item>
  </u-tree-item>
</u-tree>
```

---

## Accessibility

Items are `treeitem`s with `aria-level` (depth), `aria-expanded` (items with children), `aria-selected` (in a
`selectable` tree) and `aria-checked` (`mixed` for a partly checked parent, in a `checkable` tree). An item is
named by its own label — not by the text of the items under it.

**Keyboard** — the tree is **one** Tab stop: the item focused last (at first the selected item, else the first).
Tab enters on it and the next Tab leaves the tree; arrows move inside (`↑`/`↓` items, `→` expand / first child,
`←` collapse / parent, `Home`/`End`). If that item is collapsed away or disabled, the stop moves to its nearest visible
ancestor. Only the stop carries `tabindex`; `item.focus()` and a click make an item the stop.

## u-tree

### Slots

| Name | Description |
|------|-------------|
| *(default)* | `u-tree-item` elements |
| `expand-icon` | Custom expand icon |
| `collapse-icon` | Custom collapse icon |

### Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `selectable` | `boolean` | `false` | ✓ | Enable item selection |
| `selectMultiple` | `boolean` | `false` | ✓ | Allow multiple items selected |
| `selectLeaf` | `boolean` | `false` | ✓ | Only leaf nodes are selectable |
| `checkable` | `boolean` | `false` | ✓ | Show checkboxes |
| `checkCascade` | `boolean` | `false` | ✓ | Parent/child checkbox cascade |
| `draggable` | `boolean` | `false` | ✓ | Native drag attribute — **no built-in drag & drop** |
| `trigger` | `'item'\|'icon'` | `'item'` | — | Click target to expand/collapse |

### Events

| Event | Description |
|-------|-------------|
| `change` | Fires when selection or check state changes |

### Methods

| Method | Description |
|--------|-------------|
| `expandAll()` | Expand all items |
| `collapseAll()` | Collapse all items |
| `expand(value)` | Expand item by value |
| `collapse(value)` | Collapse item by value |
| `toggle(value)` | Toggle item by value |
| `getItem(value)` | Get `UTreeItem` by value |
| `getItems(fn)` | Get items matching a filter function |
| `mapItems(fn)` | Apply a function to all items |

### CSS Custom Properties

| Property | Description |
|----------|-------------|
| `--tree-indent-size` | Indentation per depth level |
| `--tree-indent-guide-offset` | Guide line offset |
| `--tree-indent-guide-width` | Guide line width |
| `--tree-indent-guide-style` | Guide line CSS border-style |
| `--tree-indent-guide-color` | Guide line color |

---

## u-tree-item

### Slots

| Name | Description |
|------|-------------|
| `prefix` | Leading content |
| *(default)* | Item label |
| `suffix` | Trailing content |

A control placed in a slot (a button, a link) keeps its own keys and clicks — it does not select or
activate the tree item, and the tree item's arrow-key navigation applies only while the tree item itself has focus.

### Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `value` | `string` | `''` | — | Unique identifier |
| `disabled` | `boolean` | `false` | ✓ | Disable the item |
| `expanded` | `boolean` | `false` | ✓ | Show children |
| `selectable` | `boolean` | `false` | ✓ | This item can be selected |
| `selected` | `boolean` | `false` | — | Selected. Pressing the item changes it; set it to start with, or to follow what the page shows. A `u-tree` without `select-multiple` does not clear the others when you set it |
| `checkable` | `boolean` | `false` | ✓ | Show checkbox |
| `loading` | `boolean` | `false` | ✓ | Loading state (async children) |
| `draggable` | `boolean` | `false` | ✓ | Native drag attribute — **no built-in drag & drop** |
| `trigger` | `'item'\|'icon'` | `'item'` | — | Expand trigger target |

### Events

| Event | Description |
|-------|-------------|
| `expand` | Item is expanded |
| `collapse` | Item is collapsed |
| `pick` | Item is selected |
| `check` | Item checkbox toggled |

### Methods

| Method | Returns | Description |
|--------|---------|-------------|
| `expand()` | `boolean` | Expand this item |
| `collapse()` | `boolean` | Collapse this item |
| `toggle()` | `boolean` | Toggle expand/collapse |

### CSS Parts

| Part | Description |
|------|-------------|
| `header` | Item header row (icon + label + suffix) |
| `content` | Label content area |
| `subtree` | Children container |
