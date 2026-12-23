# MoltenSlider

A range slider made of liquid chrome. The bar is a thin rod of glossy, iridescent liquid; the thumb is a round glass lens that rides on it. Drag the thumb and the bar necks into it, bulges around it and sends a ripple along its length; let go and the liquid settles. In hue mode the bar is painted with the whole hue wheel and the liquid takes the colour under the thumb.

Underneath is a visually hidden native `<input type="range">`. It holds the focus, the semantics and the form value, and the keys are handled the same way in every browser. A pointer drag on the bar drives it. The liquid is decoration drawn on a canvas behind the DOM.

Part of the Molten family with [MoltenButton](../molten-button/README.md) and [MoltenSwitch](../molten-switch/README.md). All three share one WebGL2 context per page.

## Usage

```svelte
<script lang="ts">
	import { MoltenSlider } from "fancy-ui-svelte";

	let volume = $state(40);
</script>

<MoltenSlider bind:value={volume} aria-label="Volume" class="max-w-sm" />
```

As a hue picker:

```svelte
<script lang="ts">
	import { MoltenSlider } from "fancy-ui-svelte";

	let hue = $state(200);
</script>

<MoltenSlider mode="hue" bind:value={hue} aria-label="Hue" reflection /><p>{Math.round(hue)}°</p>
```

## Props

Each Molten control reads `theme: "auto"` its own way: MoltenButton from `color-scheme`, then a root `dark` class, then the system; MoltenSwitch from the first opaque background behind it; MoltenSlider from the root's `dark`/`light` class or `data-theme`, then the system. They agree on pages that set both a root class and a matching background; on a page that only paints a dark background, or a dark section inside a light page, they can disagree. Pass `theme` explicitly when you mix them.

| Prop              | Type                          | Default   | Description                                                                                                |
| ----------------- | ----------------------------- | --------- | ---------------------------------------------------------------------------------------------------------- |
| `value`           | `number`                      | `0`       | Current value; bindable. Snapped to the step grid and clamped. In hue mode, the angle in degrees           |
| `min`             | `number`                      | `0`       | Lower bound. Ignored in hue mode (0)                                                                       |
| `max`             | `number`                      | `100`     | Upper bound. Ignored in hue mode (360)                                                                     |
| `step`            | `number`                      | `1`       | Increment, fractional steps included                                                                       |
| `onValueChange`   | `(value: number) => void`     | —         | Called on every change: drag, key, assistive tech, a corrected bound value                                 |
| `onValueCommit`   | `(value: number) => void`     | —         | Called with the final value when a drag ends, or when a key or assistive tech sets a value                 |
| `mode`            | `"value" \| "hue"`            | `"value"` | `"hue"`: a 0..360 picker, the bar painted with the hue wheel, the liquid tinted with the angle             |
| `hue`             | `number`                      | —         | Liquid hue in degrees, value mode. Unset: magenta on dark pages, yellow on light pages                     |
| `theme`           | `"auto" \| "dark" \| "light"` | `"auto"`  | The page under the slider. `"auto"` reads the root's `dark`/`light` class or `data-theme`, then the system |
| `reflection`      | `boolean`                     | `false`   | A faint blurred reflection under the slider. It overflows the box downward by about its height             |
| `disabled`        | `boolean`                     | `false`   | Blocks dragging and keys                                                                                   |
| `id`              | `string`                      | —         | Id of the native input, for a `<label for>`                                                                |
| `name`            | `string`                      | —         | Native `name`, read on form submission                                                                     |
| `aria-label`      | `string`                      | —         | Accessible name when no visible label points at the slider                                                 |
| `aria-labelledby` | `string`                      | —         | Id of the element that labels the slider                                                                   |
| `formatValue`     | `(value: number) => string`   | —         | Text read out for a value (`aria-valuetext`). Hue mode defaults to "N degrees"                             |
| `class`           | `string`                      | —         | Classes on the outer wrapper. Set the width here                                                           |
| `ref`             | `HTMLInputElement \| null`    | `null`    | Bindable reference to the native range input                                                               |

Other attributes go to the native input.

## Behaviour

- **Keys.** Arrows move by one step (left and right follow the reading direction), Page Up / Page Down by a tenth of the range, Home / End to the ends.
- **Pointer.** A press on the bar jumps the thumb there and focuses the input without a focus ring. A press on the thumb grabs it where it was pressed, so it does not jump. Releasing commits.
- **Right to left.** A value slider runs from the right in an RTL page. A hue slider always runs from 0° on the left to 360° on the right, because its wheel is painted that way.
- **Reduced motion.** The thumb snaps and there is no bulge or ripple. Each change draws one still frame.
- **Without WebGL2, before the first frame, under forced colours.** A CSS bar and a pearly CSS thumb in the same hue stand in. Under forced colours they use system colours.

## Accessibility

- The control is a native range input with a real name (`aria-label`, `aria-labelledby`, or a `<label for={id}>`), `aria-valuenow`, and `aria-valuetext` from `formatValue` (degrees in hue mode).
- The focus ring is drawn around the thumb when the input has `:focus-visible`: an ivory ring on dark pages, an ink ring on light pages, each over a contrasting halo.
- The chevrons on the thumb are dark ink on the pale glass lens, with a light halo so they stay legible over the liquid seen through it.
- On touch screens the hit area grows to 44 px tall.

## Limits

- The canvas overflows the slider by about a quarter of its height on each side, more downward with `reflection`. Leave room around it.
- The thumb is as tall as the slider: 36 px by default. Set `--fancy-molten-slider-h` on the wrapper to resize both.
- In `theme="auto"` the server render cannot know the page's theme: the default hue settles after hydration. Pass `theme` (or `hue`) to avoid the change.
