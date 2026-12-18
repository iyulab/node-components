# u-tour

```ts
import '@iyulab/components/tour';
```

**Tag:** `u-tour`

A guided tour for a screen: one target at a time is lit (the page around it is dimmed, the target itself stays clickable) and an
instruction card sits next to it. It is made for a user who **does the task with the real controls** — «press this, then this» — not
for a slide show. You write the steps and the condition that moves from one to the next; the element draws the highlight, places the
card, manages focus and tells assistive technology.

```html
<u-tour id="tour"></u-tour>
```

```ts
import type { UTour } from '@iyulab/components/tour';

const tour = document.querySelector<UTour>('#tour')!;
tour.steps = [
  { title: 'Register a receipt', content: 'We will add one together.' },           // no target: a card in the middle
  { target: '[data-tour="add"]', content: 'Press «Add».', advance: 'click' },       // the user presses the real button
  { target: '[data-tour="amount"]', content: 'Enter the amount.', advance: () => form.amount > 0 }, // an app condition
  { target: '[data-tour="save"]', title: 'Save', content: 'Press «Save».', advance: 'click' },
];
tour.addEventListener('finish', (e) => {
  if (e.detail.reason === 'completed') localStorage.setItem('tour:receipts', 'done'); // remembering is yours
});
tour.start();
```

## Steps

`steps` is a property (no attribute). Each step:

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `target` | `string \| () => Element \| null` | — | The element to light: a CSS selector (searched through open shadow roots too) or a function. Leave it out for a card in the middle of the screen |
| `title` | `string` | — | Card heading — it is the card's accessible name |
| `content` | `string \| TemplateResult` | — | Card text |
| `placement` | `Placement` | `'bottom'` | Side of the target the card sits on; it flips when there is no room |
| `padding` | `number` | `6` | Space between the target and the highlight, in px |
| `timeout` | `number` | `3000` | How long to wait for a target to be shown, in ms (`0` = do not wait) |
| `advance` | see below | `'next'` | What moves the tour on |
| `ready` | `() => boolean` | — | Whether «Next» / «Finish» can be pressed — while it returns `false` that button is disabled. For a step where the user fills several things and then presses «Next» themselves (unlike an `advance` function, which moves on the moment it turns true). Only meaningful for `advance: 'next'`. A throwing function counts as `false` |
| `needs` | `string \| TemplateResult` | — | The reason shown on the card (and read out as a status) while `ready` is `false` — «Enter the purpose and dates first» |
| `skip` | `() => boolean` | — | Looked at **once, when the step is entered**: if `true` the step is skipped at once even though its target is on screen (`step-skip`), in the direction of travel. For a step that is already done. A throwing function counts as `false` |
| `missing` | `string \| TemplateResult` | — | What to show when the target never appears, **instead of skipping**: the card keeps this text in place of `content`, «Next» goes away and «Previous» / «End tour» stay (`step-missing`). If the target comes back the step carries on. Without `missing` the step is skipped |

`advance`:

| Value | Meaning |
|-------|---------|
| `'next'` | The user presses «Next» (or «Finish» on the last step) |
| `'click'` | The user clicks the target. The target's own handler runs first, then the tour moves on. Needs a `target` |
| `() => boolean` | An app condition. It is checked from the moment the step is shown (so a condition that is already true moves on at once), after DOM changes and `click` / `input` / `change` / `submit` / `keyup`, every 250 ms, and when you call `check()`. A step you come **back** to with «Previous» while its condition is already true does not bounce forward: it stays, with a «Next» button, until the condition has been false once and becomes true again |
| `{ appears: selector }` | Moves on when an element matching the selector is shown (`visibility: hidden` is not shown — a closed `u-dialog` does not count). Held like the function form when you come back to it |
| `{ gone: selector }` | Moves on when no shown element matches the selector (also at once if there is none) |

A step whose `advance` is not `'next'` has no «Next» button — the user is meant to do the thing. «Previous» and «End tour» are always there. Where «Next» would stand the card says what moves the tour on — «Press the highlighted area» for `'click'`, «Continue in the highlighted area» for a condition — and the border around the target pulses (it stands still under `prefers-reduced-motion`). The words are the locale keys `tourActClick` and `tourActHere`; they are read out with the step. A step without a `target` has no such line.

**A target that is not there.** When a step starts and its target is not shown (missing or `display: none`), the page is *not* dimmed:
the tour waits up to `timeout` — a dialog may be opening — and lights the target when it appears. If it never does, the tour emits
`step-skip` and goes to the next step (the previous one when going back). A target that goes away in the middle of a step is waited
for the same way. An `advance` condition that becomes true wins over waiting.

