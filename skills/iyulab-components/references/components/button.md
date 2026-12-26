# u-button

```ts
import '@iyulab/components/button';
```

**Tag:** `u-button`

Versatile button with multiple appearances. Renders as an `<a>` element when `href` is provided.

```html
<u-button>Default</u-button>
<u-button appearance="outlined">Outlined</u-button>
<u-button appearance="plain" loading>Loading</u-button>
<u-button href="https://example.com" target="_blank">Link</u-button>

<!-- Semantic color (independent of appearance) -->
<u-button appearance="solid" color="red">Delete</u-button>
<u-button appearance="soft" color="green">Approve</u-button>
<u-button color="neutral">Cancel</u-button>

<!-- Size -->
<u-button size="sm">Small</u-button>
<u-button size="lg">Large</u-button>

<!-- With prefix/suffix icons -->
<u-button appearance="solid">
  <u-icon slot="prefix" lib="tabler" name="download"></u-icon>
  Download
</u-button>
```

---

## Slots

| Name | Description |
|------|-------------|
| *(default)* | Button label |
| `prefix` | Content before the label |
| `suffix` | Content after the label |
| `spinner` | Custom spinner shown when `loading` |

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `appearance` | `'solid'\|'soft'\|'outlined'\|'plain'\|'link'` | `'solid'` | ✓ | How much chrome: `solid` filled with the colour · `soft` tint, no outline · `outlined` · `plain` no chrome · `link` |
| `color` | `'neutral'\|'primary'\|'secondary'\|'info'\|'success'\|'warning'\|'danger'\|'blue'\|'green'\|'red'\|'orange'\|'teal'\|'cyan'\|'purple'\|'pink'` | — | ✓ | Color, independent of `appearance`. Unset paints like `primary` (the brand colour) without adding the attribute; `neutral` is an achromatic (grey) button (see notes below). |
| `size` | `'sm'\|'md'\|'lg'` | `'md'` | ✓ | Button size (font-size `--u-density` × 6/7 · × 1 · × 8/7 — 12/14/16px at the default density; padding, spinner, and icon slots scale proportionally). |
| `rounded` | `boolean` | `false` | ✓ | Pill-shaped border radius |
| `disabled` | `boolean` | `false` | ✓ | Disable the button |
| `affixPlacement` | `'edge'\|'label'` | — | ✓ | Attribute `affix-placement`. Where `prefix`/`suffix` stand when the button is stretched: at its two edges (the default — a chevron at the end) or `label`, next to the label in the middle (a full-width «+ New order» on a phone). No difference at the button's natural width |
| `disabledReason` | `string` | — | ✓ | Attribute `disabled-reason`. Why the button is disabled — shown on hover and focus and read as its description. See *Saying why a button is disabled* |
| `loading` | `boolean` | `false` | ✓ | Show loading spinner; disables interaction |
| `type` | `'button'\|'submit'\|'reset'` | `'button'` | — | Button `type` attribute |
| `name` | `string` | — | ✓ | Form field name — submitted with the form |
| `value` | `string` | — | ✓ | Form field value — submitted with the form |
| `href` | `string` | — | — | Link URL (renders as `<a>`) |
| `target` | `string` | — | — | Link `target` |
| `rel` | `string` | — | — | Link `rel` |
| `download` | `string` | — | — | Download filename |

### `color` notes

- `solid`/`soft`/`outlined`: background/border switch to the chosen color's scale. `neutral` is an achromatic (grey) button — the brand colour is `primary`, which is also how a button with no `color` is painted.
- `plain`/`link`: these have no fill, so with no `color` or `neutral` they keep body text (`plain`) or link text (`link`); any other `color` switches the text color (e.g. `appearance="link" color="danger"` for a destructive link). A `plain` button with an explicit `color="primary"` draws brand-coloured text; a `link` stays link-coloured.
- `color` has no default value, so a bare button carries no `color` attribute — `u-button[color="primary"]` matches only buttons that set it.

## Accessibility

