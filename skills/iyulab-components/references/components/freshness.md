# u-freshness

```ts
import '@iyulab/components/freshness';
```

**Tag:** `u-freshness`

A frame for values that have to keep coming — a floor board, a sensor panel. When no new value has arrived for
`stale-after`, a band says when the values stopped and how long ago, and the content fades, so that old numbers are not
read as current ones. The next value clears it.

```html
<u-freshness stale-after="300000">
  <span slot="message">Do not act on these numbers. Tell the office.</span>
  <section>…</section>
</u-freshness>
```

```js
socket.onmessage = (e) => {
  render(e.data);
  frame.datetime = new Date();   // or the server's own time of the value
};
```

The frame watches the clock itself; the app only hands over the time of the last value. Until the first value there is
no `datetime`, and the frame is not stale — show a [`u-skeleton`](./skeleton.md) there. Rotation, clocks and buttons
inside keep working: the content is faded, not switched off.

The host is a column and its content takes the height that is left, so it can stand between a header and a footer. On a
screen read from afar set `--freshness-band-size`; the band's padding and icon grow with it.

---

## Accessibility

The band is announced once, when it appears (`role="alert"`), with your `message`. The passing minutes are not announced.
The faded content falls below text contrast on purpose; keep `--freshness-stale-opacity` at a value people can still make out.

## Slots

| Name | Description |
|------|-------------|
| *(default)* | The content with the values |
| `title` | Your own words for the band's first line, instead of "No new values since 12:08 PM"; how long ago still follows |
| `message` | What to do about it, in the band |

## Properties

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `datetime` | `Date \| string` | — | The time of the last value: a `Date` or an ISO string |
| `staleAfter` | `number` | `300000` | `stale-after` — ms without a new value until it is stale |
| `stale` | `boolean` (read-only) | — | Whether it is stale now. The host has the attribute `stale` too, for your own styles |

## Events

| Event | Detail | Description |
|-------|--------|-------------|
| `stale-change` | `{ stale }` | The values went stale, or came back. Fires for values that are stale from the start |

## CSS Parts

| Part | Description |
|------|-------------|
| `band` | The band |
| `title` | When the values stopped |
| `elapsed` | How long ago |
| `content` | The box around the content |

## CSS Custom Properties

| Property | Default | Description |
|----------|---------|-------------|
| `--freshness-band-size` | body text | Text size of the band |
| `--freshness-stale-opacity` | `0.5` | Opacity of stale content |
