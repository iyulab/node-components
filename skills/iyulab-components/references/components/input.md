# u-input

```ts
import '@iyulab/components/input';
```

**Tag:** `u-input`

Text input field with prefix/suffix slots and label. Add `u-option` children for combobox (autocomplete) mode. Form-associated.

```html
<u-input name="search" type="search" placeholder="Search..." clearable></u-input>

<!-- With icon prefix -->
<u-input name="email" type="email" label="Email" required>
  <u-icon slot="prefix" lib="tabler" name="mail"></u-icon>
</u-input>

<!-- Combobox mode -->
<u-input name="country" placeholder="Select country">
  <u-option value="us">United States</u-option>
  <u-option value="kr">South Korea</u-option>
</u-input>

<!-- Number with a stepper — click +/- to adjust by `step` -->
<u-input type="number" value="5000" step="1000" min="0"></u-input>
```

`type="number"` reads what the user types **in the page's locale**: `1,5` on a German page and
`1.5` anywhere are both 1.5; `1.234,5` and `1,234.5` are both 1234.5 (rules: `parseNumber`).
Exponents read as in a native number input (`1e7`, `1,5e-6` on a German page). The
inner input is `type="text" inputmode="decimal"` — a native number input drops or rejects a
decimal comma depending on the browser (`1,5` became `15`, a valid number ten times too large).
`value` is always the canonical dot-decimal string — `""` when the text is not a number, which
then reports `badInput` — and `valueAsNumber` is the number. On blur the text is shown with the
locale's decimal separator; no grouping is inserted.

`min`/`max`/`step` are checked on the parsed number with native semantics: no `step` means 1, so a
field that takes decimals sets `step="any"` or a fractional step. The `−`/`+` icons in the suffix
area and ArrowUp/ArrowDown step the value (Shift+ArrowUp/ArrowDown by ten steps), snapping to the step from `min` (or 0) and stopping at
`min`/`max`. A field-specific step (e.g. `step="1000"` for a KRW amount) is the consumer's call —
the library does not infer one from field meaning.

### Counting by hand

```html
<u-input type="number" stepper="sides" label="Good" min="0" inputmode="numeric" style="--u-target-size: 56px"></u-input>
```

`stepper="sides"` puts a button on each side of a centred number, each as tall as the field — a quantity entered by
thumb or with a glove on. `--u-target-size` sets the height; make the number larger with
`::part(input) { font-size: 26px }`. Entering the field selects the whole number, so typing replaces it. A button
pressed from the keyboard keeps the focus, so Enter repeats the step instead of submitting the form.

In both layouts a finger on a button leaves the on-screen keyboard as it is.

---

## Slots

| Name | Description |
|------|-------------|
| `prefix` | Leading content (icon, text) |
| *(default)* | `u-option` elements for combobox mode |
| `suffix` | Trailing content |

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `appearance` | `'outlined'\|'soft'\|'underlined'\|'plain'` | `'outlined'` | ✓ | How much chrome: `outlined` · `soft` tinted face · `underlined` bottom line only · `plain` no chrome |
| `size` | `'sm'\|'md'\|'lg'` | `'md'` | ✓ | Field size, like a button's: `--u-density` (14px) for md, 6/7 of it for sm (12px) and 8/7 for lg (16px) — change the density and all three follow. A field and a button of the same size share a height |
| `type` | `'text'\|'password'\|'email'\|'tel'\|'url'\|'search'\|'number'\|'date'\|'time'`… | `'text'` | — | Input type |
| `chars` | `number` | — | ✓ | Characters the field holds. An unsized field draws at N characters + its suffix icons + padding; a sized one (`width`, `block`) uses it as the text floor, so a narrower box overflows. Not `size` — that is the sm/md/lg scale. N characters are measured as drawn — tabular figures and letter spacing count, which CSS `ch` leaves out |
| `placeholder` | `string` | — | — | Placeholder text |
| `clearable` | `boolean` | `false` | ✓ | Show clear button |
| `minlength` | `number` | — | — | Minimum character count |
| `maxlength` | `number` | — | — | Maximum character count |
| `min` | `string` | — | — | Minimum value (number/date) |
| `max` | `string` | — | — | Maximum value |
| `commitDelay` | `number` | — | — | Attribute `commit-delay`. `type="search"`: also commit (`search`) after typing pauses this many ms. Waits out an IME composition and skips a query already committed. Unset: only `Enter`, clear and `Escape` commit |
| `step` | `number` | — | — | Step increment used by both keyboard arrows and the stepper buttons below. Unset behaves like the native default of `1` |
| `stepper` | `'end'\|'sides'` | `'end'` | ✓ | `type="number"`: small icons at the end, or a large button on each side of the number |
| `pattern` | `string` | — | — | Regex validation pattern |
| `autofocus` | `boolean` | `false` | — | Auto-focus on render |
| `autocomplete` | `AutoFill` | — | — | Browser autocomplete |
| `spellcheck` | `boolean` | `false` | — | Spellcheck |
| `dirname` | `string` | — | — | Native `dirname` — submits the text direction with the form |
| `inputmode` | `'none'\|'text'\|'decimal'\|'numeric'\|'tel'\|'search'\|'email'\|'url'` | — | — | Virtual keyboard hint |
| `enterkeyhint` | `'enter'\|'done'\|'go'\|'next'\|'previous'\|'search'\|'send'` | — | — | Enter-key label hint |
| `autocorrect` | `boolean` | `false` | — | Native autocorrect (Safari/iOS) |
| `autocapitalize` | `'off'\|'none'\|'on'\|'sentences'\|'words'\|'characters'` | `'off'` | — | Auto-capitalization behavior |
| `disabled` | `boolean` | `false` | ✓ | Disabled |
| `readonly` | `boolean` | `false` | ✓ | Read-only |
| `required` | `boolean` | `false` | ✓ | Required |
| `invalid` | `boolean` | `false` | ✓ | Validation failed |
| `name` | `string` | — | — | Form field name |
| `value` | `string` | — | — | Current value |
| `label` | `string` | — | — | Field label |
| `description` | `string` | — | — | Helper text |
| `descriptionDisplay` | `'inline' \| 'hint'` | — | — | Attribute `description-display`. This field only — `hint` puts the description in a tooltip beside the label, `inline` under the control. Empty: the app-wide `UField.descriptionDisplay` |
| `validationMessage` | `string` | — | — | Error text shown while `invalid` — replaces the message the browser computed (`validation-message="…"` in a template). Text only: it does not make the value invalid; `setCustomValidity()` does that |