**Do not skip, tell the user instead.** A step that lives inside something the user can close (a dialog) should not run on through the
rest of that dialog's steps when it is closed. Give it a `missing` text — «The window closed — go back with Previous» — and the tour
stays on that step with the guidance instead of skipping (`step-missing`; `step` is only emitted once the target is shown). While the
guidance shows, the page is not dimmed or blocked and focus is not trapped — the user has to act on the page to bring the target back (pick
a row, open the window) — and the card sits in the bottom corner instead of the middle so it does not cover what they need to click.

**Practice steps.** For «fill it in, then continue» steps use `ready` + `needs` (the user presses «Next» when the condition holds),
and `skip` for a step the user has already done (a document that already exists). Buttons you put in `content` (a «fill sample
values» helper) are inside the card, so Tab reaches them.

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `steps` | `TourStep[]` | `[]` | — | The steps (property only) |
| `open` | `boolean` | `false` | ✓ | A tour is running. Setting it starts the tour (as `start()`), clearing it cancels it |
| `index` | `number` | `0` | ✓ | Current step, from 0. Setting it while running goes to that step |
| `label` | `string` | — | — | Accessible name of the card for a step without a `title` (default: the locale's «Guided tour») |

## Methods

| Method | Description |
|--------|-------------|
| `start(steps?, index = 0)` | Start (restarts a running tour — the earlier one finishes as `cancelled`) |
| `next()` / `previous()` / `goTo(i)` | Move. `next()` on the last step finishes as `completed` |
| `finish()` | End as `completed` |
| `cancel()` | End as `cancelled` (also what removing the element does) |
| `check()` | Evaluate the `advance` conditions and the target now — call it where app state changes |

## Events

| Event | Cancelable | Detail | Description |
|-------|------------|--------|-------------|
| `step` | — | `{ index, step }` | A step is shown (for a step with a target: once the target is shown). Emitted once per step, not again when a target comes back |
| `step-skip` | — | `{ index, step }` | The step was skipped — its target never appeared, or its `skip` condition was true |
| `step-missing` | — | `{ index, step }` | The target never appeared and the step shows its `missing` guidance (it was not skipped) |
| `finish` | — | `{ reason, index }` | The tour ended. `reason`: `completed` (last step done), `dismissed` (the user pressed «End tour» or Esc), `cancelled` (`cancel()`, `open = false`, removal) |

## Layering, keyboard and assistive technology

- The tour sits above open `u-dialog` / `u-drawer` and below notifications, so a step may open a dialog and light something inside it.
- The card is a non-modal `dialog` named by the step title. Focus moves to the card when a step is shown, and a polite live region
  says «Step N of M» followed by the card text. Tab goes round the card's buttons and the lit target only (an open modal dialog's own
  focus trap is paused meanwhile). Esc ends the tour (`dismissed`) — one Esc closes only the topmost layer. When the tour ends, focus
  returns to where it was when it started.
- The dim layer swallows clicks outside the target; the hole is open, so the target takes real clicks, keys and focus. What the target opens
  is part of the target: a list inside it (a `u-select` list, a date picker) or a popover / menu anchored on it (a «⋯» button that opens a
  `u-popover` with a `u-menu`) is inside the hole too, even where it reaches past the target, and the card
  stands clear of it. Page scroll still works and the highlight and card follow it. The card flips (to the other side, then to the
  side of the target) and shifts to stay on screen; for a target taller than the screen it overlaps the target rather than leaving the
  screen.
- Forced-colors mode: the dim layer stays translucent and the highlight uses the system highlight colour. No motion is used.
- Words (Next, Previous, Finish, End tour, «Step N of M», the default card name) come from the locale table.

## Slots

| Name | Description |
|------|-------------|
| `header` | App content at the very top of the card, above the «N / M» text — e.g. the tour's own title (`<span slot="header">Business trip walkthrough</span>`). Drawn only while the tour runs |

## CSS Parts

| Part | Description |
|------|-------------|
| `layer` | The fixed layer that covers the screen |
| `scrim` | The dimming layer, with the target (and any list it has opened) cut out |
| `highlight` | The border drawn around the target |
| `card` | The instruction card |
| `progress` | The «N / M» text |
| `title` | Card heading |
| `body` | Card text |
| `needs` | The reason «Next» is disabled (a status region — empty when `ready` is true) |
| `footer` | Button row |
| `end` | The «End tour» button |
| `previous` | The «Previous» button |
| `next` | The «Next» / «Finish» button |
| `cue` | The line that stands in place of «Next» on a step the user moves on by acting in the page |

Colours come from the existing tokens (`--u-overlay-bg-color` for the dim, `--u-primary-color` for the highlight,
`--u-panel-bg-color` / `--u-border-color` / `--u-shadow-xl` for the card); there are no tour-specific tokens.

## What the app keeps

The tour does not hold your scripts per screen, does not prepare or clear practice data, and does not remember who has finished
it. Put the target anchors on your own elements (`data-tour="save"` is a convention of yours — `target` is just a selector), start the
tour from your own button, and save «completed» yourself from `finish`.
