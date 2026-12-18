# BgSea

A sea at dusk, seen from a low camera through a long lens. Small waves cross in two trains, so the crests meet in rounded cells instead of stripes. Faces turned toward the low sky catch a crimson glow that warms to orange toward the top right. Faces turned away show a cold slate sheen, and the deepest troughs are black. Long, thin glints flash along the crests, each with a soft coral halo, and come and go in slow gusts. Waves near the camera are large; the far water at the top of the frame is a fine glitter.

Everything is procedural, drawn by WebGL2 in two full-screen passes. There are no images or textures.

## Usage

```svelte
<script lang="ts">
	import { BgSea } from "fancy-ui-svelte";
</script>

<div class="relative h-96 overflow-hidden rounded-xl">
	<BgSea>
		<div class="flex h-full items-end p-8">
			<h2 class="text-3xl font-medium text-white">Low tide, last light</h2>
		</div>
	</BgSea>
</div>
```

```svelte
<!-- Another palette, with one colour overridden -->
<BgSea preset="moon" colors={{ glint: "#ffffff" }} choppiness={0.6} />
```

The root is `absolute inset-0`, so **the parent must be positioned (`relative`) and have a size**. Without a height, the sea has nothing to fill. Content passed as children is rendered above the sea, in a full-size wrapper. The canvas and the fallback are `aria-hidden`; the children are not.

## Props

| Prop         | Type                          | Default  | Description                                                                  |
| ------------ | ----------------------------- | -------- | ---------------------------------------------------------------------------- |
| `preset`     | `"dusk" \| "moon" \| "noon"`  | `"dusk"` | Named palette: crimson and orange, silver blue, or bright cyan               |
| `colors`     | `Partial<BgSeaPalette>`       | —        | Override `trough`, `face`, `accent` or `glint`, `#rgb` or `#rrggbb`          |
| `speed`      | `number`                      | `1`      | Time multiplier. `0` holds the sea still                                     |
| `choppiness` | `number`                      | `1`      | `0` calm and glassy, `1` the default, `2` rough                              |
| `glint`      | `number`                      | `1`      | Glint amount, `0` (none) to `3`                                              |
| `tilt`       | `number`                      | `0`      | Tilt of the horizon in degrees, `-8` to `8`                                  |
| `quality`    | `"high" \| "medium" \| "low"` | `"high"` | Internal resolution of the sea pass: 1, 0.75 or 0.5 of the canvas            |
| `paused`     | `boolean`                     | `false`  | Hold the sea still without tearing it down                                   |
| `seed`       | `number`                      | `1`      | Same seed, same sea                                                          |
| `time`       | `number`                      | —        | Freeze the sea at this many seconds and run no loop, for stills and captures |
| `class`      | `string`                      | —        | Extra classes for the root, merged with `cn()`                               |
| `children`   | `Snippet`                     | —        | Content rendered above the sea                                               |

The palette colours:

- `trough`: the cold sheen on the wave shoulders that face away. The bottoms of the troughs stay black.
- `face`: the lit wave faces. Brighter light rolls toward white channel by channel, the way a camera clips.
- `accent`: the warm side of the glow, strongest toward the top right.
- `glint`: the glint cores. Their halo mixes this colour with `face`.

Every prop is live: changing one updates the running engine, nothing is rebuilt. A new `seed` re-uploads the wave set.

## Behaviour

- **Reduced motion**: with `prefers-reduced-motion: reduce`, one still frame is drawn and no loop runs.
- **Off-screen and hidden tabs**: the loop stops when the canvas leaves the viewport or the page is hidden, and resumes where it left off.
- **Resizing**: a `ResizeObserver` redraws at the new size. The device pixel ratio is capped at 2.
- **Context loss**: the engine rebuilds its GL objects when the browser restores a lost context.
- **No WebGL2**: a static CSS gradient in the same palette stays in place. It is also what the server renders, before the first frame.
- **Determinism**: the picture is a function of `seed` and time only, so `time` gives the same still on every machine.

## Performance

Each frame is one sea pass at the internal resolution and one composite pass at the canvas resolution, with a mip chain for the glint halo. Measured on an Apple M4 Pro (ANGLE Metal), CPU-side, with a synchronous read-back after each frame:

| Canvas      | `quality` | p50    | p95    |
| ----------- | --------- | ------ | ------ |
| 1920 × 1080 | `high`    | 2.3 ms | 2.7 ms |
| 1920 × 1080 | `medium`  | 1.6 ms | 1.8 ms |
| 1920 × 1080 | `low`     | 1.0 ms | 1.2 ms |
| 540 × 960   | `high`    | 0.9 ms | 1.0 ms |

Integrated GPUs on laptops and phones are several times slower. For a full-screen hero on mobile, use `quality="medium"` or `"low"`: the softer upscale suits the glints, which get their halo from a blur anyway. Pass `paused` when the sea sits under a modal or inactive panel.

## Limits

- The camera is fixed: there is no horizon, sky or shoreline in frame, only water.
- The waves are a sum of directional waves with a slow warp. There is no breaking water or foam.
- Glints are statistical: they have the right size, count and lifetime, but not the exact curved shapes of real sun glitter.
- Very wide, short banners see a flatter slice of the water, so the near-to-far change in wave size is weaker there.
- One WebGL2 context per instance. Browsers cap live contexts at about 16; do not tile dozens of seas on one page.
