# u-textarea

```ts
import '@iyulab/components/textarea';
```

**Tag:** `u-textarea`

Multi-line text input with auto-resize and optional character counter. Form-associated.

```html
<u-textarea name="bio" placeholder="Tell us about yourself" auto-resize></u-textarea>

<!-- With counter and max length -->
<u-textarea name="comment" maxlength="500" counter min-rows="3" max-rows="8">
</u-textarea>
```

### Marks in the text

`marks` colours stretches of the text behind the characters while they are being edited — figures checked against a table,
spelling, forbidden words, template variables.

```js
field.marks = [
  { start: 11, end: 16, tone: 'success', label: 'In the totals', key: 'sales' },
  { start: 32, end: 35, tone: 'danger', label: 'Not in the totals', key: 'growth' },
];
field.addEventListener('mark-select', (e) => highlightCell(e.detail.key)); // null once the caret leaves
cell.addEventListener('click', () => field.selectMark('sales'));
```

- `start` and `end` count characters of `value`, as `String#slice` does. Marks do not overlap: the earlier one wins.
- **After an edit** the marks behind it move along and a mark that was edited goes away. That bridges the time until the app
  has checked the new text and sets a new list. Make a new list only then — setting the old one again puts its marks back at
  the old places.
- `warning` has a dashed underline and `danger` a wavy one besides the colour. The `label` of the mark the caret enters is
  announced to screen readers; sighted users do not see it, so show its meaning somewhere, e.g. in a legend.
- `selectMark(key)` selects the words, focuses the field and scrolls to them. With `{ focus: false }` it only outlines the
  mark, for moving through a list beside the text.
- A background on `::part(textarea)` hides the marks; put it on `::part(container)`.

---

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `value` | `string` | — | — | Current text value |
| `appearance` | `'outlined'\|'soft'\|'underlined'\|'plain'` | `'outlined'` | ✓ | How much chrome: `outlined` · `soft` tinted face · `underlined` bottom line only · `plain` no chrome |
| `size` | `'sm'\|'md'\|'lg'` | `'md'` | ✓ | Field size, like a button's: `--u-density` (14px) for md, 6/7 of it for sm (12px) and 8/7 for lg (16px) — change the density and all three follow. A field and a button of the same size share a height |
| `resize` | `'none'\|'vertical'\|'horizontal'\|'both'\|'auto'` | `'auto'` | ✓ | Resize behavior. `auto` fits the height to the text, also when the width changes |
| `minRows` | `number` | — | — | Minimum visible rows |
| `maxRows` | `number` | — | — | Maximum rows (auto-resize cap) |
| `counter` | `boolean` | `false` | ✓ | Show character counter |
| `minlength` | `number` | — | — | Minimum character count |
| `maxlength` | `number` | — | — | Maximum character count |
| `marks` | `TextMark[]` | — | — | Marked stretches of the text: `{ start, end, tone?, label?, key? }`, `tone` one of `'info'` (default) · `'success'` · `'warning'` · `'danger'`. Property only; see «Marks in the text» |
| `placeholder` | `string` | — | — | Placeholder text |
| `autofocus` | `boolean` | `false` | — | Auto-focus on render |
| `autocomplete` | `AutoFill` | — | — | Browser autocomplete |
| `spellcheck` | `boolean` | `false` | — | Spellcheck |
| `dirname` | `string` | — | — | Native `dirname` — submits the text direction with the form |
| `inputmode` | `'none'\|'text'\|'decimal'\|'numeric'\|'tel'\|'search'\|'email'\|'url'` | — | — | Virtual keyboard hint |
| `enterkeyhint` | `'enter'\|'done'\|'go'\|'next'\|'previous'\|'search'\|'send'` | — | — | Enter-key label hint |
| `autocorrect` | `boolean` | `false` | — | Native autocorrect (Safari/iOS) |
| `autocapitalize` | `'off'\|'none'\|'on'\|'sentences'\|'words'\|'characters'` | `'off'` | — | Auto-capitalization behavior |
| `disabled` | `boolean` | `false` | ✓ | Disable |
| `readonly` | `boolean` | `false` | ✓ | Read-only |
| `required` | `boolean` | `false` | ✓ | Required |
| `invalid` | `boolean` | `false` | ✓ | Validation failed |
| `name` | `string` | — | — | Form field name |
| `label` | `string` | — | — | Field label |
| `description` | `string` | — | — | Helper text |
| `descriptionDisplay` | `'inline' \| 'hint'` | — | — | Attribute `description-display`. This field only — `hint` puts the description in a tooltip beside the label, `inline` under the control. Empty: the app-wide `UField.descriptionDisplay` |
| `validationMessage` | `string` | — | — | Error text shown while `invalid` — replaces the message the browser computed (`validation-message="…"` in a template). Text only: it does not make the value invalid; `setCustomValidity()` does that |

## Events

| Event | Description |
|-------|-------------|
| `input` | Fires on every keystroke |
| `change` | Fires when value is committed |
| `mark-select` | The caret entered a mark (click or keys) or left one. `detail: { mark, key }`, both `null` after leaving. Not fired by `selectMark()` |

## Methods

| Method | Description |
|--------|-------------|
| `validate()` | Validate; sets `invalid` |
| `reset()` | Reset value |
| `selectMark(key, { focus }?)` | Select the marked words and bring them into view; `false` when there is no such mark |
| `focus(options?)` | Focus the textarea |
| `blur()` | Blur the textarea |

## CSS Parts

| Part | Description |
|------|-------------|
| `field` | Outer wrapper |
| `container` | Textarea area wrapper |
| `textarea` | Native `<textarea>` element |
| `counter` | Character counter display |
| `mark` | One mark behind the text |
