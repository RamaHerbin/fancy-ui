# SmokedBadge

A short pill of smoked night glass with a thin ivory rim, for one or two words. A soft band of light in a house hue drifts slowly through the thickness of the glass, behind the label: brightest where it passes through the rounded ends, held dim under the text so the label always reads against it. It is light inside the glass, not a shine swept over it.

It belongs to the smoked-glass family and draws with the same engine as [SmokedGlass](../smoked-glass/README.md). Many badges on a page share one WebGL context and one animation loop, and the loop sleeps when none of them is on screen.

## Usage

```svelte
<script lang="ts">
	import { SmokedBadge } from "fancy-ui-svelte";
</script>

<SmokedBadge>New</SmokedBadge>
<SmokedBadge glow="green" size="sm">Live</SmokedBadge>
<SmokedBadge glow="amber" flow={false}>Soon</SmokedBadge>
```

Keep the label short: the band is sized for a pill, not a paragraph. Do not put `overflow: hidden` on a tight parent: the glass and its shadow are drawn up to 24 px outside the badge.

## Props

| Prop       | Type                         | Default    | Description                                                                                     |
| ---------- | ---------------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| `glow`     | `string`                     | `"violet"` | Colour of the band: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or `#rgb` / `#rrggbb` |
| `tone`     | `"auto" \| "night" \| "day"` | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass                        |
| `size`     | `"sm" \| "md"`               | `"md"`     | Height (20 / 24 px), padding and type size                                                      |
| `flow`     | `boolean`                    | `true`     | Let the band drift; `false` holds it still, left of centre                                      |
| `speed`    | `number`                     | `1`        | Drift speed multiplier; `1` is one glide across and back in about 9 s                           |
| `class`    | `string`                     | `""`       | Additional classes                                                                              |
| `ref`      | `HTMLSpanElement`            | —          | Bindable rendered span                                                                          |
| `children` | `Snippet`                    | —          | The label                                                                                       |

Other attributes and listeners go to the `<span>`.

## Markup

```html
<span class="fancy-smoked-badge …" data-glass-host data-size="md" data-flow data-glass="on">
	<canvas aria-hidden="true" data-glass-canvas></canvas>
	<span class="fancy-smoked-badge-band" aria-hidden="true"></span>
	<span class="fancy-smoked-badge-inner">…</span>
</span>
```

`data-flow` is present while the band drifts. The engine writes `data-glass="on"` after its first frame; nothing else is written on the element. `.fancy-smoked-badge-band` is the CSS fallback band and is hidden once the glass draws.

## Accessibility

- Plain text in a `<span>`: the canvas and the fallback band are `aria-hidden`. Colour is never the message: the word is.
- Ivory text keeps at least 4.5:1: the shader holds the band (and the smoke) under a luminance cap behind the label, and the CSS fallback darkens a hue too bright for its band (a custom `#hex` such as white or pale yellow) toward the smoke.
- With `prefers-reduced-motion: reduce` the band rests still, left of centre, and the glass draws once.
- In forced-colours mode the canvas and the band are hidden, the badge takes system colours with a border, and the band stops drifting so the hidden glass costs no frames.

## Fallback

During SSR, before the first frame and without WebGL2 the badge shows a CSS glass (smoke, hairline rim) with a soft radial band of the same hue, gliding at the same pace (still under reduced motion). The engine turns it off with `data-glass="on"`.

## Implementation notes

- One view, one still body shape (no swell, no press) carrying the engine's held band (`band`, `drift`); the drop shadow is lighter than a button's (`shadow: 0.45`) because a badge sits in running text.
- The band phase advances only on frames where the view is on screen; an off-screen badge costs nothing per frame, and a page whose badges are all off screen requests no animation frames. Each badge starts at a different point of its sweep, so a row of badges never marches in step.
- `smoked-badge-core.ts` holds the band level, the drift rate and the fallback hue mapping with its contrast cap, shared with the React and Vue ports.
