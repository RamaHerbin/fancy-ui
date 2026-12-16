# SmokedSearch

A search field in smoked night glass that grows into its results. When the query matches, the results panel pours out of the field: field and panel are two glass bodies of one view joined by a smooth union, so they read as one piece of glass with a liquid neck. When nothing matches the panel retracts into the field. The active result is a raised glass lens that slides between rows.

It is part of the smoked-glass family (see [SmokedGlass](../smoked-glass/README.md)) and draws through the same shared WebGL2 engine. Inspired by the search field of a glass UI kit (credited in the registry).

## Usage

```svelte
<script lang="ts">
	import { SmokedSearch } from "fancy-ui-svelte";

	const cities = [
		{ value: "lisbon", label: "Lisbon", description: "Portugal" },
		{ value: "oslo", label: "Oslo", description: "Norway" },
	];
	let query = $state("");
	let value = $state<string>();
</script>

<SmokedSearch items={cities} bind:query bind:value label="Find a city" />
```

For a remote search, keep `items` set to the latest results, pass `filter={() => true}`, `loading` while a request is in flight and `debounceMs` to wait for typing to pause (see the Remote Results example).

## Props

| Prop          | Type                                                 | Default        | Description                                                                 |
| ------------- | ---------------------------------------------------- | -------------- | --------------------------------------------------------------------------- |
| `items`       | `SmokedSearchItem[]`                                 | `[]`           | `{ value, label, description?, disabled? }`                                 |
| `query`       | `string`                                             | `""`           | The text in the field. Bindable                                             |
| `value`       | `string`                                             | `undefined`    | Value of the last item picked. Bindable                                     |
| `onSelect`    | `(item: SmokedSearchItem) => void`                   | —              | Enter on the active row, or a click                                         |
| `filter`      | `(item: SmokedSearchItem, query: string) => boolean` | label contains | Applied to a non-blank query                                                |
| `placeholder` | `string`                                             | `"Search"`     |                                                                             |
| `emptyText`   | `string`                                             | `"No results"` | Shown in the field and announced when a query matches nothing               |
| `loading`     | `boolean`                                            | `false`        | A quiet pulse in the field, `aria-busy` on the field and the list           |
| `debounceMs`  | `number`                                             | `0`            | Delay before typing filters the results                                     |
| `glow`        | `string`                                             | `"violet"`     | Press-light colour (a press on the panel lights it)                         |
| `backdrop`    | `GlassBackdrop`                                      | `"none"`       | What the glass shows through, as for SmokedGlass                            |
| `tone`        | `"auto" \| "night" \| "day"`                         | `"auto"`       | Night or day glass, or picked from what is behind it; as for SmokedGlass    |
| `label`       | `string`                                             | —              | Accessible name of the field and the list                                   |
| `name`        | `string`                                             | —              | Native name of the text field: the query is submitted                       |
| `id`          | `string`                                             | generated      | Id of the text field                                                        |
| `disabled`    | `boolean`                                            | `false`        |                                                                             |
| `class`       | `string`                                             | `""`           | Classes on the root, which reserves the field's height (set the width here) |
| `ref`         | `HTMLInputElement`                                   | —              | Bindable native input                                                       |

Other attributes and listeners go to the input.

## Markup and state

```html
<div class="fancy-smoked-search" data-state="open">
	<div data-glass-host data-side="bottom" data-mounted data-glass="on">
		<canvas aria-hidden="true" data-glass-canvas></canvas>
		<div>
			<!-- the field -->
			<input
				role="combobox"
				aria-expanded="true"
				aria-haspopup="listbox"
				aria-autocomplete="list"
				aria-controls="…-list"
				aria-activedescendant="…-option-0"
			/>
		</div>
		<div id="…-list" role="listbox" data-state="open">
			<div id="…-option-0" role="option" aria-selected="true" data-active data-selected>…</div>
		</div>
	</div>
	<div role="status" aria-live="polite">4 results</div>
</div>
```

- `data-side` is `bottom` or `top` (chosen once per opening). The list stays mounted with `data-state="closing"` while the glass retracts, then leaves.
- `aria-selected` marks the active row (the one Enter picks), as the combobox pattern expects; `data-selected` marks the row whose value is `value`. Its ivory dot is decoration only and is not announced: a pick puts the item's label in the field, which is where assistive technology reads it. If the picked item must stay announced while browsing, say so in the item's `label` or `description`.

## Keyboard

- Typing filters; the panel opens on the first match. No row is active until an arrow key moves to one, so Enter right after typing submits the form instead of picking a row.
- ArrowDown / ArrowUp move the active row, wrapping and skipping disabled rows; on a closed field they open it (a blank query shows every item).
- Home / End jump to the first / last row while a row is active; otherwise they move the caret.
- Enter picks the active row: `value` and the query take the item, `onSelect` fires, the panel retracts.
- Escape closes the panel; a second Escape empties the field.
- Focus never leaves the input (`aria-activedescendant`); leaving the field closes the panel.

## Stacking: the panel is not portalled

The panel must stay inside the glass view's host to be one piece of glass with the field, so it is rendered in place, absolutely positioned over what follows (the root reserves only the field's height) with `z-index: 40` while open. Consequences:

- An ancestor with `overflow: hidden` (or `clip`, or a scroll container) clips the panel. Leave room for it, or let it overflow.
- It paints within the stacking context of the root's ancestors: a later sibling that creates a higher stacking context paints over it. Raise the root's own `z-index` (or an ancestor's) if needed.
- The side is chosen from the viewport only: it opens above when there is no room below (maximum height 320 px).

## Fallback, reduced motion, forced colours

- Before the first frame, during SSR and without WebGL2, field and panel are CSS glass and the active row a CSS pill.
- With `prefers-reduced-motion: reduce` the panel appears and leaves at once and the lens jumps between rows.
- In forced-colours mode the canvas is hidden; the active row uses `Highlight`.

## Implementation notes

- One view, up to three shapes: a `body` for the field, a `body` for the panel (joined by the engine's smooth union across the 8 px gap) and a `lens` for the active row.
- Geometry lives in `smoked-search-core.ts` (pure, unit-tested): the panel height from the results (40 px rows, 56 px with a description, 6 px padding, capped at 320 px), the side, the field and panel boxes (a closed panel is a sliver centred in the field, which the union hides, and the layout spring pours it out), and the lens box clamped to the scrolled panel.
- When the panel opens above, the field moves inside the host (not on screen): its shape is removed and added again at its new place rather than animated.
- The panel is mounted for 340 ms after it closes so the glass can retract; its rows fade out at once.
