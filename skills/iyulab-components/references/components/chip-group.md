# u-chip-group

```ts
import '@iyulab/components/chip-group';
```

**Tag:** `u-chip-group`

A form control that chooses one or several from a short set of chips — a reject reason, a reason for holding, the
conditions that narrow a list. Every choice is in view and takes one press, and chips that do not fit wrap to the next line.

```html
<u-chip-group label="Reject reason" name="reason" multiple>
  <u-chip>Smear</u-chip>
  <u-chip>Dent</u-chip>
  <u-chip value="misregister">Out of register</u-chip>
</u-chip-group>
```

```ts
group.addEventListener('change', () => save(group.value));   // ['Smear', 'misregister']
```

A chip's value is its `value`, or its text. The group makes its chips selectable; do not set `selectable` or `selected`
on them.

Pressing the chosen chip again lets it go, also when only one can be chosen; with `required` the last choice of a
single group stays. Where exactly one is always chosen, use [`u-radio`](./radio.md). For a long list, use
[`u-select`](./select.md).

For gloves and thumbs, set `--u-target-size: 48px` on the group — every chip becomes at least that wide and tall.

---

## Slots

| Name | Description |
|------|-------------|
| *(default)* | `u-chip` elements |

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `value` | `string \| string[]` | — | — | The choice; a list with `multiple`, in the order the chips stand. JSON array as an attribute |
| `multiple` | `boolean` | `false` | ✓ | Several can be chosen |
| `indicator` | `'check'\|'highlight'` | `'highlight'` | ✓ | How a chosen chip shows it. `highlight` keeps the width, so neighbours do not move |

It also has the properties of every form control: `label`, `description`, `name`, `required`, `disabled`, `readonly`,
`invalid`, `validationMessage`.

In a `<form>`, `multiple` sends one entry per choice under the same name, as checkboxes do.

## Events

| Event | Description |
|-------|-------------|
| `change` | The user chose or let go of a chip. Setting `value` does not fire it |

## Keyboard and accessibility

The chips are toggle buttons (`aria-pressed`) in a `group` named by `label`. The group is one stop for Tab; arrow keys,
Home and End move between chips without choosing, and Space or Enter chooses.

## CSS Parts

| Part | Description |
|------|-------------|
| `field` | The `u-field` around the chips |
| `container` | The box that lays the chips out |
