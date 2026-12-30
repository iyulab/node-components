# u-unit-chart

```ts
import '@iyulab/components/unit-chart';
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

`hollow` on a group draws its marks as outlines — for a group that must differ by shape as well as colour (held, not started). `hollow: 'dashed'`
draws a dashed outline, for a second such group beside it (left out, not settled yet).

### Picking a mark

When each mark is one item with a name, give the group its `names` and set `selectable`: a click or the arrow keys pick a mark, and
`unit-select` says which. Use it as a way into the table or list that shows the same items.

```html
<u-unit-chart selectable groups='[{"count":2,"label":"Ready","names":["BX-0412","BX-0413"]},{"count":1,"tone":"warning","label":"To look at","names":["BX-0414"]}]'></u-unit-chart>
```

Marks are drawn group after group. To keep the items in their own order, give a group for each run; the same `label` is read once, with
its counts added up. Small marks are hard to hit: with `selectable`, make size and gap together at least 24px
(`--unit-chart-mark-size` · `--unit-chart-gap`). A mark that stands for several items (`per` above 1) cannot be picked.

---

## Accessibility

Exposed as an **`img`** whose name is the total and every labelled group, in the active locale ("102, Overdue 9, Due in 3 days 6, On time 87"). The marks themselves are hidden from assistive technology. An `aria-label` you set yourself is kept. A group without a `label` counts toward the total only.

With `selectable` it is a **`listbox`** of the same name instead, and each mark is an `option` named by its item and group
("BX-0414, To look at"). It is one Tab stop: `←` `→` go to the next mark, `↑` `↓` a row, `Home` `End` to the ends, and picking follows
focus. `Enter` or `Space` on the picked mark lets it go, as a second click does.

Colour is not the only carrier if the groups are also written out near the chart, or drawn `hollow`.

## Properties

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `groups` | `UnitChartGroup[]` | `[]` | The groups, in drawing order: `{ count, tone?, label?, hollow?, names? }`. JSON as an attribute |
| `per` | `number` | `1` | Items one mark stands for |
| `maxMarks` | `number` | — | Most marks to draw; the rest is written as "+n" (attribute `max-marks`) |
| `flow` | `'row'\|'up'` | `'row'` | `row` fills rows from the top; `up` piles from the bottom of the host's height |
| `selectable` | `boolean` | `false` | A mark can be picked. Only while one mark is one item |
| `selected` | `number` | `-1` | Index of the picked mark, counted through the groups; `-1` for none |
| `numberFormat` | `Intl.NumberFormatOptions` | — | How counts are written in the name and in "+n" (property only) |

`tone` is one of `'neutral'` (default), `'info'`, `'success'`, `'warning'`, `'danger'`.

## Events

| Event | Detail | Description |
|-------|--------|-------------|
| `unit-select` | `{ index, name }` | A person picked another mark, or let the picked one go (`index` is `-1`) |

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
