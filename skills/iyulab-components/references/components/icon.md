# u-icon

```ts
import '@iyulab/components/icon';
```

**Tag:** `u-icon`

Renders an SVG icon by name from a registered icon library, or from an SVG file at a URL (`src`).

```html
<!-- Built-in -->
<u-icon lib="internal" name="check-circle-fill"></u-icon>

<!-- CDN libraries need registerCdnIconLibraries() once at startup -->
<!-- Tabler (CDN) -->
<u-icon lib="tabler" name="home"></u-icon>
<u-icon lib="tabler" name="home:filled"></u-icon>

<!-- Heroicons -->
<u-icon lib="heroicons" name="academic-cap:solid"></u-icon>

<!-- Lucide -->
<u-icon lib="lucide" name="activity"></u-icon>

<!-- Bootstrap Icons -->
<u-icon lib="bootstrap" name="alarm"></u-icon>
<u-icon lib="bootstrap" name="alarm:filled"></u-icon>

<!-- An SVG file by URL -->
<u-icon src="/assets/brand/logo.svg"></u-icon>
```

```html
<!-- Fallback: drawn when the name does not resolve -->
<u-icon name="might-not-exist" fallback='<svg viewBox="0 0 16 16">...</svg>'></u-icon>
```

For registering custom libraries, see [icons.md](../utilities/icons.md).

> **SVG markup with no file.** `src` is a URL, like `<img src>`; markup passed to it is requested as
> an address and draws nothing. To draw icons the app builds or bundles as strings, register them as
> a library and use `lib` / `name` — see «Icons without files» in [icons.md](../utilities/icons.md).
> `fallback` is the one property that takes markup, and only for the failure case.

> **When you need `fallback`.** An icon that fails to resolve renders nothing. That is usually
> harmless — but not where the icon is the only hit target. A collapsed sidebar hides labels, so
> a nav item with no visible icon becomes an **empty row the user cannot click**: the screen
> becomes unreachable. `fallback` covers all three failure modes (no `name`, 404, unparseable SVG).
> Keep the fallback **inline**; a fallback that fetches reproduces the very failure it covers.

---

## Properties

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `lib` | `'internal'\|'tabler'\|'heroicons'\|'lucide'\|'bootstrap'\|string` | — | Icon library identifier |
| `name` | `string` | — | Icon name (library-specific; append `:filled` / `:solid` for filled variants) |
| `src` | `string` | — | URL of an SVG file, fetched once and cached (overrides `lib`/`name`). Not SVG markup — see below |
| `fallback` | `string` | — | Raw SVG drawn when `name`/`src` cannot be resolved (missing, 404, or unparseable) |

## CSS Parts

None. Style `u-icon` itself — it inherits `font-size` and `color`, which is what sizes
and colors the glyph.

⚠ A `svg` part was documented here for a long time and **never existed**: the markup comes
from the registry or a URL and is injected as-is, so there is no element the component owns to
put a `part` on. `::part(svg)` matched nothing and raised no error, which is exactly how that
claim survived.
