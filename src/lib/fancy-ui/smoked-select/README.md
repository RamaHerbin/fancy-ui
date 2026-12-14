# SmokedSelect

A select in smoked night glass. Opening it swells the list out of the button: a seed of glass inside the button drops past the list's place, stretching the smooth union between the two bodies into a liquid neck; at the far end of the stretch the neck snaps (the union radius falls on its own spring) and the list recoils to rest as its own rounded body, just clear of the button. Closing forms the neck again and draws the list back in. The active option is a raised glass lens that slides between rows.

It is part of the smoked-glass family (see [SmokedGlass](../smoked-glass/README.md)) and draws through the same shared WebGL2 engine. Inspired by the select of a glass UI kit (credited in the registry).

## Usage

```svelte
<script lang="ts">
	import { SmokedSelect } from "fancy-ui-svelte";

	const roasts = [
		{ value: "light", label: "Light roast" },
		{ value: "dark", label: "Dark roast" },
		{ value: "decaf", label: "Decaf", disabled: true },
	];
	let value = $state("");
</script>

<SmokedSelect options={roasts} bind:value label="Roast" placeholder="Pick a roast" />
```

## Props

| Prop            | Type                           | Default    | Description                                                                         |
| --------------- | ------------------------------ | ---------- | ----------------------------------------------------------------------------------- |
| `options`       | `SmokedSelectOption[]`         | required   | `{ value, label, disabled? }`                                                       |
| `value`         | `string`                       | `""`       | Bindable; `""` is nothing selected                                                  |
| `onValueChange` | `(value: string) => void`      | —          | Every change of value                                                               |
| `placeholder`   | `string`                       | `"Select"` | Shown while nothing is selected                                                     |
| `side`          | `"bottom" \| "top"`            | `"bottom"` | Preferred side; it flips when only the other side fits                              |
| `align`         | `"start" \| "center" \| "end"` | `"start"`  | Alignment of a list wider than the button, along the writing direction              |
| `disabled`      | `boolean`                      | `false`    | Overridden by a surrounding FormField                                               |
| `name`          | `string`                       | —          | A hidden native select carries the value in form submission                         |
| `required`      | `boolean`                      | `false`    | Native validation through the hidden select. Overridden by a FormField              |
| `glow`          | `string`                       | `"violet"` | Press-light colour (house hue or `#hex`)                                            |
| `backdrop`      | `GlassBackdrop`                | `"none"`   | What the glass shows through, as for SmokedGlass                                    |
| `tone`          | `"auto" \| "night" \| "day"`   | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass            |
| `label`         | `string`                       | —          | Accessible name of the button and the list                                          |
| `id`            | `string`                       | —          | Id of the button. Overridden by a FormField                                         |
| `class`         | `string`                       | `""`       | Classes on the root, which reserves the button's place (set the width here, `w-56`) |
| `ref`           | `HTMLButtonElement`            | —          | Bindable button                                                                     |

Other attributes and listeners go to the button.

## Markup and state

```html
<div class="fancy-smoked-select" data-state="open">
	<div data-glass-host data-side="bottom" data-align="start" data-mounted data-glass="on">
		<canvas aria-hidden="true" data-glass-canvas></canvas>
		<button
			type="button"
			role="combobox"
			aria-haspopup="listbox"
			aria-expanded="true"
			aria-controls="…-list"
			aria-activedescendant="…-option-2"
			data-placeholder
		>
			<span>Pick a roast</span><svg aria-hidden="true">…</svg>
		</button>
		<div id="…-list" role="listbox" tabindex="-1" data-state="open">
			<div id="…-option-0" role="option" aria-selected="false">…</div>
			<div id="…-option-2" role="option" aria-selected="true" data-active>…</div>
		</div>
	</div>
	<!-- with name or required -->
	<select name="…" aria-hidden="true" tabindex="-1">
		…
	</select>
</div>
```

- `aria-selected` marks the option whose value is `value` (as in Select); `data-active` and `aria-activedescendant` mark the highlighted one.
- The list stays mounted with `data-state="closing"` while the glass retracts (at most 360 ms), then leaves.
- `data-side` is the side actually used, chosen once per opening.

## Keyboard

Same semantics as [Select](../select/README.md). Focus never leaves the button.

- Closed: Enter, Space and ArrowDown open on the selected option (or the first); ArrowUp opens on the last. Typing a letter selects by typeahead without opening, like a native select.
- Open: ArrowDown / ArrowUp move, skipping disabled options; Home / End jump to the ends; typing jumps by typeahead; Enter or Space pick the highlighted option and close; Tab picks it and lets focus move on; Escape (or a press outside) closes without changing the value.

## Forms

With `name` or `required`, a visually hidden native `<select>` (not focusable, hidden from assistive technology) mirrors the value: it is submitted under `name`, a `required` select with no value blocks submission (focus is sent to the button), it is disabled with the control, and a form reset brings the value back to the one the component was created with.

## Stacking: the list is not portalled

The list must stay inside the glass view's host to be one piece of glass with the button, so it is rendered in place, absolutely positioned over what follows (the root reserves only the button's place), with `z-index: 40` while open:

- An ancestor with `overflow: hidden`, `clip` or scrolling clips it (a scrolling SmokedDialog body included). Leave room for it.
- A later sibling that creates a higher stacking context paints over it; raise the root's `z-index` if needed.
- The side is chosen from the viewport only (maximum list height 288 px).
- The root uses `container-type: inline-size` so the button keeps the root's width when a wider list widens the host.

## Fallback, reduced motion, forced colours

- During SSR, before the first frame and without WebGL2, button and list are CSS glass, the highlighted option a CSS pill, and the list rises in with a short CSS fade.
- With `prefers-reduced-motion: reduce` there is no neck and no stretch: the list appears and leaves at once, the lens jumps between rows, the chevron flips without turning.
- In forced-colours mode the canvas is hidden; the highlighted option uses `Highlight`.

## Implementation notes

- One view, up to three shapes: a `body` for the button, a `body` for the list and a `lens` for the highlighted option (added once the list has settled).
- The timeline lives in `smoked-select-core.ts` (pure, unit-tested): every frame of the pour and the retract is a closed-form function of time (damped springs: pour 2.4 Hz / 0.82, recoil 3.6 Hz / 0.52, snap 6 Hz / 0.7, retract 3.4 Hz critical). The union is 34 px on the neck and 4 px at rest; the gap is 10 px, so a resting list never bridges to the button. The list stretches 14 px past its place before the neck lets go, at 90 % of the pour.
- The wrapper feeds the list's rect to the engine every frame (a stiff 240 Hz layout spring so the glass follows within the frame) and moves the rows with it: they ride the near edge and the start edge of the glass and are clipped to it, fading in as the glass fills. The timeline advances by the same clamped frame step as the engine's springs, and the rows follow the rect the engine is drawing (one frame behind the newest), so glass and rows never drift apart.
