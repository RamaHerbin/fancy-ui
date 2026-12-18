# FrostGlass

A pane whose edges ice over. A translucent crust of rime forms along the border with branching dendrites rooted in it, and the frost front creeps inward when the pane mounts, leaving the centre clear. Move the pointer over the glass and its warmth melts a path of clear glass with a wet rim; the ice then creeps back in from the edges of the path. A few ridges catch the light now and then.

Not to be confused with [FrostedGlass](../frosted-glass/README.md), which is a blurred, rippled glass surface. FrostGlass is ice forming on a pane.

## Usage

```svelte
<script lang="ts">
	import { FrostGlass } from "fancy-ui-svelte";
</script>

<FrostGlass class="max-w-md rounded-2xl">
	<div class="flex aspect-[4/3] items-center justify-center bg-neutral-900 px-16 text-white">
		<h3 class="text-2xl font-semibold">Northern lodge</h3>
	</div>
</FrostGlass>
```

```svelte
<!-- Less reach, brighter glints, already grown, no melting -->
<FrostGlass coverage={0.3} sparkle={0.9} growth={0} melt={false} tint="#a9d1ff">...</FrostGlass>
```

The root is `relative isolate overflow-hidden`; your content sets its size. Give the root the rounded corners (`rounded-2xl`, …): the frost layers inherit them.

## Props

| Prop       | Type      | Default     | Description                                                                    |
| ---------- | --------- | ----------- | ------------------------------------------------------------------------------ |
| `coverage` | `number`  | `0.45`      | How far the frost reaches toward the centre, 0..1 of the half short side       |
| `growth`   | `number`  | `2.4`       | Seconds the frost takes to grow in from the edges on mount. `0` shows it grown |
| `melt`     | `boolean` | `true`      | The pointer melts a trail through the frost                                    |
| `refreeze` | `number`  | `4`         | Seconds a fully melted spot takes to freeze over again                         |
| `tint`     | `string`  | `"#cfe6ff"` | Cold tint of the ice, `#rgb` or `#rrggbb`                                      |
| `sparkle`  | `number`  | `0.5`       | Strength of the slow glints on the crystal ridges, 0..1                        |
| `blur`     | `number`  | `3`         | Blur behind the frost, in pixels. `0` turns it off                             |
| `seed`     | `number`  | `7`         | Picks the crystal layout. The same seed always grows the same frost            |
| `class`    | `string`  | `""`        | Additional CSS classes on the root                                             |
| `children` | `Snippet` | —           | The pane's content                                                             |

Other attributes (`id`, `aria-*`, `style`, …) go to the root. Every prop except `seed` is live: changing it repaints without rebuilding the engine. `seed` is read once, when the pane mounts, and the growth plays once per mount.

## Stacking

Bottom to top: your content, the blur layer, the frost canvas. The frost sits in front of the content, as ice sits on a window. Both layers have `pointer-events: none` and `aria-hidden`, so links, buttons and text selection work through them and screen readers only see your content. Keep the text you need read in the middle of the pane: at the edges it is meant to be frosted over. With the default `coverage` of `0.45`, padding of about a fifth of the pane's short side keeps text clear.

## Reduced motion

With `prefers-reduced-motion: reduce` the frost is shown fully grown and still: no growth, no glints, and the pointer melts nothing. The preference is read live; switching it on also clears any melted trail.

## Implementation notes

- **Thickness.** Everything comes from one field: the ice's thickness, 1 at the border and 0 at the front. The front is the distance to the nearest edge, warped by two octaves of noise, so it is lobed rather than a rounded rectangle. Growth moves that front inward along an ease-out curve over `growth` seconds.
- **Rime.** Fine grains of noise are kept where they exceed a threshold that falls as the ice thickens. At the border they merge into a continuous translucent crust; toward the front they thin into specks. A soft haze sits under them.
- **Dendrites.** Three families of crystals are rooted on the border every 96, 41 and 17 CSS pixels. Each spine grows along the edge normal, leaning and bending slightly, with side branches at about 60 degrees that alternate sides and are longest where the ice is thick. A family only exists where the ice is thick enough (the large ones lead the front slightly), so nothing floats free of the frozen zone. Thin ice is drawn faint and cool, thick ice bright.
- **Light and dark.** Three inks: a cool blue-grey for the haze and rime, white for the ridges, and a deeper blue-grey on one side of each ridge for relief. On a dark pane the whites carry the ice; on a white pane the blue-greys do.
- **Melting.** Pointer warmth goes into a small grid on the CPU (6 CSS pixel cells, at most 128 along the long side, blended smoothly between cells so a warm spot is round), uploaded each frame as a one-byte texture. This was chosen over a ping-pong framebuffer because it needs no float render targets (not guaranteed in WebGL 1), stays a plain unit-tested function, and the same grid also shapes the blur mask. Warmth subtracts from the thickness, so a warm trail is clear glass. Where the trail meets the ice there is a thin bright meniscus with a slightly darker water line just inside it, both kept a constant width in pixels using the warmth gradient. The grid cools linearly over `refreeze` seconds; the trail's edges are cooler than its middle, so the ice creeps back in from the edges.
- **Blur.** The optional layer uses `backdrop-filter: blur()`. Its mask comes from the same grid: one pixel per cell, written into the `--fancy-frost-mask` custom property a few times a second while the frost changes, so the blur thins where the ice melts. Until the first frame, a CSS radial mask in the shape of the coverage stands in.
- **Loop.** The loop sleeps when nothing changes: frost fully grown, no warmth left and `sparkle` at `0`. Pointer input or a prop change wakes it. While only the glints move it draws at 30 frames per second. It also stops off screen and in a hidden tab.
- Device pixel ratio is capped at 2. A lost WebGL context stops the loop, and the engine rebuilds its program when the context comes back.
- Without WebGL, on the server and before the first frame, a CSS radial gradient in the tint stands in for the frost.
- Touch: a tap melts a spot, and a drag melts until the browser takes the gesture over for scrolling. The pane does not block scrolling.
