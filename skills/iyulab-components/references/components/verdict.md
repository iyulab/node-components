# u-verdict

```ts
import '@iyulab/components/verdict';
```

**Tag:** `u-verdict`

The outcome of what was just done, said by one whole face — a scan that was taken, a lot that did not pass. It is read
out of the corner of an eye from a few steps away: the colour of the face, the stripe at its edge, the mark and the
heading all give the same answer.

```html
<u-verdict tone="success" heading="Taken" code="G-270155">
  <span slot="eyebrow">14:32:08</span>
  <b>Invitations, 800 sheets</b><br>Moved from printing to foil.
  <u-button slot="actions" size="lg">Undo</u-button>
</u-verdict>
```

```ts
field.addEventListener('scan', (e) => {
  const result = take(e.detail.code);
  verdict.tone = result.tone;
  verdict.heading = result.word;       // two or three words
  verdict.code = e.detail.code;
  cues.play(result.tone);              // the same names — see Cues
});
```

For a message about the page use [`u-alert`](./alert.md).

## Tones

| Tone | Says | Mark |
|------|------|------|
| `neutral` | Nothing yet — no stripe | none |
| `pending` | Being asked — dashed edge | none |
| `success` | Taken | check |
| `info` | Nothing to do: already done | i |
| `warning` | Not taken, and someone has to act | triangle |
| `danger` | Unknown or wrong | ! |

Put your own icon in the `icon` slot to replace the mark; it stands on a filled circle, or an empty one for `neutral` and `pending`.

## When the outcome changes

The edge flashes once (not when motion is reduced) and assistive technology reads the eyebrow, heading, code and body
together. `warning` and `danger` interrupt; the rest wait their turn. The buttons, note and detail are not read.

The same outcome twice in a row changes nothing on the face: call `flash()` to show that it is a new one.

## Size

The text and the mark follow the width of the face, not of the window: heading 30px, 44px from 520px, 64px from 800px.
Set the properties below to fix them. Stretched by its container, the face fills the height.

---

## Slots

| Name | Description |
|------|-------------|
| *(default)* | Explanation under the heading |
| `icon` | The mark |
| `eyebrow` | Small line above the heading: time, station |
| `detail` | Full-width area: the route it took, a comparison |
| `note` | Small text on the bottom line |
| `actions` | Buttons on the bottom line |

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `tone` | `'neutral'\|'info'\|'success'\|'warning'\|'danger'\|'pending'` | `'neutral'` | ✓ | The outcome |
| `heading` | `string` | `''` | — | Two or three words to read from afar |
| `code` | `string` | `''` | — | What it is about: the code that was read, a number |

## Methods

| Method | Description |
|--------|-------------|
| `flash()` | Flashes the edge once |

## CSS Parts

| Part | Description |
|------|-------------|
| `face` | The whole face |
| `mark` | The mark |
| `heading` | The heading |
| `code` | The code |

## CSS Custom Properties

| Property | Description |
|----------|-------------|
| `--verdict-color` | Stripe, mark and heading |
| `--verdict-surface` | Face |
| `--verdict-edge` | Border |
| `--verdict-heading-size` | Heading size (default: by width, 30 · 44 · 64px) |
| `--verdict-code-size` | Code size (default: 24 · 34 · 46px) |
| `--verdict-mark-size` | Mark size (default: 56 · 96 · 144px) |
