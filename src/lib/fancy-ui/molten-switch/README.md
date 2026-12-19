# MoltenSwitch

A switch made of liquid chrome. The track is a glossy pill of saturated, iridescent liquid with a round, slightly concave pearl thumb that can carry an icon. Toggling drags the thumb through the liquid: the track bulges ahead of it, stretches behind it, and sheds one or two small droplets that fall back in. On a dark page the off track cools to dark chrome.

The liquid is drawn by the shared Molten engine (`_internals/molten`), one WebGL2 context per document. The control itself is a native `<button role="switch">`, so focus, keyboard and assistive technology never depend on the canvas.

## Usage

```svelte
<script lang="ts">
	import { MoltenSwitch } from "fancy-ui-svelte";
	let dark = $state(false);
</script>

<MoltenSwitch bind:checked={dark} hue={300} name="dark" value="yes">
	Dark mode
	{#snippet iconOff()}<SunIcon />{/snippet}
	{#snippet iconOn()}<MoonIcon />{/snippet}
</MoltenSwitch>
```

## Props

| Prop              | Type                          | Default  | Description                                                                                    |
| ----------------- | ----------------------------- | -------- | ---------------------------------------------------------------------------------------------- |
| `checked`         | `boolean`                     | `false`  | Whether the switch is on. Bindable.                                                            |
| `onCheckedChange` | `(checked: boolean) => void`  | —        | Called with the new value after a click, a key, a drag or a form reset.                        |
| `size`            | `"sm" \| "md" \| "lg"`        | `"md"`   | Track size: 50 × 24, 66 × 30 or 88 × 40 px.                                                    |
| `hue`             | `number`                      | —        | Liquid hue in degrees. Unset: 324 (magenta) on a dark page, 56 (gold) on a light one.          |
| `hueChecked`      | `number`                      | —        | Hue while on, in degrees. Unset: `hue`.                                                        |
| `theme`           | `"auto" \| "dark" \| "light"` | `"auto"` | The page behind the switch. `auto` reads the first opaque background and follows page changes. |
| `droplets`        | `boolean`                     | `true`   | A toggle sheds droplets that fall back into the track.                                         |
| `reflection`      | `boolean`                     | `false`  | A faint blurred reflection under the switch. It overflows the layout box downward.             |
| `disabled`        | `boolean`                     | `false`  | Native disabled. The value is not submitted, like a disabled checkbox.                         |
| `name`            | `string`                      | —        | Name of the hidden input submitted with a form while the switch is on.                         |
| `value`           | `string`                      | `"on"`   | Value submitted while on.                                                                      |
| `label`           | `string`                      | —        | `aria-label`, for a switch with no visible `children` text.                                    |
| `class`           | `string`                      | —        | Classes on the wrapping `<label>`.                                                             |
| `ref`             | `HTMLButtonElement \| null`   | `null`   | Bindable native button.                                                                        |
| `children`        | `Snippet`                     | —        | Visible label text after the track. Clicking it toggles the switch.                            |
| `iconOff`         | `Snippet`                     | —        | Icon on the thumb while off. Decorative.                                                       |
| `iconOn`          | `Snippet`                     | —        | Icon on the thumb while on. Decorative.                                                        |

Other attributes and event handlers go to the native button. A `form` attribute is also set on the hidden input, so the value is submitted to the form it names.

Each Molten control reads `theme: "auto"` its own way: MoltenButton from `color-scheme`, then a root `dark` class, then the system; MoltenSwitch from the first opaque background behind it; MoltenSlider from the root's `dark`/`light` class or `data-theme`, then the system. They agree on pages that set both a root class and a matching background; on a page that only paints a dark background, or a dark section inside a light page, they can disagree. Pass `theme` explicitly when you mix them.

## Markup and state

```html
<label class="fancy-molten-switch-wrap" data-size="md">
	<button
		type="button"
		role="switch"
		aria-checked="true | false"
		class="fancy-molten-switch"
		data-size="md"
		data-state="checked | unchecked"
		data-theme="dark | light"
	>
		<canvas aria-hidden="true"></canvas>
		<span class="fancy-molten-switch-inner" aria-hidden="true">
			<span class="fancy-molten-switch-thumb">…icons…</span>
		</span>
	</button>
	<span class="fancy-molten-switch-label">…children…</span>
	<input type="hidden" name="…" value="…" />
	<!-- only while on, named and enabled -->
</label>
```

The engine adds `data-molten="on"` on the button after its first frame, and writes `--molten-thumb-x` on the inner overlay so the icons ride on the thumb.

## Keyboard, pointer, right to left

- Space and Enter toggle on keydown. A held key does not repeat.
- Click or tap toggles. A press that travels along the track drags the thumb through the liquid; letting go lands it on the nearer end.
- The focus ring is the button's own `:focus-visible` outline, light on dark pages and dark on light ones.
- In a right-to-left page the "on" end is the left one.
- On a coarse pointer an invisible margin gives the switch a 44 px target.

## Fallback, reduced motion, forced colours

- On the server, before the first frame, without WebGL2 and after a lost context, the track is a glossy CSS pill of the same hue (dark chrome when off on a dark page) with a pearl thumb.
- With `prefers-reduced-motion: reduce` the thumb snaps, no droplets fall and each change draws one static frame.
- In forced-colours mode the canvas is hidden and the track and thumb are drawn in system colours.

## Contrast

The icons are DOM, drawn above the canvas in a dark ink (`#1a1824`) on the thumb's pale pearl face, with a thin light halo where the liquid's colour shows through the edge of the lens. Checked by eye on screenshots of both themes, the CSS fallback and forced colours; not measured with a contrast tool.

On a light page the CSS fallback gives the off state its own steel track (the pearl thumb sits at about 5:1 on its mid stop) and draws a dark rim on the track and a dark ring on the thumb in both states, so the edge of the track and the thumb stay at 3:1 or more against a white page and against the liquid.

## Implementation notes

- Track sizes, thumb positions, drag maths, key intent, background-to-theme reading and the scene sent to the engine are pure functions in `molten-switch-core.ts`, byte-identical in the three framework trees.
- The wrapper sends `{ kind: "switch", thumb, droplets, hue, theme, reflection, reducedMotion }`. The engine sheds droplets on its own when `thumb` changes after the first frame. During a drag, droplets are switched off and `thumb` follows the pointer; a drag that ends where it started settles without shedding.
- Attach runs in an effect that tracks only the element refs, with the first scene passed in, so the thumb is in place on the first frame. Prop changes go through `setScene`, which the engine diffs.
