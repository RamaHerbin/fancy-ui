# SmokedSwitch

A switch in smoked glass with an ivory rim. Underneath it is a native `<input type="checkbox" role="switch">`, exactly as [Switch](../switch/README.md) is: the browser owns the clicks, the keys, the focus and the form value. The glass is decoration drawn over it.

Toggled, the glass knob crosses the track, stretching a little with its speed and swelling into a larger, brighter lens on the way; past half-way it settles into the far end with one small overshoot. While on, the track and the knob are lit from inside in the `glow` hue, from the knob's end; switched off, the light fades out of the glass. Pressing the switch (pointer or Space) already swells the knob before it moves.

Part of the smoked-glass family; see [SmokedGlass](../smoked-glass/README.md).

## Usage

```svelte
<script lang="ts">
	import { SmokedSwitch } from "fancy-ui-svelte";

	let checked = $state(false);
</script>

<SmokedSwitch bind:checked glow="cyan">Night mode</SmokedSwitch>
```

In a form, `name` and `value` work as on any checkbox: the value is submitted only while on.

```svelte
<form method="post">
	<SmokedSwitch name="alerts" value="yes">Price alerts</SmokedSwitch>
</form>
```

Inside a `FormField`, the field's id, `required`, `disabled`, `aria-describedby` and invalid state win over the switch's own props.

## Props

| Prop              | Type                         | Default    | Description                                                              |
| ----------------- | ---------------------------- | ---------- | ------------------------------------------------------------------------ |
| `checked`         | `boolean`                    | `false`    | On or off; bindable                                                      |
| `onCheckedChange` | `(checked: boolean) => void` | —          | Called with the new value on every activation                            |
| `size`            | `"sm" \| "md" \| "lg"`       | `"md"`     | Track 40 × 22, 52 × 28 or 64 × 34 px; knob 14, 20 or 26 px               |
| `glow`            | `string`                     | `"violet"` | Light while on: house hue name or `#hex`                                 |
| `tone`            | `"auto" \| "night" \| "day"` | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass |
| `disabled`        | `boolean`                    | `false`    | Native disabled. Overridden by a FormField                               |
| `required`        | `boolean`                    | `false`    | Native required. Overridden by a FormField                               |
| `id`              | `string`                     | —          | Input id. Overridden by a FormField                                      |
| `name`            | `string`                     | —          | Form field name                                                          |
| `value`           | `string`                     | —          | Value submitted while on (the browser sends `"on"` without one)          |
| `label`           | `string`                     | —          | `aria-label`, for a switch without visible `children` text               |
| `class`           | `string`                     | —          | Classes on the wrapping `<label>`                                        |
| `ref`             | `HTMLInputElement`           | `null`     | Bindable native input                                                    |
| `children`        | `Snippet`                    | —          | Visible label text, after the track                                      |

Other attributes go to the native input.

## Markup and state

```html
<label class="fancy-smoked-switch-wrap" data-disabled>
	<span class="fancy-smoked-switch" data-glass-host data-size="md" data-state="checked | unchecked">
		<canvas aria-hidden="true" data-glass-canvas></canvas>
		<span class="fancy-smoked-switch-knob" aria-hidden="true"></span>
		<!-- CSS knob, hidden under the glass -->
		<input type="checkbox" role="switch" aria-checked="…" />
		<!-- covers the track -->
	</span>
	<span class="fancy-smoked-switch-label">…children…</span>
</label>
```

The engine adds `data-glass="on"` on the track after its first frame.

## Keyboard, focus, right to left

- Space toggles (native). The knob swells while Space is held and crosses on release.
- The focus ring is the input's own `:focus-visible` outline around the track.
- In a right-to-left page the knob starts on the right.

## Fallback, reduced motion, forced colours

- Before the first frame, during SSR and without WebGL2, the track and the knob are CSS glass; the track takes the glow hue while on.
- With `prefers-reduced-motion: reduce` the knob jumps, without stretch or swell, and the light appears at once.
- In forced-colours mode the canvas is hidden; the CSS knob is drawn in system colours.

## Implementation notes

- One canvas and one engine view: a `body` shape for the track and a `lens` shape for the knob, both anchored on the decorative canvas (no pointer events), so the engine's own listeners never fire: the wrapper drives the swell (`hover`) and the light (`press` / `release`) from the state.
- The knob runs on a wrapper spring (2.8 Hz, damping 0.62); every frame it hands the lens its box with a stiff critically damped layout spring so the glass tracks it. Track sizes, travel, the stretch and the light point are pure functions in `smoked-switch-core.ts`.
