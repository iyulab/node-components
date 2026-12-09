# u-unit-chart

```ts
import '@iyulab/components/dist/components/unit-chart/UUnitChart.js';
```

**Tag:** `u-unit-chart`

Counts drawn as a pile of marks: one mark is one item (or `per` items), and each group has its own colour. Where a bar says "how many", this also says "how many of them are a problem" — nine overdue among a hundred waiting is nine red marks in the pile.

```html
<!-- Orders waiting at a stage: overdue, due soon, the rest -->
<u-unit-chart groups='[{"count":9,"tone":"danger","label":"Overdue"},{"count":6,"tone":"warning","label":"Due in 3 days"},{"count":87,"label":"On time"}]'></u-unit-chart>

<!-- Many: one mark for ten, piled from the floor of a fixed height so neighbours share a scale -->
<u-unit-chart flow="up" per="10" style="height: 82px" groups='[{"count":90,"tone":"danger","label":"Overdue"},{"count":930,"label":"On time"}]'></u-unit-chart>
```

Groups are drawn in the order given, so put the ones that matter first. A group with any count gets at least one mark, whatever `per` is. The element draws no legend and does not say what one mark stands for — write that beside it ("one square is ten orders").

`flow="up"` fills the host's height from the bottom; give the host a height. Marks that do not fit that height are cut off, so choose `per` to fit. In the default flow the element is as tall as its rows. `max-marks` stops the drawing at a number of marks and writes the rest as "+n" (a count of items, not marks).

`hollow` on a group draws its marks as outlines — for a group that must differ by shape as well as colour (held, not started).

---

## Accessibility

Exposed as an **`img`** whose name is the total and every labelled group, in the active locale ("102, Overdue 9, Due in 3 days 6, On time 87"). The marks themselves are hidden from assistive technology. An `aria-label` you set yourself is kept. A group without a `label` counts toward the total only.

Colour is not the only carrier if the groups are also written out near the chart, or drawn `hollow`.

## Properties

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `groups` | `UnitChartGroup[]` | `[]` | The groups, in drawing order: `{ count, tone?, label?, hollow? }`. JSON as an attribute |
| `per` | `number` | `1` | Items one mark stands for |
| `maxMarks` | `number` | — | Most marks to draw; the rest is written as "+n" (attribute `max-marks`) |
| `flow` | `'row'\|'up'` | `'row'` | `row` fills rows from the top; `up` piles from the bottom of the host's height |
| `numberFormat` | `Intl.NumberFormatOptions` | — | How counts are written in the name and in "+n" (property only) |

`tone` is one of `'neutral'` (default), `'info'`, `'success'`, `'warning'`, `'danger'`.

## CSS Parts

| Part | Description |
|------|-------------|
| `marks` | The area the marks sit in |
| `mark` | One mark |
| `more` | The "+n" text |

## CSS Custom Properties

| Property | Description |
|----------|-------------|
| `--unit-chart-mark-size` | Size of one mark (default: `8px`) |
| `--unit-chart-gap` | Space between marks (default: `2px`) |
| `--unit-chart-radius` | Corner of a mark (default: `2px`) |
| `--unit-chart-color` | Colour of a neutral group |
