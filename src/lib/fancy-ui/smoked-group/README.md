# SmokedGroup

Buttons joined on one piece of smoked glass. The members share a single glass body with straight joints and no seam; it swells as a whole under the pointer, and a press lights the pressed button, then the light runs across the others, one after the other.

Part of the smoked-glass family ([SmokedGlass](../smoked-glass/README.md), [SmokedButton](../smoked-button/README.md)).

## Usage

```svelte
<script lang="ts">
	import { SmokedGroup, SmokedGroupItem } from "fancy-ui-svelte";
</script>

<SmokedGroup label="Playback">
	<SmokedGroupItem onclick={previous}>Previous</SmokedGroupItem>
	<SmokedGroupItem onclick={play}>Play</SmokedGroupItem>
	<SmokedGroupItem onclick={next}>Next</SmokedGroupItem>
</SmokedGroup>

<!-- One tab stop, arrow keys between the items -->
<SmokedGroup toolbar label="Text formatting" size="sm">
	<SmokedGroupItem aria-label="Bold">B</SmokedGroupItem>
	<SmokedGroupItem aria-label="Italic">I</SmokedGroupItem>
	<SmokedGroupItem aria-label="Link" disabled>Link</SmokedGroupItem>
</SmokedGroup>
```

A horizontal group is a pill (`rounded-full`), a vertical one `rounded-[22px]`; pass a `rounded-*` class for another radius (read again whenever `orientation` or `class` changes). Do not put `overflow: hidden` on a tight parent: the shadow is drawn up to 24 px outside the group.

## Props

### SmokedGroup

| Prop          | Type                         | Default        | Description                                                                                     |
| ------------- | ---------------------------- | -------------- | ----------------------------------------------------------------------------------------------- |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Stacking axis of the items                                                                      |
| `label`       | `string`                     | —              | Accessible name, as `aria-label`                                                                |
| `toolbar`     | `boolean`                    | `false`        | `role="toolbar"` with one tab stop and arrow keys (see Keyboard)                                |
| `size`        | `"sm" \| "md" \| "lg"`       | `"md"`         | Height (36 / 44 / 56 px), padding and type size of every item                                   |
| `glow`        | `string`                     | `"violet"`     | Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or `#rgb` / `#rrggbb` |
| `backdrop`    | `SmokedGlassBackdrop`        | `"none"`       | What the glass shows through; same values as SmokedGlass                                        |
| `tone`        | `"auto" \| "night" \| "day"` | `"auto"`       | Night or day glass, or picked from what is behind it; as for SmokedGlass                        |
| `class`       | `string`                     | `""`           | Additional classes on the root; set the radius here                                             |
| `ref`         | `HTMLDivElement`             | —              | Bindable root element                                                                           |
| `children`    | `Snippet`                    | —              | The `SmokedGroupItem`s                                                                          |

Other attributes and listeners go to the root.

### SmokedGroupItem

| Prop       | Type                | Default | Description                                   |
| ---------- | ------------------- | ------- | --------------------------------------------- |
| `disabled` | `boolean`           | `false` | Disables the item; it stays part of the glass |
| `class`    | `string`            | `""`    | Additional classes                            |
| `ref`      | `HTMLButtonElement` | —       | Bindable `<button>`                           |
| `children` | `Snippet`           | —       | The label or icon                             |

Other attributes and listeners go to the `<button>` (`type="button"` by default). In toolbar mode the group owns `tabindex`.

## Keyboard

- Default (`role="group"`): every enabled item is its own tab stop, exactly like a plain button group.
- `toolbar`: `role="toolbar"` and `aria-orientation`. One item holds the tab stop (the last one focused, else the first enabled one). The arrows along the orientation (Left / Right, or Up / Down when vertical) move between enabled items and wrap; Home and End jump to the ends; disabled items are skipped. In a right-to-left page Left and Right swap.
- Space / Enter press the focused item and light the glass from its centre.

## Markup

```html
<div
	class="fancy-smoked-group …"
	role="group"
	aria-label="…"
	data-orientation="horizontal"
	data-size="md"
	data-glass-host
	data-glass="on"
>
	<canvas aria-hidden="true" data-glass-canvas></canvas>
	<div class="fancy-smoked-group-inner …">
		<button type="button" data-smoked-group-item>…</button>
		…
	</div>
</div>
```

## Limits

- Up to 8 items share the glass (the engine's shape cap per view). Items past the eighth render with a CSS glass of their own (`data-glass-overflow`), and a warning is logged in development.
- Items should touch (no gap): the body is built from their boxes, and a gap would show as a joint.
- The press light travels only while motion is allowed; with `prefers-reduced-motion: reduce` the pressed item lights alone, in one frame.
- No pointer pull on the items: the body swells as a whole.

## Fallback, forced colours

Before the first frame, during SSR and without WebGL2, the group shows a CSS glass. In forced-colours mode the canvas is hidden and the items take system button colours. The focus ring is on each item (an ivory line inside its edge), never drawn in the canvas.

## Implementation notes

- The group owns one canvas and one view; each item registers through context and gets one body shape. Item boxes come from layout offsets (not `getBoundingClientRect`, so the swell transform never feeds back), and each inner edge is pushed into its neighbour by the corner radius (`memberRects` in `smoked-group-core.ts`). The view uses a hard union (`union: 0`): a smooth union swells wherever two edges line up, which shows as a bump at every joint.
- Members are laid out in visual order along the axis (`visualOrder`), not DOM order, so a right-to-left row, CSS `order` and a keyed reorder all join the right neighbours. The joint hairline uses `inset-inline-start`.
- The press light: the engine lights the pressed item; the group then lights each other item at its edge nearest the press, 70 ms per item crossed, held 90 ms each (`travelPlan`).
- Hover: the group listens on its root and swells every shape together.