Set ARIA on the `u-button` host as you would on a native button — the component moves it to the
inner `<button>`/`<a>` that actually takes focus: `aria-label`, and the button states
`aria-pressed` (toggle), `aria-expanded` + `aria-controls` (disclosure), `aria-haspopup`
(menu button) and `aria-current` (the current page, step or item). `aria-pressed` is dropped on a link (`href`), where it is not allowed.
A toggle that is on (`aria-pressed="true"`) is drawn with a border in its text colour and a light face. `solid` does not change: use
`plain`, `soft` or `outlined` for a toggle, or switch the `appearance` yourself.
`aria-controls` is an id reference, which cannot cross the shadow boundary, so it is carried as an
element reference (`ariaControlsElements`) resolved when the button renders.
An empty state attribute counts as `"true"` — React 19 writes a boolean `true` on a custom element
as an empty attribute (`<UButton aria-expanded={open}>`), and an empty value is not valid ARIA.

```html
<u-button aria-expanded="false" aria-controls="details">Details</u-button>
<u-button aria-pressed="true">Bold</u-button>
```

### Saying why a button is disabled

```html
<u-button disabled disabled-reason="Only the owner can adjust stock">Adjust stock</u-button>
```

With a `disabled-reason`, a disabled button (also by an ancestor `<fieldset disabled>`, not while `loading`) stays
reachable: Tab focuses it, the reason shows as a tooltip on hover and focus (Escape dismisses it) and is its accessible
description. It is `aria-disabled` rather than natively `disabled`; clicking, Enter, Space, `click()` and form submission
do nothing, as on any disabled button. A listener registered for `click` in the capture phase still sees the event. Without
a reason the button is natively disabled and skipped by Tab.

## CSS Parts

| Part | Description |
|------|-------------|
| `button` | Inner `<button>` element |
| `link` | Inner `<a>` element (when `href` is set) |
| `content` | Content wrapper (prefix + label + suffix) |
| `mask` | Loading overlay mask |

## CSS Custom Properties

| Property | Description |
|----------|-------------|
| `--u-primary-color` | Base color for `color="primary"` and for a button with no `color` — set it and hover/active/soft tones auto-derive via `color-mix()` |
| `--btn-color` | The button's **fill** color. Every derived token below is `color-mix()`'d from this one — usually the only one you need to override |
| `--btn-txt-color` | Text color on the fill, read by `appearance="solid"` (default `#fff`, or `--u-{role}-txt-color` when a semantic `color` is set) |
| `--btn-color-strong` | Text color on the surrounding page background, read by `appearance="link"` and `"plain"` — opposite contrast need from the fill, so it's a separate token (default: same as `--btn-color`, or `--u-{role}-color-strong` for a semantic `color`) |
| `--btn-color-hover` / `--btn-color-active` | `solid` background hover/active (default: `--btn-color` at 85%/70% mixed with black — or with white when `--btn-color` is dark, OKLab lightness below 0.4, so a near-black brand still shows its states) |
| `--btn-color-surface` / `-hover` / `-active` | `soft` background states — role colors (`primary`·`secondary`·`info`·`success`·`warning`·`danger`) use `--u-{role}-bg-color` and deepen it with 18%/30% of `--btn-color`; other colors mix `--btn-color` at 12%/22%/32%. A colored `plain` button hovers onto the same surface |
| `--btn-color-border` / `-hover` / `-active` | Border states (default: `--btn-color` at 45%/60%/75%) |
| `--btn-color-outline-hover` / `-active` | `outlined`/`plain` background hover/active (default: 6%/12%) |
| `--btn-color-strong-hover` / `-active` | `link` text hover/active — the role value itself doesn't move; hover adds an underline instead (default: `--btn-color-strong` at 85%/70% mixed with black, or white when it is dark) |
| `--btn-border-color` | Border color read by appearance/hover/active rules (default: `transparent`) |
| `--btn-padding-block` | Vertical inner padding (default `0.5em`) |
| `--btn-padding-inline` | Horizontal inner padding (default `1em`, `0` for `appearance="link"`) — overriding it does not change the min-height, which is derived from `--btn-padding-block` instead |
