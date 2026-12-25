# u-steps

```ts
import '@iyulab/components/steps';
```

**Tag:** `u-steps`

A display-only progress line — where a record stands in a fixed sequence of steps. Not a wizard:
moving to the next step is the consumer's own action, placed beside it. For several tracks
(fulfilment and billing, say), stack one `u-steps` per track and give each a `label`.

```html
<u-steps id="fulfilment" label="Fulfilment" current="1"></u-steps>
<script type="module">
  document.getElementById('fulfilment').items = [
    { label: 'Received', description: '10.02' },
    { label: 'Proof' },
    { label: 'Print' },
    { label: 'Ship' },
  ];
</script>

<!-- a blocked step -->
<u-steps label="Billing" .items=${[{ label: 'Invoice' }, { label: 'Paid', status: 'hold' }, { label: 'Closed' }]}></u-steps>
```

Status is told by marker shape as well as colour — complete = check, current = heavy ring,
hold = warning tint, upcoming = empty ring, skipped = dashed ring. Assistive tech hears the current step through
`aria-current="step"` and complete/hold/skipped through a hidden status word (`stepComplete`,
`stepOnHold`, `stepSkipped` locale keys). `skipped` is a step this record's route does not have — an order with no
proof still shows «Proof», passed over.

When the steps do not fit the element's width, `line` folds to one step per row (connectors run down from the
markers) and goes back to one row when the width returns — nothing past the edge is cut off. In a fixed narrow place
(a table cell, a card header) `compact` is still the better shape.

### How far, and late — `progress` · `overdue`

`progress` (0–1) on the current or held step fills its bar, segment or ring only that far; without it the marker is
full, as it is for a step whose progress is not known. `overdue` marks a step past its planned end. It is not a
status: a step can be current and late at once, while `hold` says it has stopped. A late step's name takes the danger
colour with a clock in front (a `compact` segment is also outlined), and assistive tech hears «Overdue» and «40% through»
(`stepOverdue`, `stepProgress`). Complete and skipped steps ignore both.

```html
<u-steps appearance="bars" current="2" .items=${[
  { label: 'Order', description: '10/02' },
  { label: 'Design', description: '10/14' },
  { label: 'Purchase', description: 'due 10/21', progress: 0.4, overdue: true },
  { label: 'Build' }, { label: 'Ship' },
]}></u-steps>
```

### Bars — `appearance="bars"`

Each step takes an equal column: a bar on top, the step's name and its description (a date) under it. The travelled
and current bars are filled, upcoming and skipped ones empty, a held step's bar is the warning colour; the current
step's name is bold. For a detail page's header, where seven steps each carry a date.

```html
<u-steps appearance="bars" current="3" .items=${[
  { label: 'Intake', description: '10/21' },
  { label: 'Proof', description: 'none', status: 'skipped' },
  { label: 'Check', description: '10/21' },
  { label: 'Plate', description: '10/21 · batch 50' },
  { label: 'Print' }, { label: 'Foil · pack' }, { label: 'Ship' },
]}></u-steps>
```

### Compact — `appearance="compact"`

One small segment per step and, beside them, the current step's name — for one line of height: a list table's
progress column, a preview panel, a card header. Travelled segments are filled, the current one takes the primary
colour, a held one the warning colour, upcoming ones stay empty and a skipped one is dashed. The other step names
and the track `label` are hidden from view but stay in the list, so assistive technology still reads every step and
the current one. With no current or held step the name shown is the last step passed.

```html
<u-steps appearance="compact" label="Order C-271988" current="1" .items=${steps}></u-steps>
```

### Cells — `appearance="cells"`

Each step takes an equal cell: a small marker and the step's name, and its description lines under it — pass
`description` as an array for a line each (a date, then who holds it), and give a line a `tone` (`'warning'`,
`'danger'`) to make it stand out; the words still have to say why. The current cell has a rule on top, upcoming steps
an empty marker, a skipped step's name is struck through. `tone` on the item colours the current step's marker (with `bars` and `compact`, its bar or segment) when it
needs an eye on it — it is not a status: a stopped step is `hold`, one past its planned end is `overdue`. Long lines
wrap inside the cell; nothing is cut. With `stack-below` (px) the cells become a list — a row per step, name then lines
— when the element is narrower than that.

