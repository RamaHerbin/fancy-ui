# Ornament

A glass bauble hanging from a thin thread, drawn by a single WebGL fragment shader. The sphere reflects a small studio (two soft boxes, a window, rim lights behind, a warm floor), so it reads as a lit object rather than a flat picture. It sways gently, a passing pointer brushes it along, and you can drag it sideways and let it go: it swings back, rocks a few times and settles.

The canvas is transparent. The ornament sits on whatever is behind it and works on dark and light backgrounds.

## Usage

```svelte
<script lang="ts">
	import { Ornament } from "fancy-ui-svelte";
</script>

<Ornament />
```

```svelte
<!-- A red glass bauble with a gold stripe, hanging still until touched -->
<Ornament color="#9b1c2c" band="stripe" swing={0} />
```

## The box

The root has a fixed size in CSS pixels, worked out from `size` and `threadLength`:

- **width** = `2 × size` (room to swing, and for the halo)
- **height** ≈ `threadLength + 1.5 × size` (thread, loop, cap, sphere, and a little room below)

The thread starts at the top edge, in the middle. To hang a row from one line, put several in a flex row with `items-start`; small negative side margins let their boxes overlap.

## Props

| Prop           | Type                              | Default                | Description                                                                            |
| -------------- | --------------------------------- | ---------------------- | -------------------------------------------------------------------------------------- |
| `color`        | `string`                          | `"#b9c0cc"`            | Colour of the glass, `#rgb` or `#rrggbb`                                               |
| `finish`       | `"gloss" \| "matte" \| "glitter"` | `"gloss"`              | Clear glass, soft velvet, or fine glitter that sparkles as it turns                    |
| `band`         | `"none" \| "stripe" \| "dots"`    | `"none"`               | Metal band around the middle: a plain stripe or a ring of studs                        |
| `size`         | `number`                          | `120`                  | Diameter of the sphere in CSS pixels                                                   |
| `threadLength` | `number`                          | `96`                   | Length of the thread above the cap, in CSS pixels                                      |
| `swing`        | `number`                          | `0.2`                  | Idle sway, `0` to `1`. `0` hangs perfectly still until touched                         |
| `interactive`  | `boolean`                         | `true`                 | Hover, drag and keys move it. Off: purely decorative and hidden from assistive tech    |
| `glow`         | `number`                          | `0.5`                  | Strength of the soft halo behind the sphere, `0` to `1`                                |
| `seed`         | `number`                          | `1`                    | Changes the glitter pattern, the resting turn and the sway timing. Read once, on mount |
| `label`        | `string`                          | `"Swing the ornament"` | Accessible name while interactive                                                      |
| `class`        | `string`                          | `""`                   | Additional CSS classes on the root                                                     |

Every prop except `seed` is live: changing it repaints without rebuilding the engine.

The cap and the band are gold, except on a warm yellow or gold glass, where they turn silver so they still stand out.

## Interaction and accessibility

- **Hover**: a pointer moving across the sphere gives it a small push in the direction it travels.
- **Drag**: press on the sphere and pull sideways. Let go and it swings back.
- **Keyboard**: when `interactive` is on, the root is focusable (`role="button"`, named by `label`) with a visible focus ring. Left and Right arrows push it; Up and Down turn it on its thread; Enter and Space give it a push.
- With `interactive={false}` the whole thing is `aria-hidden` and cannot be focused.

## Reduced motion

With `prefers-reduced-motion: reduce` the ornament hangs straight down, one frame is drawn, no loop runs, and it ignores hover, drag and keys (it is not focusable either). The preference is read live.

## Implementation notes

- No geometry: each pixel is moved into the pendulum's own frame (pivot at the top centre, turned by the swing angle) and then tested against the thread, the loop, the sphere and the cap. All edges are worked out exactly, and four taps per pixel smooth them.
- The sphere's normal is exact at every pixel. Light and reflections use the world-space normal, so the studio stays put while the ornament swings. Patterns (band, studs, glitter) use the object-space normal, so they swing and turn with the ornament.
- **Gloss** is coloured glass over a silvered inside: a deep body colour, a coloured mirror of the studio, a brighter glow on the far side opposite the main light, a clear coat that reflects more at the edge, and one tight highlight.
- **Matte** is velvet: soft light from the whole room, a sheen that grows toward the edge instead of a mirror, and a broad faint highlight.
- **Glitter** is a dark lacquer under small round flakes. Each flake is tilted at random and lives on the turning sphere, so a different few catch the lights as it moves. Flakes are about 2.6 device pixels across, which keeps them from flickering.
- The motion is a damped pendulum (angle and speed) with a second, weaker spring for the turn around the thread; the swing speed winds the thread, so it turns a little as it swings. Idle sway follows two slow, unrelated waves, well below the swing's own rhythm, so it drifts rather than ticks. The angle never leaves the box.
- The loop sleeps when the ornament has settled and `swing` is `0`, and wakes on hover, drag, keys or a prop change. It also stops off screen and in a hidden tab.
- Device pixel ratio is capped at 2.
- Without WebGL, on the server and before the first frame, a flat CSS version (a line, a gradient sphere and a small cap) is shown instead.
- A lost WebGL context stops the loop. When the context comes back, the shader is rebuilt and drawing resumes.
