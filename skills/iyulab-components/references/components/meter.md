# u-meter

```ts
import '@iyulab/components/meter';
```

**Tag:** `u-meter`

A measurement on one horizontal line: the value, the range it lies in (a confidence interval, a tolerance), and named limits. It answers "is it over the line, and by how much" for quotas, service levels, test results and quality gates. For work that moves towards an end, use `u-progress-bar`.

```html
<!-- A value against a limit -->
<u-meter aria-label="Storage" value="72" marks='[{"value":80,"label":"Warning"},{"value":100,"label":"Limit"}]'></u-meter>

<!-- An estimate with its interval, and the threshold it has to clear -->
<u-meter aria-label="Agreement" status="success" min="0" max="1"
  value="0.87" lower="0.82" upper="0.91" marks='[{"value":0.8,"label":"Threshold"}]'></u-meter>
```

```html
<!-- One order, made of what was done before, now, and what was rejected -->
<u-meter aria-label="Order" max="800" marks='[{"value":800,"label":"Ordered"}]'
  segments='[{"value":300,"label":"Before","status":"muted"},{"value":480,"label":"Now"},{"value":12,"label":"Rejected","status":"error"}]'></u-meter>
<p>Before <b>300</b> · Now <b>480</b> · Rejected <b>12</b> · Left <b>8</b></p>
```

With `segments` the value is the sum of its pieces, drawn one after another. Their names are read by assistive technology but not drawn, so put the numbers in words beside the bar — colour alone does not say which piece is which. A piece never shrinks out of sight, and pieces that pass `max` fill the bar and keep their proportions.

With `lower` or `upper` the bar draws the range and a point at the value instead of a filled bar. One end alone runs to the end of the scale.

The element does not judge: set `status` from your own rule. `lower`/`upper` are the ends of the range the value lies in — not the `low`/`high` regions of the HTML `<meter>`.

Labels stand under their mark, stay inside the bar and move to the next line when they would touch. A mark outside `min`–`max` is not drawn; it stays in the text for assistive technology.

---

## Accessibility

Exposed as a **`meter`** with `aria-valuenow`/`min`/`max`. `aria-valuetext` says what is drawn in the active locale — the value, every segment, the range, every mark ("0.87, 0.82–0.91, Threshold 0.8"). To state the verdict, write your own sentence: `aria-valuetext="The lower end 0.82 clears the threshold 0.80"`. Name the meter with `aria-label`.

## Properties

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `value` | `number` | `0` | The measured value |
| `min` | `number` | `0` | Start of the scale |
| `max` | `number` | `100` | End of the scale |
| `lower` | `number` | — | Lower end of the range |
| `upper` | `number` | — | Upper end of the range |
| `segments` | `MeterSegment[]` | — | Pieces that add up to the value: `{ value, label?, status?, hatched? }`, `status` as below or `'muted'`; `hatched` draws the piece in stripes — a share not settled yet. Replaces `value`, `lower` and `upper`. JSON as an attribute |
| `marks` | `MeterMark[]` | — | Lines on the scale: `{ value, label? }`. JSON as an attribute |
| `numberFormat` | `Intl.NumberFormatOptions` | — | How the labels and the text write numbers, e.g. `{ style: 'percent' }` (property only) |
| `status` | `'default'\|'success'\|'warning'\|'error'\|'info'` | `'default'` | Color preset |

## CSS Parts

| Part | Description |
|------|-------------|
| `track` | The scale |
| `fill` | The bar up to the value (no range) |
| `segment` | One piece of `segments` |
| `range` | The range band |
| `point` | The value's point (with a range) |
| `mark` | A limit line |
| `label` | The text under a mark |

## CSS Custom Properties

| Property | Description |
|----------|-------------|
| `--meter-height` | Bar height (default: `0.5em`) |
| `--meter-color` | Value and range ends |
| `--meter-range-color` | Range band |
| `--meter-track-color` | Scale background |
| `--meter-mark-color` | Limit lines |
