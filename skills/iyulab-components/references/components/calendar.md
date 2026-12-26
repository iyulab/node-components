# u-calendar

```ts
import '@iyulab/components/calendar';
```

**Tag:** `u-calendar`

A calendar that stays open in the page or a sheet: one day, several separate days, or a range. It is the grid the date
pickers open in their popover. It is not a form control — for one field with a label, validation and a form value use
`u-date-picker` or `u-date-range-picker`, and send a calendar's days from the app's own save.

```html
<!-- Several separate days, e.g. one entry applied to many work days -->
<u-calendar selection="multiple" min="2026-03-01" max="2026-03-31"></u-calendar>
```

```js
calendar.value = ['2026-03-05', '2026-03-12'];
calendar.marks = { '2026-03-02': { label: 'Already entered' } };
calendar.addEventListener('days-select', (e) => {
  save.textContent = `Add ${e.detail.dates.length} days`;
});
```

- **Several days (`selection="multiple"`).** Each press adds the day or takes it away. `value` is a list of ISO days,
  earliest first; days in other months stay in it.
- **Marks.** `marks` puts a dot under a day and adds `label` to the day's accessible name («5, Already entered»). Sighted
  users see only the dot, so say beside the calendar what it means. A marked day can still be chosen — to refuse it, use
  `isDateDisabled`.
- **Sundays and holidays.** `dateTone` gives a day's number a colour: `(iso) => isHoliday(iso) ? 'danger' : undefined`. The
  app decides which days; colour is not announced, so name a holiday with `marks`. A chosen or disabled day keeps its own face.
- **Range (`selection="range"`).** The first press sets one end, the second the other, in either order. Escape drops a
  half-picked range. With `open-ended`, two buttons under the days take the first day picked as the only end — «from this day»,
  «until this day» — and a `start` or an `end` alone is drawn as a range without the other.
- **Which month is shown.** The month of the first chosen day; without one, today, or the nearer end of `min`/`max`. After
  the person turns the page or picks a day, a new value no longer moves it — call `showDate()`.
- **Turning the page.** An arrow goes off where `min`/`max` leave nothing to choose on that side. When every day that can be
  chosen is already on screen there are no arrows.
- **Keyboard.** Arrow keys move by a day and a week, Home/End to the ends of the week, Enter or Space picks. The grid is one
  Tab stop. The week starts on the locale's first day.
- **Name.** Each grid is named by its month. To name the whole, put `role="group"` and `aria-label` on the element or a
  heading before it.

---

## Properties

| Property | Type | Default | Reflect | Description |
|----------|------|---------|---------|-------------|
| `selection` | `'single' \| 'multiple' \| 'range'` | `'single'` | — | One day, any number of separate days, or a first and a last day |
| `view` | `'day' \| 'month'` | `'day'` | — | `month` shows the twelve months of a year and picks one (`selection="single"` only) |
| `value` | `string \| string[]` | — | — | The chosen day (ISO `YYYY-MM-DD`); a list with `selection="multiple"` (as an attribute, a JSON array); `YYYY-MM` with `view="month"`. Not used by `selection="range"` |
| `start` | `string` | — | — | First day of the range (ISO), `selection="range"` |
| `end` | `string` | — | — | Last day of the range (ISO), `selection="range"` |
| `openEnded` | `boolean` | `false` | — | Attribute `open-ended`. A range may have only a first or only a last day, `selection="range"` |
| `min` | `string` | — | — | Earliest day that can be chosen (ISO, inclusive) |
| `max` | `string` | — | — | Latest day that can be chosen (ISO, inclusive) |
| `isDateDisabled` | `(date: string) => boolean` | — | — | App rule for days that cannot be chosen (ISO in, `true` = disabled). Property only |
| `marks` | `Record<string, { label: string }>` | — | — | Days to mark, by ISO day. Property only |
| `dateTone` | `(date: string) => 'danger' \| 'info' \| undefined` | — | — | Colour of a day's number (ISO in). Property only |
| `visibleMonths` | `number` | `1` | — | Months shown side by side (`visible-months`); they stack where the width runs out |

## Events

| Event | Description |
|-------|-------------|
| `day-select` | A day was picked, `selection="single"`. `detail: { date }` |
| `days-select` | A day was added or taken away, `selection="multiple"`. `detail: { dates, date, selected }` — every chosen day, the day that changed, whether it is now chosen |
| `range-select` | The second end was picked, `selection="range"`. `detail: { start, end }`, never reversed; an open end is `''` (`open-ended`) |
| `month-select` | A month was picked, `view="month"`. `detail: { month }` (`YYYY-MM`) |

The value already holds the pick when an event fires. Setting it from code fires nothing.

## Methods

| Method | Description |
|--------|--------------|
| `showDate(date)` | Show the month of `date` (ISO string or `Date`) and make that day the Tab stop. Does not move focus |
| `focusDay()` | Focus the day that is the Tab stop |

## CSS Parts

| Part | Description |
|------|-------------|
| `calendar-month` | One month: header, weekdays and grid |
| `calendar-header` | The month navigation header |
| `calendar-title` | The month and year |
| `calendar-weekdays` | The weekday header row |
| `calendar-grid` | The date grid |
| `calendar-week` | One week row inside the date grid |
| `day` | A day button |
| `calendar-open-ends` | The row of two buttons under the days (`open-ended`) |
| `month` | A month button (`view="month"`) |

## CSS Custom Properties

| Property | Description |
|----------|-------------|
| `--calendar-month-max-width` | Widest one month is drawn (default: 24rem) — in a wider host the days keep their size |
