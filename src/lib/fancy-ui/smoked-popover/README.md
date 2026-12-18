# SmokedPopover

An interactive panel in smoked night glass that unfolds from its trigger in place. Trigger and panel are one piece of glass: on open the panel pours out of the trigger through a glass neck that thickens as it settles; on close the panel draws back into the trigger and the neck lets go last. The panel is a real `role="dialog"`, so it can hold links, fields and buttons.

It is part of the smoked-glass family (see [SmokedGlass](../smoked-glass/README.md)) and draws through the same shared WebGL2 engine. Inspired by the popover of a glass UI kit (credited in the registry).

## Usage

```svelte
<script lang="ts">
	import { SmokedPopover, SmokedPopoverTrigger, SmokedPopoverContent } from "fancy-ui-svelte";

	let open = $state(false);
</script>

<SmokedPopover bind:open side="bottom" align="center">
	<SmokedPopoverTrigger>Share</SmokedPopoverTrigger>
	<SmokedPopoverContent class="w-72">
		<p>Anyone with the link can view this board.</p>
		<button type="button" onclick={() => (open = false)}>Done</button>
	</SmokedPopoverContent>
</SmokedPopover>
```

## Props

### SmokedPopover

| Prop           | Type                                     | Default    | Description                                                                      |
| -------------- | ---------------------------------------- | ---------- | -------------------------------------------------------------------------------- |
| `open`         | `boolean`                                | `false`    | Bindable                                                                         |
| `onOpenChange` | `(open: boolean) => void`                | —          | Called on every change, however it happened                                      |
| `side`         | `"top" \| "bottom" \| "left" \| "right"` | `"bottom"` | Flips to the opposite side when only that one has room                           |
| `align`        | `"start" \| "center" \| "end"`           | `"center"` | Physical (start is left or top). Changes when the panel would leave the viewport |
| `offset`       | `number`                                 | `8`        | Gap between trigger and panel, px; the neck crosses it                           |
| `dismissible`  | `boolean`                                | `true`     | Escape and a press outside close the panel                                       |
| `glow`         | `string`                                 | `"violet"` | Press-light colour of the trigger                                                |
| `backdrop`     | `GlassBackdrop`                          | `"none"`   | What the glass shows through, as for SmokedGlass                                 |
| `tone`         | `"auto" \| "night" \| "day"`             | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass         |
| `class`        | `string`                                 | `""`       | Classes on the root, which holds the trigger's place                             |
| `ref`          | `HTMLDivElement`                         | —          | Bindable root                                                                    |

Other attributes go to the root.

### SmokedPopoverTrigger

A native `<button>`; `class`, `ref` (bindable) and every native button attribute and listener. `id`, `type`, `aria-haspopup`, `aria-expanded` and `aria-controls` stay the component's.

### SmokedPopoverContent

| Prop    | Type             | Default | Description                                                         |
| ------- | ---------------- | ------- | ------------------------------------------------------------------- |
| `label` | `string`         | —       | Accessible name; without it the dialog is named by the trigger text |
| `class` | `string`         | `""`    | Classes on the panel (set its width here: default `w-max`, ≤ 20rem) |
| `ref`   | `HTMLDivElement` | —       | Bindable panel                                                      |

## Markup and state

```html
<div
	class="fancy-smoked-popover"
	data-state="open"
	style="width:…;height:…;--fancy-smoked-popover-x:…"
>
	<div data-glass-host data-side="bottom" data-mounted data-placed data-glass="on">
		<canvas aria-hidden="true" data-glass-canvas></canvas>
		<button
			id="…-trigger"
			aria-haspopup="dialog"
			aria-expanded="true"
			aria-controls="…-content"
			data-state="open"
		>
			Share
		</button>
		<div
			id="…-content"
			role="dialog"
			aria-labelledby="…-trigger"
			tabindex="-1"
			data-state="open"
			data-side="bottom"
		>
			…
		</div>
	</div>
</div>
```

- The panel stays mounted with `data-state="closing"` and `inert` for 420 ms while the glass retracts, then leaves.
- `data-side` is the side used after a flip. Side and alignment are chosen once per opening, from the viewport; a panel that changes size later keeps them.

## Keyboard and focus

- Enter or Space on the trigger opens the panel; focus moves to its first focusable element (or the panel itself).
- Tab stays inside the panel while it is open.
- Escape, a press outside, or the trigger again closes it. Focus returns to the trigger when it was inside the panel, never away from a control the user moved to outside.

## Stacking: the panel is not portalled

The panel must stay inside the glass view's host to be one piece of glass with the trigger, so it is rendered in place. While the panel is in the DOM the root keeps the trigger's size and the host is lifted out of the flow around trigger and panel, with `z-index: 40` inside the root's stacking context. Consequences:

- An ancestor with `overflow: hidden` (or `clip`, or a scroll container) clips the panel. Leave room for it.
- A later sibling that creates a higher stacking context paints over the panel. Lift the wrapper: give the root (`class="relative z-50"`) or an ancestor a higher `z-index`.
- The side is chosen from the viewport only, once per opening; scrolling afterwards does not move it.

## Fallback, reduced motion, forced colours

- Before the first frame, during SSR and without WebGL2, trigger and panel are CSS glass (no neck).
- With `prefers-reduced-motion: reduce` the panel appears and leaves at once, without the pour.
- In forced-colours mode the canvas is hidden; trigger and panel use system colours.

## Implementation notes

- One view, three bodies: the trigger, the neck and the panel. The view's smooth-union radius is `1.5 × offset` (at most 14 px), under twice the gap, so trigger and panel never melt into one slab: only the neck joins them, and the union rounds it into both ends.
- Geometry lives in `smoked-popover-core.ts` (pure, unit-tested): `smokedPopoverPlace` (side flip, alignment, the panel always facing at least 24 px of the trigger), `smokedPopoverLayout` (host box around trigger and panel, the neck centred on the trigger where the two face each other, and the closed panel and neck as 2 px threads inside the trigger) and `smokedPopoverUnion`.
- The pour and the retraction use different springs: a slight overshoot out (3 Hz, ζ 0.7), a calm draw back in (2.4 Hz, ζ 0.92); the neck is slower both ways, so it thickens after the panel and lets go last.
- The trigger never moves on screen, but it moves inside the host when the panel opens above or before it; its shape is removed and added again there rather than animated.
- The wrapper writes no style on the host: placement goes to CSS variables on the root, which the host's own CSS reads.
