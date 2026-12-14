# SmokedGlass

A slab of smoked, night-tinted glass you put content on. A thin ivory rim catches a light from the upper left, the bevel bends what is behind it, and with `interactive` the glass swells a little under the pointer and lights up from the press point in a house hue that spreads through its thickness and fades.

It is the surface primitive of the smoked-glass family. Not to be confused with [FrostedGlass](../frosted-glass/README.md) (a blurred, rippled CSS surface) or [FrostGlass](../frost-glass/README.md) (ice forming on a pane).

## Usage

```svelte
<script lang="ts">
	import { SmokedGlass } from "fancy-ui-svelte";
</script>

<!-- Read the live page behind the glass -->
<SmokedGlass backdrop="page" class="max-w-sm rounded-3xl p-6" interactive glow="cyan">
	<h3 class="text-lg font-semibold">Night shift</h3>
	<p class="text-sm opacity-80">Ivory text stays readable over any backdrop.</p>
</SmokedGlass>
```

```svelte
<!-- Read a photo that sits behind the glass -->
<script lang="ts">
	import { SmokedGlass } from "fancy-ui-svelte";

	let photo: HTMLImageElement | undefined = $state();
</script>

<div class="relative">
	<img bind:this={photo} src="/lake.webp" alt="" class="h-80 w-full object-cover" />
	<SmokedGlass backdrop={photo} class="absolute inset-x-6 bottom-6 rounded-2xl p-5">…</SmokedGlass>
</div>
```

The root is `relative isolate` with `rounded-[20px]`; set your own radius with a `rounded-*` class (it is read once, on mount). Your content sets the size. Do not put `overflow: hidden` on the root or on a tight parent: the shadow is drawn up to 24 px outside the box.

## Props

