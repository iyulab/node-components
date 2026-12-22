# u-split-panel

```ts
import '@iyulab/components/split-panel';
```

**Tag:** `u-split-panel`

Resizable two-panel layout. Drag the splitter to adjust panel sizes.

```html
<u-split-panel style="height: 400px;">
  <div>Left panel content</div>
  <div>Right panel content</div>
</u-split-panel>

<!-- Vertical split -->
<u-split-panel orientation="vertical" default-ratio="30,70" style="height: 400px;">
  <div>Top panel</div>
  <div>Bottom panel</div>
</u-split-panel>

<!-- Custom splitter handle -->
<u-split-panel>
  <div>Panel A</div>
  <div>Panel B</div>
  <div slot="splitter" style="background:blue; width:4px;"></div>
</u-split-panel>
```

---

## Sizing

**Give the host a height.** This is a shell: `:host` is `height: 100%` with `overflow: hidden`,
so the panels divide whatever height the host has — and an unconstrained host has none to divide.

```html
<u-split-panel style="height: 400px">…</u-split-panel>
```

⚠ Leave the height off — or nest the component in a container that has no height of its own — and
it collapses to a thin strip (measured: 18px, with 900px-tall panel content), the content is
clipped by `overflow: hidden`, and there is no scrollbar to reach it. No error, nothing in the
console. Every example below assumes a height on the host for this reason.

A height-bearing ancestor works the same way (measured):

```css
.page             { height: 100%; display: flex; flex-direction: column; }
.page u-split-panel { flex: 1 1 auto; min-height: 0; }
```

## Slots

| Name | Description |
|------|-------------|
| *(default)* | Exactly two panel elements |
| `splitter` | Custom splitter/handle UI |

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `orientation` | `'horizontal'\|'vertical'` | `'horizontal'` | ✓ | Split direction |
| `defaultRatio` | `number[]` | `[]` | ✓ | Initial size ratios. Attribute form is comma-separated, without brackets: `default-ratio="30,70"`. Ratios are shares of the space between the handles |
| `ratio` | `number[]` | `[]` | ✓ | Current size ratios |
| `disabled` | `boolean` | `false` | ✓ | Prevent resizing |
| `lazy` | `boolean` | `false` | ✓ | Show preview while dragging, commit on release |
| `fixed` | `'start'\|'end'` | — | ✓ | The first or last panel keeps a size in px and the other panels share what is left — a list beside a reading pane. When the host gets too narrow, the fixed panel gives way first, down to its own minimum |
| `fixedSize` | `number` | — | | The fixed panel's starting size in px (`fixed-size="400"`). Left out, it starts at its ratio's size. Dragging or the keys change the size; this stays the starting one |
| `autosave` | `string` | — | | Remember the sizes on this device under this name (`localStorage`) and restore them before the first paint. Saved at each `shift-end`; double-clicking a handle (back to the start) forgets them |

## Panel limits

A panel's own `min-inline-size` / `max-inline-size` (`min-block-size` / `max-block-size` when vertical) are its limits.
Dragging, the keys and a change in the host's size all keep every panel inside them, and a panel that reaches one stops the
handle — the neighbour does not take the rest. Any unit and media queries work as in any CSS.

```html
<u-split-panel fixed="end" fixed-size="400" autosave="inbox" style="height: 100%">
  <section style="min-inline-size: 420px">…list…</section>
  <article style="min-inline-size: 320px; max-inline-size: 760px">…reading pane…</article>
</u-split-panel>
```

On a narrow screen that shows one panel at a time, hide the handle from your own CSS:
`u-split-panel::part(splitter) { display: none; }`.

## Events

| Event | Description |
|-------|-------------|
| `shift-start` | Drag starts |
| `shift` | Dragging in progress |
| `shift-end` | Drag ends |

Each carries `detail.index` (the handle), `detail.ratio` (the shares, in %) and `detail.sizes` (each panel's size in px — the
fixed panel's size is read here).

## Keyboard & Accessibility

Each handle is a focusable `role="separator"` following the WAI-ARIA APG *Window Splitter*
pattern. Its value is the share of the panel **before** it, as laid out (`aria-valuenow`), and its range is where that
panel can go between the two panels' limits (`aria-valuemin` / `aria-valuemax` — `0` to `100` with two unlimited panels),
and it is named by the
`resizePanels` locale message.

| Key | Effect |
|-----|--------|
| `←` / `→` (horizontal) · `↑` / `↓` (vertical) | Shrink / grow the panel before the handle by 5% (16px when the fixed panel is one of the two) |
| `Home` / `End` | Give the panel before the handle its smallest / largest size, within both panels' limits |
| `Enter` | Collapse the panel before the handle; press again to restore its previous size |

In a right-to-left layout the first pane is on the right: `←` still moves the handle left (so it grows that pane) and a pointer drag follows the pointer. A keyboard change fires `shift-start`,
`shift` and `shift-end` in turn, so listening to `shift-end` alone covers both pointer and keyboard.

## CSS Custom Properties

| Property | Description |
|----------|-------------|
| `--splitter-size` | Thickness of the visible line (default `4px`) |
| `--splitter-hit-size` | Thickness of the area that takes the pointer (default `24px`, WCAG 2.5.8). It occupies layout space between the panels, so it never covers a panel's scrollbar. The handle is the larger of the two; set it to `var(--splitter-size)` for a flush handle |
| `--splitter-color` | Splitter default color |
| `--splitter-color-hover` | Splitter color on hover |
| `--splitter-color-active` | Splitter color while dragging |