## Events

| Event | Description |
|-------|-------------|
| `input` | Fires on every keystroke, and when a combobox option is picked |
| `change` | Fires when the value is committed — on `Enter` or on blur, and only if it changed (like a native `<input>`). On `Enter` inside a form it fires before the form submits. Picking a combobox option that changes the value fires `input` then `change` |
| `search` | `type="search"` only — a search was committed: `Enter`, a pause of `commit-delay` ms, the clear button, or `Escape` (which clears a non-empty value; on an empty field `Escape` is left to the page, e.g. to close a dialog). `detail.query` is the value with surrounding spaces trimmed. This is the shape list sources take (`bindSource`, `u-list-page` in `@iyulab/enterprise`) |

## Combobox keyboard

With `u-option` children the field is a combobox (WAI-ARIA pattern) — the inner field carries `role="combobox"`,
`aria-expanded` (whether the list is open) and `aria-controls` (the list). The focus stays in the field:
the arrow keys move a highlighted option (`active`, announced through the field's
`aria-activedescendant`), and clicking an option does not take the focus either.

| Key | List closed | List open |
|-----|-------------|-----------|
| `ArrowDown` / `ArrowUp` | Opens the list on the first / last option | Next / previous option (wraps) |
| `Enter` | Submits the form (below) | Picks the highlighted option — no submit; with none highlighted, keeps the typed text, closes the list and submits |
| `Escape` | Left to the page | Closes the list |
| `Tab` | Next field | Next field; the list closes |

Options are not Tab stops. Typing drops the highlight. A list closed by a pick, `Enter` or
`Escape` stays closed until the user types again, presses an arrow key, or comes back to the field
from elsewhere — so a list that filters its options as the user types reopens on the next
keystroke. A pick that changes the value fires `input` then `change`; leaving the field afterwards
does not fire `change` again.

## Form submission

Pressing Enter in the field submits its `<form>`, as in a native text field (HTML implicit
submission): the form's first submit button is activated — `<button type="submit">` or
`<u-button type="submit">`; a disabled one does nothing — and with no submit button the form is
submitted only when it has no other single-line field. Enter that confirms an IME composition,
Enter with a modifier key, and Enter on a highlighted suggestion (`u-option`) do not submit.
Call `preventDefault()` on the `keydown` to cancel it. Do not also submit on Enter yourself.

```html
<form @submit=${onSubmit}>
  <u-input name="user" autocomplete="username" required></u-input>
  <u-input name="password" type="password" autocomplete="current-password" required></u-input>
  <u-button type="submit">Sign in</u-button>
</form>
```

The browser's password manager sees these fields like native ones: inside a `<form>`, with a
`name` and `autocomplete="username"` / `"current-password"` (`"new-password"` on a sign-up or
change-password form), it offers to save the credentials on submit and fills both fields on the
next visit (verified in Chrome).

## Methods

| Method | Description |
|--------|-------------|
| `validate()` | Validate; sets `invalid` |
| `reset()` | Clear value and validation state |
| `valueAsNumber` *(getter)* | `type="number"`: the value as a number, `NaN` when empty or not a number |
| `focus(options?)` | Focus the input |
| `blur()` | Blur the input |

## CSS Parts

| Part | Description |
|------|-------------|
| `field` | Outer field wrapper |
| `container` | Input area wrapper |
| `input` | Native `<input>` element |
| `decrement`, `increment` | The side buttons (`stepper="sides"`) |
| `popover` | Combobox dropdown |

## CSS Custom Properties

| Property | Description |
|----------|-------------|
| `--u-input-display` | Host `display` (default `inline-block`); set `block` to fill a form or grid cell |
| `--u-input-width` | Host `width` (default `auto`); set `100%` where `block` alone does not stretch, such as in a flex container |
| `--input-min-text` | Minimum width of the text area (default `4ch`). The stepper, clear and password-toggle icons never squeeze the text below it — a field given less width overflows its host visibly instead of drawing an input you cannot see into |
| `--input-stepper-width` | Width of a side button (default: the larger of `2.5em` and `--u-target-size`) |
| `--input-popover-width` | Combobox popover width (fixed to anchor width by default) |
| `--input-popover-min-height` | Combobox popover min-height |
| `--input-popover-max-height` | Combobox popover max-height |