```html
<u-steps appearance="cells" stack-below="520" current="3" .items=${[
  { label: 'Intake', description: ['9/25', 'Kim · intake'] },
  { label: 'Proof', description: ['none', 'no proof on this order'], status: 'skipped' },
  { label: 'Plate', description: ['9/30 – 10/2', { text: '4 days behind plan', tone: 'danger' }] },
  { label: 'Ship', description: ['day 2 · since 10/21', 'usually 2 days'], tone: 'warning' },
]}></u-steps>
```

### Steps that point — `interactive`

With `interactive` (any appearance) the steps take focus: Tab stops once, on the current step, and the arrow keys, Home
and End move between steps. The step under the pointer or holding focus is announced with `step-highlight`
(`detail.index`, `null` when it is left), so a picture beside the steps — a calendar, a map, a preview — can show that
part. Nothing happens on a press: `u-steps` still does not move a record to its next step.

```js
steps.addEventListener('step-highlight', (e) => { lanes.highlight = e.detail.index === null ? null : [ids[e.detail.index]]; });
```

---

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `items` | `StepItem[]` | `[]` | — | `{ label, description?, status?, progress?, overdue?, tone? }` (property only) — `description` is a string or an array of lines (`string` or `{ text, tone? }`) |
| `current` | `number` | — | — | Index of the current step; steps without `status` before it are `complete`, after it `upcoming` |
| `label` | `string` | — | — | Track name shown at the start; also the list's accessible name. To name the list without drawing it (a row of a table already says whose steps these are), set `aria-label` on the element instead |
| `appearance` | `'line'\|'bars'\|'compact'\|'cells'` | `'line'` | ✓ | `line` markers and connectors · `bars` a bar per step with the text under it · `compact` a segment per step and the current step's name, on one line · `cells` a cell per step with description lines |
| `interactive` | `boolean` | `false` | ✓ | Steps take focus (one tab stop, arrow keys) and the pointed step is announced with `step-highlight` |
| `stackBelow` | `number` | — | — | Attribute `stack-below`. With `cells`: the element width (px) under which the cells become a list |

`StepStatus` = `'complete' | 'current' | 'hold' | 'upcoming' | 'skipped'`. An item's own `status` wins over
the inference from `current`.

## Events

| Event | Cancelable | Description |
|-------|------------|-------------|
| `step-highlight` | — | With `interactive`: the step under the pointer or holding focus changed. `detail: { index: number \| null }` |

## CSS Parts

| Part | Description |
|------|-------------|
| `base` | Outer box |
| `label` | Track name |
| `list` | The `ol` |
| `step` | One step — also `step-complete`, `step-current`, `step-hold`, `step-upcoming`, `step-skipped`, and `step-overdue` on a late one |
| `marker` | Ring / check |
| `title` | Step name |
| `overdue` | The clock before a late step's name |
| `description` | Step's secondary text |
| `connector` | Line between steps |
| `summary` | The current step's name beside the segments with `compact` |

## CSS Custom Properties

| Property | Description |
|----------|-------------|
| `--steps-marker-size` | Marker diameter (default 18px) |
| `--steps-connector-color` | Connector not yet travelled |
| `--steps-connector-done-color` | Travelled connector and complete marker |
| `--steps-label-width` | Width of the track name (default 56px) |
| `--steps-bar-height` | Bar thickness with `bars` (default 6px) |
| `--steps-bar-color` | Filled bar colour with `bars` (default the primary colour) |
| `--steps-overdue-color` | Fill of a current step that is late (default the danger colour) |
| `--steps-segment-width` | Segment width with `compact` (default 0.875rem) |
| `--steps-cell-padding` | Padding inside a cell with `cells` |
| `--steps-stack-title-width` | Width of the name column when `cells` is a list (default 6rem) |
| `--steps-current-color` | Current segment with `compact` (default `--steps-bar-color`) — set it where the primary colour is ink and would match the travelled segments |
| `--steps-current-bar-height` | Current bar or segment thickness with `bars` and `compact` (default `--steps-bar-height`) — thicker than the rest marks the current step by shape; the extra spills evenly above and below |
| `--steps-current-title-weight` | Weight of the current step's name with `bars` (default `--u-text-subtitle-weight`) |
