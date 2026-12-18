# SlideToConfirm

A smoked-glass track with a glass thumb. Drag the thumb to the end to confirm; let go early and it springs back with one soft overshoot. While you drag, the label is wiped away behind the thumb so it never shows through the glass; once confirmed, the confirmation is revealed behind it.

Dragging is never the only way: pressing the thumb (click, Enter or Space) **arms** it. The thumb leans forward and lights up, its label changes to `armedLabel` and a status region announces it. A second, fresh press confirms: a double click or a held Enter counts as one press. An armed thumb stays armed while it has focus; it disarms on Escape, or about 4 seconds after focus leaves it. This satisfies WCAG 2.2 success criterion 2.5.7 (dragging movements).

Part of the smoked-glass family; see [SmokedGlass](../smoked-glass/README.md).

## Usage

```svelte
<script lang="ts">
	import { SlideToConfirm } from "fancy-ui-svelte";

	let slider: ReturnType<typeof SlideToConfirm> | undefined = $state();
</script>

<SlideToConfirm
	bind:this={slider}
	label="Slide to pay €24"
	armedLabel="Press again to pay"
	confirmLabel="Paid"
	glow="green"
	onConfirm={() => pay()}
/>
<button onclick={() => slider?.reset()}>Reset</button>
```

In a form:

```svelte
<form method="post">
	<SlideToConfirm name="delete" value="project-42" submitOnConfirm label="Slide to delete" />
</form>
```

The hidden input exists only once confirmed, so a form submitted another way never carries it. With `submitOnConfirm`, an invalid form blocks the confirmation: the thumb returns to the start and the browser shows the invalid field. A native form reset (`form.reset()` or a reset button) returns the control to the start and removes its hidden input.

## Props

| Prop              | Type                         | Default                    | Description                                                                         |
| ----------------- | ---------------------------- | -------------------------- | ----------------------------------------------------------------------------------- |
| `label`           | `string`                     | `"Slide to confirm"`       | Shown on the track; also the group's and the thumb's accessible name                |
| `armedLabel`      | `string`                     | `"Press again to confirm"` | Shown and announced after a first press                                             |
| `confirmLabel`    | `string`                     | `"Confirmed"`              | Shown and announced once confirmed                                                  |
| `onConfirm`       | `() => void`                 | —                          | Called once, on confirm                                                             |
| `threshold`       | `number`                     | `0.9`                      | Fraction of the travel past which a released drag confirms; outside 0.5..1 → 0.9    |
| `name`            | `string`                     | —                          | Form field name of the hidden input rendered once confirmed                         |
| `value`           | `string`                     | `"on"`                     | Value of that hidden input                                                          |
| `submitOnConfirm` | `boolean`                    | `false`                    | `requestSubmit()` the enclosing form once confirmed; an invalid form blocks it      |
| `disabled`        | `boolean`                    | `false`                    | Disables the thumb; an armed or dragged thumb returns                               |
| `glow`            | `string`                     | `"violet"`                 | Press-light colour: house hue name or `#hex`                                        |
| `backdrop`        | `GlassBackdrop`              | `"none"`                   | What the glass shows through, as for SmokedGlass                                    |
| `tone`            | `"auto" \| "night" \| "day"` | `"auto"`                   | Night or day glass, or picked from what is behind it; as for SmokedGlass            |
| `class`           | `string`                     | `""`                       | Classes on the track: width (default `w-full max-w-80`) and radius (`rounded-full`) |
| `ref`             | `HTMLDivElement`             | —                          | Bindable track element                                                              |

Exposed method (through `bind:this`): `reset()` returns the thumb to the start and clears the confirmation and its hidden input.

## Markup and state

```html
<div
	role="group"
	aria-label="Slide to pay"
	data-glass-host
	data-state="idle | armed | dragging | confirmed"
	aria-disabled="true (confirmed or disabled)"
	data-disabled
>
	<canvas aria-hidden="true" data-glass-canvas></canvas>
	<span aria-hidden="true">Slide to pay</span>
	<!-- the visible label -->
	<button type="button" aria-label="Slide to pay" data-state="…">…icon…</button>
	<span class="sr-only" role="status"></span>
	<!-- armed / confirmed announcements -->
	<input type="hidden" name="…" value="…" />
	<!-- only once confirmed, with name -->
</div>
```

The thumb is a real `<button>`, not a `role="slider"`: it has two outcomes, not a range of values.

## Keyboard and pointer

- Enter / Space on the thumb: arm, then confirm.
- Escape: cancel an arm or a drag in progress.
- Pointer: the thumb captures the pointer, so a drag that leaves the track keeps working; `touch-action: pan-y` keeps vertical page scroll. A press that moves less than 4 px is a click, not a drag.
- In a right-to-left page the thumb starts on the right and slides left; the arrow icon flips.

## Fallback, reduced motion, forced colours

- Before the first frame, during SSR and without WebGL2, the track and the thumb are CSS glass; everything else works the same.
- With `prefers-reduced-motion: reduce` nothing springs: the thumb jumps back, to the armed lean and to the end. Dragging still follows the pointer.
- In forced-colours mode the canvas is hidden and the thumb uses system button colours.

## Implementation notes

- One canvas and one engine view: a `body` shape for the track and a `lens` shape for the thumb. The lens is anchored on the decorative canvas (which takes no pointer events), so the engine's own press listeners never fire for it: the wrapper lights it itself, and an armed thumb stays lit until it disarms.
- Drag maths (`slideDragOffset`, `slideProgress`, `slideRelease`, `slideThumbRect`, RTL flip) and the state machine (`slideReduce`) live in `slide-to-confirm-core.ts`, pure and unit-tested.
- While dragging, the lens tracks the DOM thumb with a stiff critically damped spring, updated from `pointermove` so both move in the same frame. On release, the DOM thumb and the lens get the same spring target and parameters (return 2.8 Hz / 0.58; send 3.6 Hz / 0.9), so they move together.
