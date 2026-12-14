# SmokedAccordion

Smoked-glass tiles that part to open one. Closed items sit joined as one slab of glass with a hairline between them; when an item opens, the slab parts around it: the open tile stands alone with a gap on both sides, reaches a little past its height and settles, and the neighbours slide to their new places with their glass.

Part of the smoked-glass family ([SmokedGlass](../smoked-glass/README.md), [SmokedGroup](../smoked-group/README.md)).

## Usage

```svelte
<script lang="ts">
	import {
		SmokedAccordion,
		SmokedAccordionItem,
		SmokedAccordionTrigger,
		SmokedAccordionContent,
	} from "fancy-ui-svelte";
</script>

<SmokedAccordion type="single" collapsible value="shipping" class="max-w-md">
	<SmokedAccordionItem value="orders">
		<SmokedAccordionTrigger>Orders</SmokedAccordionTrigger>
		<SmokedAccordionContent>Every order, its status and its invoice.</SmokedAccordionContent>
	</SmokedAccordionItem>
	<SmokedAccordionItem value="shipping">
		<SmokedAccordionTrigger>Shipping</SmokedAccordionTrigger>
		<SmokedAccordionContent>Parcels leave within two working days.</SmokedAccordionContent>
	</SmokedAccordionItem>
</SmokedAccordion>
```

Tiles take the root's corner radius (`rounded-[18px]` by default; pass a `rounded-*` class for another). Do not put `overflow: hidden` on a tight parent: the shadow is drawn up to 24 px outside the accordion.

## Props

### SmokedAccordion

| Prop            | Type                         | Default    | Description                                                                                     |
| --------------- | ---------------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| `type`          | `"single" \| "multiple"`     | `"single"` | One item open at a time, or any number                                                          |
| `value`         | `string \| string[]`         | —          | Bindable. A string for `single` (`""` when none is open), a string array for `multiple`         |
| `onValueChange` | `(value) => void`            | —          | Called with the new value each time an item opens or closes                                     |
| `collapsible`   | `boolean`                    | `false`    | With `single`, lets the open item close again                                                   |
| `disabled`      | `boolean`                    | `false`    | Disables every item                                                                             |
| `headingLevel`  | `1 \| 2 \| 3 \| 4 \| 5 \| 6` | `3`        | Level of the heading that wraps each trigger                                                    |
| `glow`          | `string`                     | `"violet"` | Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or `#rgb` / `#rrggbb` |
| `backdrop`      | `SmokedGlassBackdrop`        | `"none"`   | What the glass shows through; same values as SmokedGlass                                        |
| `tone`          | `"auto" \| "night" \| "day"` | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass                        |
| `class`         | `string`                     | `""`       | Additional classes on the root; set the tile radius here                                        |
| `ref`           | `HTMLDivElement`             | —          | Bindable root element                                                                           |
| `children`      | `Snippet`                    | —          | The `SmokedAccordionItem`s                                                                      |

### SmokedAccordionItem

| Prop       | Type             | Default | Description                                                   |
| ---------- | ---------------- | ------- | ------------------------------------------------------------- |
| `value`    | `string`         | —       | Required. What the accordion's `value` holds while it is open |
| `disabled` | `boolean`        | `false` | Disables this item; its trigger is skipped by the arrow keys  |
| `class`    | `string`         | `""`    | Additional classes                                            |
| `ref`      | `HTMLDivElement` | —       | Bindable item element                                         |

### SmokedAccordionTrigger

`class`, `ref` (the `<button>`) and `children` (the label). Other attributes and listeners go to the button; `id`, `type`, `disabled`, `aria-expanded` and `aria-controls` stay the component's. A click handler that calls `preventDefault()` stops the toggle.

### SmokedAccordionContent

`class` (on the inner body, so its padding hides with the region), `ref` (the region) and `children`. Other attributes and listeners go to the region.

## Keyboard and semantics

- Each trigger is a `<button>` inside `role="heading"` with `aria-level`, `aria-expanded` and `aria-controls`; each content is `role="region"` labelled by its trigger.
- Tab reaches every enabled trigger. Up / Down move between enabled triggers and wrap; Home / End jump to the ends; disabled items are skipped. Enter / Space toggle.
- The open item of a single accordion that is not `collapsible` stays focusable and reports `aria-disabled="true"` rather than turning disabled.
- Closed content stays in the DOM with `hidden="until-found"`: find in page reaches it and opens the item.

## Motion

- The layout is the browser's: an item opens or closes at once in the DOM. Each item then slides from where it was to where it now is (a transform on the item, never on the root), and its glass tile follows on the same spring (3.4 Hz, damping 0.82), so text and glass stay together.
- An opening tile first reaches 6 % of its growth past its height (at most 8 px, into its own gap), held 140 ms, then settles. The content rises and fades in after a beat.
- `prefers-reduced-motion: reduce`: no slide, no overshoot, the glass lands in one frame; the content appears without its rise.

## Markup

```html
<div class="fancy-smoked-accordion …" data-smoked-accordion data-glass-host data-glass="on">
	<canvas aria-hidden="true" data-glass-canvas></canvas>
	<div data-smoked-accordion-item data-state="open">
		<div role="heading" aria-level="3">
			<button
				type="button"
				id="…"
				aria-expanded="true"
				aria-controls="…"
				data-smoked-accordion-trigger
				data-state="open"
			>
				…
			</button>
		</div>
		<div role="region" id="…" aria-labelledby="…" data-state="open">
			<div class="fancy-smoked-accordion-body">…</div>
		</div>
	</div>
	…
</div>
```

## Limits

- Up to 8 items share the glass (the engine's shape cap per view). Items past the eighth render with a CSS tile of their own (`data-glass-overflow`), and a warning is logged in development. The accordion is not split into several views.
- Items are stacked vertically only; there is no horizontal orientation.
- No hover swell: one tile swelling inside a joined slab would step out of it. Hover shows as a soft wash inside the trigger instead.
- Closing is not delayed: the content hides at once and the tile shrinks around the trigger.

## Fallback, forced colours

Before the first frame, during SSR and without WebGL2, each run of closed items is a CSS slab and each open item a CSS tile. In forced-colours mode the canvas is hidden and items take system colours. The focus ring is on each trigger (an ivory line inside its edge), never drawn in the canvas.

## Implementation notes

- One view for the whole accordion with a hard union (`union: 0`); each item gets one body shape that listens on its trigger. Tile rects come from layout offsets; an edge joined to a closed neighbour is pushed into it by the corner radius (`smokedAccordionTiles` in `smoked-accordion-core.ts`), so the slab has a straight, invisible joint.
- The gap is real layout: an open item gets a 10 px block margin (`SMOKED_ACCORDION_GAP`), so the page around the accordion moves exactly as the glass does.
- The slide is a per-item spring with the same frequency and damping as the engine's layout spring, started in the same frame, which keeps the text on its glass without reading the engine's state.
