# SmokedSlider

A range slider in smoked glass. Underneath it is a native `<input type="range">`, exactly as [Slider](../slider/README.md) is: dragging, the arrow keys, Home / End / Page keys, right to left, the focus and the form value are the browser's own. The glass is decoration drawn over it.

At rest the thumb is a small glass pill. Held, it opens into a lens that magnifies and bends the track and the lit fill beneath it, and follows the pointer; let go, it closes back into a pill with a small overshoot. The fill is painted under the glass in the `glow` hue, so it shows through the track's bevel and through the lens. Moved by a key or a binding, the thumb glides to its new place.

Part of the smoked-glass family; see [SmokedGlass](../smoked-glass/README.md).

## Usage

```svelte
<script lang="ts">
	import { SmokedSlider } from "fancy-ui-svelte";

	let value = $state(40);
</script>

<SmokedSlider bind:value label="Volume" class="max-w-sm" />
```

With the value shown above the thumb and fractional steps:

```svelte
<SmokedSlider bind:value min={0} max={5} step={0.5} showValue glow="amber" label="Rating" />
```

Inside a `FormField`, the field's id, `disabled`, `aria-describedby` and invalid state win over the slider's own props.

## Props

| Prop            | Type                         | Default    | Description                                                                               |
| --------------- | ---------------------------- | ---------- | ----------------------------------------------------------------------------------------- |
| `value`         | `number`                     | `0`        | Current value; bindable. Clamped to `[min, max]`                                          |
| `onValueChange` | `(value: number) => void`    | —          | Called with the new value on every input event                                            |
| `min`           | `number`                     | `0`        | Lower bound                                                                               |
| `max`           | `number`                     | `100`      | Upper bound                                                                               |
| `step`          | `number`                     | `1`        | Increment, fractional steps included                                                      |
| `showValue`     | `boolean`                    | `false`    | Shows the value above the thumb (hidden from assistive tech, which reads `aria-valuenow`) |
| `glow`          | `string`                     | `"violet"` | Fill colour under the glass: house hue name or `#hex`                                     |
| `tone`          | `"auto" \| "night" \| "day"` | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass                  |
| `disabled`      | `boolean`                    | `false`    | Native disabled. Overridden by a FormField                                                |
| `id`            | `string`                     | —          | Input id. Overridden by a FormField                                                       |
| `name`          | `string`                     | —          | Form field name                                                                           |
| `label`         | `string`                     | —          | `aria-label`, for a slider with no visible label                                          |
| `class`         | `string`                     | —          | Classes on the outer wrapper; set the width here                                          |
| `ref`           | `HTMLInputElement`           | `null`     | Bindable native range input                                                               |

Other attributes go to the native input.

## Markup and state

```html
<div class="fancy-smoked-slider-wrap" data-held data-disabled style="--fancy-smoked-slider-at: 0.4">
	<span class="fancy-smoked-slider-value" aria-hidden="true">40</span>
	<!-- with showValue -->
	<div class="fancy-smoked-slider" data-glass-host>
		<canvas aria-hidden="true" data-glass-canvas></canvas>
		<span class="fancy-smoked-slider-rail" aria-hidden="true">
			<span class="fancy-smoked-slider-fill"></span>
		</span>
		<!-- CSS track and fill, hidden under the glass -->
		<input type="range" aria-valuenow="40" />
		<!-- covers the slider; its thumb is 30 × 20, the pill's size -->
	</div>
</div>
```

`data-held` is set while a pointer holds the thumb.

## Fallback, reduced motion, forced colours

- Before the first frame, during SSR and without WebGL2, the track, the fill and the thumb are CSS.
- With `prefers-reduced-motion: reduce` the thumb jumps and opens or closes at once.
- In forced-colours mode the canvas is hidden; the CSS track, fill and thumb use system colours.

## Implementation notes

- One canvas and one engine view: a `body` shape for the 12 px track and a `lens` shape for the thumb (30 × 20 at rest, 44 × 32 held), both anchored on the decorative canvas so the engine's own listeners never fire. The fill is the view's backdrop: a provider paints the track groove and the fill where they sit, taller than the track away from the thumb (so the bevel's refraction lands on them) and at their true height under the lens (so the lens shows the track itself, bent).
- The thumb centre follows the value with a wrapper spring (5 Hz, damping 0.82; 16 Hz critically damped while held) and opens with another (4.2 Hz, damping 0.6). Value to position, right to left, clamping and the boxes are pure functions in `smoked-slider-core.ts`, placed exactly where the browser draws its own thumb.
