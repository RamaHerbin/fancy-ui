# Lab

A public page that hosts many unrelated visual styles side by side in one
codebase. Gallery at `/lab`, one experiment per stage at `/lab/<slug>`, both
prerendered. These are explorations, not library components: nothing here is
exported from the npm packages and the gallery says so up front.

The two `_sample-*` folders document the contract. They are listed only under
`vite dev`; a production build drops them from the registry, so they get no
page, no link and no sitemap entry.

## Add an experiment

Create one folder. That is the only step: discovery is by `import.meta.glob`,
there is no list to edit, so parallel authors never touch the same file.

```
src/lib/lab/experiments/<slug>/
  meta.ts             export const meta: ExperimentMeta = { slug: "<slug>", ... }
  Experiment.svelte   default export, props: ExperimentProps
  (anything else)     private helpers, shaders, data; import them relatively
```

- `<slug>`: lowercase, digits, dashes; must equal `meta.slug`. A leading `_`
  marks a sample: listed last and badged.
- `meta.ts` is loaded eagerly by the index, so keep it data only (no imports
  besides the type). `Experiment.svelte` is a lazy chunk.
- Contract violations (slug mismatch, missing file, default outside its range,
  duplicate or reserved control key) drop the experiment from the listing and
  appear in a red box on `/lab` (dev only). `registry.test.ts` fails on them too.

The contract lives in `types.ts`:

- `ExperimentMeta`: `slug`, `name`, `styleFamily` (free label the index groups
  and filters by), `technique` ("CSS", "Canvas 2D", "WebGL2", "SVG filters"…),
  `summary` (one sentence), `controls?`, `background`.
- `controls`: a declarative list of `number` (min/max/step), `boolean`,
  `select` (string options) and `color` (`#rrggbb`) tunables, each with a
  `key`, `label` and `default`. The stage renders a panel for them.
  `bare`, `rm` and `stage` are reserved keys.
- `background`: `"dark"` or `"light"`, the host paints that surface behind a
  transparent experiment and the viewer may flip it; `"own"`, the experiment
  paints its whole stage and there is no toggle.
- `tint?`: `#rrggbb`, the experiment's dominant hue. The gallery lights a soft
  halo of it behind the tile on hover and focus, and the stage chrome carries
  a faint glow of it.
- `credits?`: `{ title, author?, url }[]`, the published piece the experiment
  was inspired by. Rendered as "Inspired by <title> by <author>" on the tile
  and, linked, on the stage. `url` must be `https://` and point at the
  original post or site. Leave it out rather than guess. This field is the
  only place a third-party name may appear.

## What an experiment receives

Exactly `{ controls, reducedMotion, active }` (`ExperimentProps`). Nothing else
crosses the boundary: no context, no stores, no site theme.

- `controls`: every declared key, defaults filled in, values already typed and
  clamped. A new object on every change, so `$derived` from it.
- `reducedMotion`: the viewer's toggle, seeded from
  `prefers-reduced-motion`. When true, show a meaningful still pose: no
  continuous motion: stop the loop and paint one still pose. Interaction
  feedback may remain if it is short and not motion-heavy. Both pages seed it
  from the OS setting and the site's motion switch.
- `active`: false when the box is offscreen, the tab is hidden, or the index
  has parked the tile. When false, stop **all** work: cancel rAF, stop GL draw
  loops, pause CSS animations (`animation-play-state: paused`). The host
  computes it; do not add your own observers for that.

`loop.ts` has `frameLoop(tick)`, a rAF loop that returns its own teardown:

```ts
$effect(() => {
	if (!active || reducedMotion) return;
	return frameLoop((time, dt) => draw(time));
});
```

## Isolation rules

The lab frames wildly different styles, so each one must stay inside its box.

1. **One folder.** Never import from another experiment. Shared code goes into
   the library proper, not here.
2. **Scoped CSS only.** Svelte `<style>` (scoped by default) or one root class
   `.lab-<slug>`. No `:global(...)`, no `<svelte:head>` styles, no edits to
   `document.body` / `html`. The single allowed outside selector is
   `:global([data-lab-stage="light"]) .your-root`, to adapt to the viewer's
   light/dark stage flip.
3. **Own variables.** Declare every CSS variable you read on your own root.
   Read none from the site theme (`--background`, `--foreground`, Tailwind
   theme colours…). Set border colours explicitly: the site's base layer gives
   every element a theme `border-color`.
4. **No leaks.** Every listener, observer, timer, rAF, audio node or GL
   context is created in an `$effect` (or `onMount`) and released in its
   teardown. Window/document listeners are allowed only that way.
5. **No remote assets.** No fonts, images, scripts or textures from the
   network; no web fonts at all. Generate textures in code or ship a small
   original file in the folder. Use system font stacks.
6. **No new dependencies.** Svelte 5 runes, CSS, SVG, Canvas 2D, WebGL2,
   `three` and `gsap` are available.
7. **Any size from 320 px wide.** The host is a positioned box with
   `container-type: size`: fill it (`position: absolute; inset: 0`) and size
   with `cqw` / `cqh` / `cqmin` or percentages, never the viewport. Tiles are
   4:3 and about 300 px wide; the stage is the full window.
8. **Original work.** Rebuild a technique and a feeling, never someone's
   artwork, copy, logos, fonts or icons. No third-party product, brand, site
   or person name anywhere except `credits`: name things by what they are.
9. **Degrade, never throw.** The page is public. If a context (WebGL2, 2D)
   cannot be created, show a sentence or a static pose instead of a blank or
   an error. The host also wraps every experiment in an error boundary that
   falls back to its summary.

## Stage URL

`/lab/<slug>?bare=1&rm=1&stage=light&<controlKey>=<value>`

- `bare=1`: no chrome at all, for captures.
- `rm=1|0`: force reduced motion on or off.
- `stage=dark|light`: the host surface (ignored for `background: "own"`).
- any control key: sets that control (numbers clamped, colours as `rrggbb`
  or `%23rrggbb`). The panel writes its state back into the URL, so the
  address bar always reproduces the view.

Arrow keys step to the previous / next experiment.

## Checking your experiment

```sh
pnpm exec vite dev --port <free port> --strictPort
```

Pick a free port per author (e.g. 5300 + your index) so parallel servers do
not collide; `--strictPort` fails loudly instead of silently moving. Open
`/lab/<slug>`, then `/lab/<slug>?bare=1` at 320×568 and 1440×900, with
`rm=1`, and with the light stage. Stop the server you started by its pid.
Then `pnpm vitest run src/lib/lab src/routes/lab` and `pnpm check`.
