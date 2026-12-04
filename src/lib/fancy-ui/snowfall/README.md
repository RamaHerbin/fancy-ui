# Snowfall

Falling snow with depth, drawn by WebGL. Far flakes are small, sharp, slow and dim. Near flakes are large and fall fast; being out of focus, they spread into soft discs with a slightly brighter rim, the way a camera lens draws them. Every flake sways on its own, rides a shared wind with slow gusts, and the sharp ones glint now and then.

The component fills its parent and lets pointers through. The canvas is transparent, so the snow sits on whatever is behind it.

## Usage

```svelte
<script lang="ts">
	import { Snowfall } from "fancy-ui-svelte";
</script>

<div class="relative h-80 overflow-hidden rounded-xl bg-slate-950">
	<Snowfall />
</div>
```

```svelte
<!-- On a light page: a dark flake colour makes `blend="auto"` paint the flakes over the page -->
<div class="relative h-80 bg-white">
	<Snowfall color="#5b6a80" />
</div>
```

The parent needs `position: relative` (the root is `absolute inset-0`), and usually `overflow-hidden`. Put your content after `<Snowfall />` with `relative` so it stacks above the snow.

## Props

| Prop      | Type                           | Default     | Description                                                                                     |
| --------- | ------------------------------ | ----------- | ----------------------------------------------------------------------------------------------- |
| `density` | `number`                       | `45`        | Flakes per 100 000 CSS px² of the area. The total is capped at 1600                             |
| `speed`   | `number`                       | `1`         | Time multiplier for every motion. `0` holds the flakes in place                                 |
| `wind`    | `number`                       | `0.15`      | Horizontal drift, `-1` (to the left) to `1` (to the right)                                      |
| `depth`   | `number`                       | `0.8`       | `0` puts every flake at the same distance; `1` spreads them from far and sharp to near and soft |
| `size`    | `number`                       | `1`         | Multiplier on every flake's size                                                                |
| `color`   | `string`                       | `"#f4f7ff"` | Flake colour, `#rgb` or `#rrggbb`                                                               |
| `glow`    | `number`                       | `0.5`       | Soft halo around the sharp flakes, `0` to `1`                                                   |
| `blend`   | `"auto" \| "glow" \| "normal"` | `"auto"`    | `glow` lightens the page, `normal` paints over it, `auto` picks from the brightness of `color`  |
| `seed`    | `number`                       | `1`         | Same seed, same flakes                                                                          |
| `paused`  | `boolean`                      | `false`     | Hold the snow still without tearing it down                                                     |
| `class`   | `string`                       | `""`        | Additional CSS classes on the root                                                              |

Every prop is live. A new `seed` refills the flake buffer once; everything else is a uniform.

## Light backgrounds

Pale flakes are drawn with a screen blend, which only lightens: perfect on a dark page, invisible on white. With `blend="auto"` (the default) a dark `color` (luminance under 0.5) switches to ordinary paint-over blending, so slate or ink flakes read on a light page. Force either mode with `blend="glow"` or `blend="normal"`.

## Reduced motion

With `prefers-reduced-motion: reduce` the snow is drawn once, still, and no loop runs. The preference is read live.

## Implementation notes

- One draw call of points. Each flake's place, depth, sway and twinkle rate are written to one vertex buffer when the engine starts or the seed changes, never per frame. All motion is a function of time in the vertex shader, so a frame costs the CPU a few uniforms and one `drawArrays`.
- Density never rebuilds the buffer. Each flake carries a shuffled rank, and the shader hides flakes whose rank is above the wanted count, so any count is an even sample across depth.
- The buffer is sorted far to near, so `normal` blending paints near flakes over far ones.
- Snow time and wind travel are added up frame by frame, so changing `speed` or `wind` bends the motion instead of making it jump. Gusts are a displacement (a sum of slow sine waves), felt a moment later lower down the screen.
- The field wraps with a margin wider than the largest flake, so a flake leaves the canvas fully before it comes back.
- Point size respects the device pixel ratio (capped at 2) and the GPU's `ALIASED_POINT_SIZE_RANGE`. The flake shape is drawn in sprite units, so a capped sprite only shrinks; it never clips.
- The loop stops when paused, under reduced motion, off screen and in a hidden tab. A resize or a prop change repaints once.
- A lost WebGL context stops the loop; when the context comes back, the engine rebuilds its program and buffer and carries on.
- Without WebGL, on the server and before the first frame, a few static CSS dots in the flake colour stand in.
- Snow time is a 32-bit float in the shader: after many hours of continuous running, motion may get slightly less smooth.
