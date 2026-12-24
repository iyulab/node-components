# u-relative-time

```ts
import '@iyulab/components/relative-time';
```

**Tag:** `u-relative-time`

How long ago — or how far ahead — a moment is, in the words of the active locale ("now", "3 minutes ago", "yesterday", "in 2 hours"). It rewrites itself when the wording changes while it is on screen, and pointing at it shows the exact date and time. The text takes the colour and size of what surrounds it.

```html
<u-relative-time datetime="2026-12-04T15:27:00Z"></u-relative-time>

<!-- A date after a week -->
<u-relative-time datetime="2026-11-20T09:00:00Z" max-days="7"></u-relative-time>

<!-- A day, not a moment: "today", "in 3 days" -->
Due <u-relative-time datetime="2026-12-07"></u-relative-time>
```

Less than a minute either way is "now", so a server clock slightly ahead does not read as the future. From a day on the local calendar decides. The same words without an element: [`formatRelativeTime`](../utilities/format.md).

### A length of time — `format="duration"`

Writes how long, to the minute, without before or after — for a deadline whose wording stands beside it, or for how long
a value has been missing. A moment ahead rounds up, so it does not read "0 minutes" before it has come. When it comes, the host gets
the attribute `past` and fires `pass`, for the words beside it.

```html
<p>Until the carrier comes <u-relative-time format="duration" datetime="2026-12-04T17:00:00"></u-relative-time></p>  <!-- 4 hours 52 minutes -->
```

```js
deadline.addEventListener('pass', () => { label.textContent = 'The carrier has been'; });
```

The same words without an element: [`formatDuration`](../utilities/format.md).

---

## Accessibility

Renders a `<time>` with a machine-readable `datetime` and the exact moment as its `title`. It is not a live region: a list of them does not announce every passing minute. Where the exact time matters, write it out as well — a `title` does not open by touch.

## Properties

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `datetime` | `Date \| string` | — | The moment: a `Date` or an ISO string. `YYYY-MM-DD` is a whole day |
| `format` | `'relative' \| 'duration'` | `'relative'` | `relative` — "in 2 hours"; `duration` — "1 hour 52 minutes" |
| `maxDays` | `number` | — | Beyond this many calendar days, write the date instead (attribute `max-days`) |
| `absolute` | `Intl.DateTimeFormatOptions` | — | How that date is written; `{ dateStyle: 'medium' }` when unset (property only) |

## Attributes the element sets

| Attribute | When |
|-----------|------|
| `past` | The moment has passed (a whole day: from the day after) |

## Events

| Event | Description |
|-------|-------------|
| `pass` | The moment has just passed while on screen. Not for one that was already past when given |

## CSS Parts

| Part | Description |
|------|-------------|
| `time` | The inner `<time>` |
