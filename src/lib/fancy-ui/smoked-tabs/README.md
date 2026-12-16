# SmokedTabs

A segmented control in smoked night glass. The selection is a raised glass lens with its own ivory rim; picking another option slides the lens there with a slight overshoot, and it stays clamped inside the track (an overshoot past an end squashes against it). A press lights the glass from the press point in a house hue; a keyboard selection lights the lens from the new option's centre.

It is part of the smoked-glass family (see [SmokedGlass](../smoked-glass/README.md)) and draws through the same shared WebGL2 engine.

## Usage

```svelte
<script lang="ts">
	import { SmokedTabs } from "fancy-ui-svelte";

	let value = $state("week");
</script>

<SmokedTabs
	bind:value
	label="Range"
	options={[
		{ value: "day", label: "Day" },
		{ value: "week", label: "Week" },
		{ value: "month", label: "Month" },
	]}
/>
```

### Pairing with content

SmokedTabs is a selector only: it renders no panels. To make it a full tabs widget, give each option an `id` (written on the tab) and a `controls` id (written to `aria-controls`), and render the panels yourself:

```svelte
<SmokedTabs
	bind:value
	label="Trip"
	options={[
		{ value: "overview", label: "Overview", id: "tab-overview", controls: "panel-overview" },
		{ value: "route", label: "Route", id: "tab-route", controls: "panel-route" },
	]}
/>

<div
	id="panel-overview"
	role="tabpanel"
	aria-labelledby="tab-overview"
	tabindex="0"
	hidden={value !== "overview"}
>
	…
</div>
<div
	id="panel-route"
	role="tabpanel"
	aria-labelledby="tab-route"
	tabindex="0"
	hidden={value !== "route"}
>
	…
</div>
```

Without `controls`, use it as a filter or a view switch and leave `id` / `controls` out.

## Props

| Prop            | Type                         | Default       | Description                                                                                       |
| --------------- | ---------------------------- | ------------- | ------------------------------------------------------------------------------------------------- |
| `value`         | `string`                     | `undefined`   | The selected option's value. Bindable. A value no option holds means no selection and no lens     |
| `options`       | `SmokedTabsOption[]`         | `[]`          | `{ value, label, disabled?, id?, controls? }`, in order                                           |
| `onValueChange` | `(value: string) => void`    | —             | Called whenever the selection changes                                                             |
| `activation`    | `"automatic" \| "manual"`    | `"automatic"` | `automatic`: arrows select as they move focus. `manual`: arrows move focus, Enter / Space selects |
| `label`         | `string`                     | —             | Accessible name of the tablist                                                                    |
| `glow`          | `string`                     | `"violet"`    | Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or `#rgb` / `#rrggbb`   |
| `backdrop`      | `GlassBackdrop`              | `"none"`      | What the glass shows through, as for SmokedGlass                                                  |
| `tone`          | `"auto" \| "night" \| "day"` | `"auto"`      | Night or day glass, or picked from what is behind it; as for SmokedGlass                          |
| `class`         | `string`                     | `""`          | Classes on the tablist; set the corner radius here (`rounded-*`, read once on mount)              |
| `ref`           | `HTMLDivElement`             | —             | Bindable tablist element                                                                          |

Other attributes go to the tablist.

## Markup and state

```html
<div
	role="tablist"
	aria-label="…"
	aria-orientation="horizontal"
	data-glass-host
	data-activation="automatic"
	data-glass="on"
>
	<canvas aria-hidden="true" data-glass-canvas></canvas>
	<button
		type="button"
		role="tab"
		aria-selected="true"
		tabindex="0"
		data-state="active"
		data-value="day"
	>
		Day
	</button>
	<button
		type="button"
		role="tab"
		aria-selected="false"
		tabindex="-1"
		data-state="inactive"
		data-value="week"
	>
		Week
	</button>
</div>
```

`data-glass="on"` is set by the engine after its first frame.

## Keyboard

- Tab enters the list on the selected option (or the first enabled one) and leaves it: one tab stop (roving `tabindex`).
- ArrowLeft / ArrowRight move between options, wrapping and skipping disabled ones; they are mirrored in a right-to-left page.
- Home / End go to the first / last enabled option.
- With `activation="manual"`, Enter or Space selects the focused option.

The focus ring is drawn on the real tab, never in the canvas.

## Fallback, reduced motion, forced colours

- Before the first frame, during SSR and without WebGL2, the track is a CSS glass and the selected option gets a CSS pill. The lens does not slide in that mode.
- With `prefers-reduced-motion: reduce` the lens jumps to the new option; one frame is drawn per change.
- In forced-colours mode the canvas is hidden; the selected tab uses `Highlight`.

## Implementation notes

- One canvas and one engine view per tablist: a `body` shape for the track and a `lens` shape for the selection. The lens target is the selected tab's box from `offsetLeft` / `offsetTop` / size, clamped inside the track by `smokedTabsLensRect` (`smoked-tabs-core.ts`, pure and unit-tested). Keep the tablist without a border: offsets are measured from its padding edge.
- The slide is the engine's layout spring on the lens (3.6 Hz, damping 0.68). A `ResizeObserver` on the tablist and each tab re-measures the lens when labels or fonts change.
- Keyboard logic (`smokedTabsMove`, `smokedTabsTabStop`) lives in the core, so the three framework versions share it.
