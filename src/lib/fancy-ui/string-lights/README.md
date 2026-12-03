# StringLights

A string of glowing bulbs hanging on a wire that sags between its ends. Each bulb has a small socket, a glass globe with a white-hot centre, and soft light that spills onto whatever is behind it. The bulbs pulse in one of five patterns, all run by CSS keyframes: no canvas, no WebGL, no animation loop in JavaScript.

It fills the width of its parent and takes only the height of its sag. It ignores the pointer and is hidden from assistive tech.

## Usage

```svelte
<script lang="ts">
	import { StringLights } from "fancy-ui-svelte";
</script>

<StringLights />
```

```svelte
<!-- Several colours, two drapes, each bulb flickering on its own -->
<StringLights
	colors={["#ff5a4f", "#ffc552", "#4fd18b", "#5aa8ff", "#ff9ad5"]}
	pattern="twinkle"
	swags={2}
	count={22}
/>
```

## Props

| Prop      | Type                                                          | Default       | Description                                                  |
| --------- | ------------------------------------------------------------- | ------------- | ------------------------------------------------------------ |
| `count`   | `number`                                                      | `14`          | Number of bulbs on the whole string                          |
| `swags`   | `number`                                                      | `1`           | Number of drapes across the width. `2` adds a middle anchor  |
| `sag`     | `number`                                                      | `40`          | Depth of each drape below its anchors, in px                 |
| `colors`  | `string[]`                                                    | `["#ffd59a"]` | Bulb colours, given out in turn along the string             |
| `pattern` | `"wave" \| "alternate" \| "breathe" \| "twinkle" \| "steady"` | `"wave"`      | How the bulbs light up over time                             |
| `speed`   | `number`                                                      | `1`           | Speed multiplier for the pattern. `0` holds every bulb lit   |
| `size`    | `number`                                                      | `12`          | Diameter of the glass, in px                                 |
| `glow`    | `number`                                                      | `0.7`         | Strength and reach of the light around each bulb, `0` to `1` |
| `seed`    | `number`                                                      | `1`           | Seed for the twinkle pattern. Same seed, same flicker        |
| `class`   | `string`                                                      | `""`          | Additional CSS classes on the root                           |

`sag` is in pixels, not a share of the width, so the height stays the same at every width. The component reserves `sag` plus room for a socket and a bulb.

## Patterns

- `wave`: one pulse of full light runs from the first bulb to the last.
- `alternate`: odd and even bulbs take turns.
- `breathe`: every bulb dims and brightens together, slowly.
- `twinkle`: each bulb has its own period and flickers twice per cycle. The timing comes from `seed`, so the server and the browser render the same thing.
- `steady`: always on, no animation.

A dimmed bulb is never fully off: its glass, rim and highlight stay, so it still looks like an unlit bulb.

## Light and dark backgrounds

The light around each bulb is two layers. One uses `mix-blend-mode: screen`, which adds light on a dark page and almost nothing on a white one. The other uses `multiply`, which tints a white page and does nothing on black. Together they read as light on any background, without a theme switch. The wire and the sockets take their tone from `currentColor`.

Blending happens against the nearest stacking context. If an ancestor has a `transform`, `filter`, `opacity` below 1 or `isolation: isolate`, give that ancestor the background colour, or the light has nothing to blend with.

To recolour the wire, set `--string-lights-wire` on the component or a parent.

## Reduced motion

With `prefers-reduced-motion: reduce` every bulb stays fully lit and nothing animates. The preference is read live, and a CSS media query covers the server render.

## Implementation notes

- All the geometry lives in `string-lights-core.ts`, shared by the Svelte, React and Vue packages. Each drape is a parabola, drawn as one quadratic Bézier whose control point sits at twice the sag. For a hanging string this cannot be told apart from a true catenary.
- Bulbs are spaced evenly along the wire's length, not along x, so they do not spread out where the wire is steep. Each bulb tilts with about half of the wire's slope at its socket.
- Before the width is measured (on the server and on the first paint), the layout uses a width of 640 px. Horizontal positions are shares of the width, so every bulb is already on the wire; only the tilt and spacing are refined when the real width arrives. The height depends on `sag` and `size` only, so nothing below the component moves.
- A `ResizeObserver` measures the width. Without one, the 640 px layout stays.
- The light spills past the component's box (`overflow: visible`).
