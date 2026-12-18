# SmokedCheckbox

A checkbox under a small cap of smoked glass with an ivory rim. Underneath it is a native `<input type="checkbox">`, exactly as [Checkbox](../checkbox/README.md) is: clicks, keys, focus, `indeterminate` and the form value are the browser's own. The glass is decoration drawn over it.

Pressed (pointer or Space), the cap swells; let go, it settles. Checked, the cap lights from inside in the `glow` hue and the check mark (a real SVG stroke in the DOM) draws itself just after the swell, in the token duration. Mixed shows a dash; unchecking lets the light fade out of the glass.

Part of the smoked-glass family; see [SmokedGlass](../smoked-glass/README.md).

## Usage

```svelte
<script lang="ts">
	import { SmokedCheckbox } from "fancy-ui-svelte";

	let checked = $state(false);
</script>

<SmokedCheckbox bind:checked>Remember this device</SmokedCheckbox>
```

A parent box with a mixed state:

```svelte
<SmokedCheckbox checked={all} indeterminate={some} onCheckedChange={setAll}>All</SmokedCheckbox>
```

Inside a `FormField`, the field's id, `required`, `disabled`, `aria-describedby` and invalid state win over the box's own props.

## Props

| Prop              | Type                         | Default    | Description                                                              |
| ----------------- | ---------------------------- | ---------- | ------------------------------------------------------------------------ |
| `checked`         | `boolean`                    | `false`    | Checked; bindable. The real state under `indeterminate`                  |
| `indeterminate`   | `boolean`                    | `false`    | Mixed, drawn as a dash; bindable. Cleared by any change                  |
| `onCheckedChange` | `(checked: boolean) => void` | —          | Called with the new value on every activation                            |
| `invalid`         | `boolean`                    | `false`    | `aria-invalid` and a destructive ring. Overridden by a FormField         |
| `glow`            | `string`                     | `"violet"` | Light while checked or mixed: house hue name or `#hex`                   |
| `tone`            | `"auto" \| "night" \| "day"` | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass |
| `disabled`        | `boolean`                    | `false`    | Native disabled. Overridden by a FormField                               |
| `required`        | `boolean`                    | `false`    | Native required. Overridden by a FormField                               |
| `id`              | `string`                     | —          | Input id. Overridden by a FormField                                      |
| `name`            | `string`                     | —          | Form field name                                                          |
| `value`           | `string`                     | —          | Value submitted while checked (the browser sends `"on"` without one)     |
| `label`           | `string`                     | —          | `aria-label`, for a box without visible `children` text                  |
| `class`           | `string`                     | —          | Classes on the wrapping `<label>`                                        |
| `ref`             | `HTMLInputElement`           | `null`     | Bindable native input                                                    |
| `children`        | `Snippet`                    | —          | Visible label text, after the box                                        |

Other attributes go to the native input.

## Markup and state

```html
<label class="fancy-smoked-checkbox-wrap" data-disabled>
	<span
		class="fancy-smoked-checkbox"
		data-glass-host
		data-state="checked | unchecked | indeterminate"
		data-invalid
	>
		<canvas aria-hidden="true" data-glass-canvas></canvas>
		<input type="checkbox" aria-checked="true | false | mixed" />
		<!-- covers the 22 px cap -->
		<svg aria-hidden="true" focusable="false">
			<path />
			<path />
		</svg>
		<!-- tick and dash -->
	</span>
	<span class="fancy-smoked-checkbox-label">…children…</span>
</label>
```

## Fallback, reduced motion, forced colours

- Before the first frame, during SSR and without WebGL2, the cap is CSS glass; it takes the glow hue while checked.
- With `prefers-reduced-motion: reduce` the mark is simply there (no draw) and the glass does not swell.
- In forced-colours mode the canvas is hidden and the cap and the mark use system colours.

## Implementation notes

- One canvas, one engine view, one `body` shape (22 × 22, radius 7) anchored on the decorative canvas, so the engine's own listeners never fire: the wrapper swells it (`hover`) on press and lights it (`press` / `release`) from the state.
- The mark is drawn with the `pathLength="1"` dash, `--ft-duration-base` and `--ft-ease-out`, the tick delayed by `--ft-duration-micro` so it appears once the cap has swelled.