| Prop          | Type                  | Default    | Description                                                                                                     |
| ------------- | --------------------- | ---------- | --------------------------------------------------------------------------------------------------------------- |
| `smoke`       | `number`              | `0.62`     | Smoke (by day, frost) over what is behind the glass, 0..1. Never below 0.44; under text the contrast floor wins |
| `frost`       | `number`              | `0.5`      | How much the backdrop is frosted (blurred), 0..1                                                                |
| `glow`        | `string`              | `"violet"` | Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or `#rgb` / `#rrggbb`                 |
| `backdrop`    | `SmokedGlassBackdrop` | `"none"`   | `"none"`, `"page"`, an `<img>`/`<canvas>` on the page, a detached image, canvas, `ImageBitmap`, or a provider   |
| `refresh`     | `SmokedGlassRefresh`  | `"settle"` | With `backdrop="page"`: `"settle"`, `"live"` or `"manual"` (see below)                                          |
| `tone`        | `SmokedGlassTone`     | `"auto"`   | `"night"`, `"day"`, or `"auto"`: picked from what is behind the glass (see [Tone](#tone))                       |
| `interactive` | `boolean`             | `false`    | Swell on hover, light up on press (pointer position, or the centre for Space / Enter on a focused root)         |
| `class`       | `string`              | `""`       | Additional CSS classes on the root; set the corner radius here (`rounded-*`), read once on mount                |
| `ref`         | `HTMLDivElement`      | —          | Bindable root element                                                                                           |
| `children`    | `Snippet`             | —          | The surface's content                                                                                           |

Other attributes go to the root. Every prop is live.

The component exposes one method, `refreshBackdrop()`: it re-reads the layout and repaints the backdrop, capturing the page again first when it changed. Bind the component (`bind:this`) to call it; it is how a `refresh="manual"` glass updates.

The root is not focusable by default: it is a surface, not a control. When the glass acts as a control, give it a `role` and `tabindex="0"`; Space and Enter then light it from the centre while it has focus (Space does not scroll the page). Keys typed in a field inside the glass never light it.

### Backdrop

- `"none"`: flat smoke. Nothing behind the glass is read; cheapest.
- `"page"`: the live page behind the glass. See [Page backdrop](#page-backdrop).
- An `<img>` or `<canvas>` element connected to the page: the engine reads the part of it that is really behind the glass, honouring its `object-fit`. If the image moves relative to the glass later (a scroll container, a layout change the glass did not see), the backdrop stays where it was read until the next resize of the glass.
- A detached image or canvas, an `ImageBitmap` or an `OffscreenCanvas`: stretched to cover the glass.
- A cross-origin image served without CORS cannot be read; the glass falls back to flat smoke and logs nothing.
- A provider object, `{ paint(target, rect, scale, view), subscribe?(invalidate) }`: `paint` draws what lies under `rect` (document CSS px) into `target` and returns `false` to fall back to flat smoke. `view` holds the glass's `host` and `canvas`, so a provider that rasterises the page can leave the glass itself out. `subscribe` receives a callback to call when the painting has changed, and returns an unsubscribe function.

### Page backdrop

With `backdrop="page"` the glass shows the page that is really behind it. There is no screenshot API on the web, so the page is painted again, roughly, into a small canvas: the glass frosts what it shows, and a blurred read is all it needs.

- **What is painted:** background colours, linear, radial and conic gradients, background images, `<img>`, rounded borders, text (as one bar of ink per line in the text colour, not glyphs), `background-clip: text`, `filter: blur()`, gradient masks, a 2D rotation about the centre (on the rotated element's own box), and inline `<svg>` (rasterised once per element, with its computed colours, and again when it changes).
- **What is not painted:** shadows, 3D transforms and other transform origins (an element is painted as its bounding box), pseudo-elements (`::before`, `::after`), iframes, shadow DOM, `<video>`, `<canvas>`, repeating gradients, `backdrop-filter`, image masks, blend modes. When masks nest, only the innermost applies. Mark anything you want left out with `data-glass-ignore`.
- **Only what is behind:** the glass paints what comes before it in paint order; content stacked above it, and every other smoked-glass surface, is left out.
- **Cross-origin images** served without CORS cannot be read. They are recognised from their URL (and never fetched for a CSS background); the glass shows the element's background colour instead and logs nothing.
- **Cost:** one capture is shared by every glass on the page. The page is walked in slices of at most 4 ms; each glass then repaints only what lies under it, at a quarter of its size, at most once a frame; when many glass surfaces repaint at once, those past a 3 ms budget wait for the next frame. Under a very busy area (more than 1,500 paint operations) the glass shows backgrounds only, then the flat page colour.
- **Refresh:** a change on the page (a DOM mutation, a resize, an image or font that loads, a transition or animation) is picked up according to `refresh`. `"settle"` (default) repaints once the page has been quiet for 150 ms; while it keeps changing, after 1 s, then after 2, 4 and at most 8 s. `"live"` follows it at most 8 times a second (and repaints on every frame while a scroll moves what is under it); an animation that loops forever does not keep it rebuilding. `"manual"` only repaints on `refreshBackdrop()`. Nothing is rebuilt while the tab is hidden or the glass is off screen: it catches up once when it comes back. Scrolling never re-walks the page: fixed and sticky elements and nested scroll containers are re-measured when the glass repaints.

## Tone

The glass comes in two tones of one material:

- `"night"`: smoked dark glass, a thin ivory rim, ivory text.
- `"day"`: the same glass in daylight. Pale frost lets the page show through; the rim is a fine dark hairline outside a bright inner edge; the text is dark ink; the press light is laid into the thickness as tinted light; the shadow is lighter and softer.
- `"auto"` (default): night or day, per glass, from what is behind it. With a page or image backdrop, from the luminance of the blurred backdrop under the glass; with `backdrop="none"`, from the nearest ancestor with a background colour, then the computed `color-scheme`. It holds its tone until the backdrop clearly crosses over (no flicker), cross-fades when it changes, and reads again when the theme changes on `<html>` or `<body>` or `prefers-color-scheme` changes.

The resolved tone is on the root as `data-glass-tone="night"` or `"day"`, and sets the root's `color-scheme`. Content you put inside can follow it with `light-dark()`, or key on the attribute. Before the engine resolves a tone (SSR, first frame, no WebGL2) the CSS glass follows the page's `color-scheme`.

## Contrast

The engine measures where the text sits, again whenever the content changes or web fonts load. By night, under the text the smoke is raised until whatever is behind stays dark enough for ivory text to keep at least 4.5:1, even over white, and the press light is held under the same ceiling. By day the frost is raised until whatever is behind stays light enough for dark ink to keep at least 4.5:1, even over a dark backdrop passing behind, and the tinted press light is held above the same floor. Away from the text and on the bevel the smoke or frost relaxes, so the page still reads through the edges.

## Fallback, reduced motion, forced colours

- Before the first frame, during SSR and without WebGL2, the root shows a CSS glass (smoke, hairline rim, `backdrop-filter` blur). The engine sets `data-glass="on"` on the root after its first frame, which turns the CSS glass off.
- With `prefers-reduced-motion: reduce` springs snap: each change (hover, press, prop) draws exactly one frame and the loop sleeps.
- In forced-colours mode the canvas is hidden and the root gets a system border and background.

## Implementation notes

- One WebGL2 context per document draws every smoked-glass surface (`_internals/glass/`). Each surface renders into a slot of a shared off-screen canvas and is copied into its own canvas with `drawImage`. The loop only runs while something moves; at rest no animation frame is requested.
- The backdrop is painted once per change at quarter resolution, blurred by successive halvings (`frost`), and uploaded as a texture. Nothing is read per frame.
- The shape is a rounded box (signed distance field) with a quarter-circle bevel; the bevel's slope is the surface normal used for refraction, the rim, the upper-left light and a faint lower catch-light.
- Springs are closed-form (frequency + damping ratio), so motion does not depend on the frame rate.
