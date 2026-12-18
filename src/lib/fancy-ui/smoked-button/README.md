# SmokedButton

A button made of smoked night glass with a thin ivory rim. It swells a little under the pointer and leans a few pixels toward it; a press lights the glass from the press point in a house hue that spreads through its thickness and fades. Space and Enter light it from the centre.

It is the button of the smoked-glass family and draws with the same engine as [SmokedGlass](../smoked-glass/README.md). To join several buttons on one piece of glass, use [SmokedGroup](../smoked-group/README.md).

## Usage

```svelte
<script lang="ts">
	import { SmokedButton } from "fancy-ui-svelte";

	let saving = $state(false);
</script>

<SmokedButton onclick={() => (saving = true)} loading={saving}>Save draft</SmokedButton>
<SmokedButton href="/guide" glow="cyan">Read the guide</SmokedButton>
```

```svelte
<!-- Read a photo that sits behind the button -->
<script lang="ts">
	import { SmokedButton } from "fancy-ui-svelte";

	let photo: HTMLImageElement | undefined = $state();
</script>

<div class="relative">
	<img bind:this={photo} src="/dinner.webp" alt="" class="h-80 w-full object-cover" />
	<SmokedButton backdrop={photo ?? "none"} class="absolute bottom-6 left-6"
		>Book a table</SmokedButton
	>
</div>
```

The button is a pill (`rounded-full`); pass a `rounded-*` class for another radius (read once, on mount). Do not put `overflow: hidden` on a tight parent: the shadow is drawn up to 24 px outside the button.

## Props

| Prop       | Type                                     | Default    | Description                                                                                     |
| ---------- | ---------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| `size`     | `"sm" \| "md" \| "lg"`                   | `"md"`     | Height (36 / 44 / 56 px), padding and type size                                                 |
| `glow`     | `string`                                 | `"violet"` | Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or `#rgb` / `#rrggbb` |
| `pull`     | `boolean`                                | `true`     | Lean toward the pointer while hovered (5 px at most)                                            |
| `backdrop` | `SmokedGlassBackdrop`                    | `"none"`   | What the glass shows through; same values as SmokedGlass                                        |
| `tone`     | `"auto" \| "night" \| "day"`             | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass                        |
| `href`     | `string`                                 | —          | Render an `<a>` instead of a `<button>`                                                         |
| `loading`  | `boolean`                                | `false`    | `aria-busy`, a spinner over the label, clicks refused; the button keeps focus                   |
| `disabled` | `boolean`                                | `false`    | Native `disabled` on a button; on a link, `href` is dropped and it leaves the tab order         |
| `class`    | `string`                                 | `""`       | Additional classes; set the radius here                                                         |
| `ref`      | `HTMLButtonElement \| HTMLAnchorElement` | —          | Bindable rendered element                                                                       |
| `children` | `Snippet`                                | —          | The label                                                                                       |

Other attributes and listeners go to the rendered element. `type` defaults to `"button"`.

## Markup

```html
<button class="fancy-smoked-button …" type="button" data-glass-host data-size="md" data-glass="on">
	<canvas aria-hidden="true" data-glass-canvas></canvas>
	<span class="fancy-smoked-button-inner"><span class="fancy-smoked-button-label">…</span></span>
</button>
```

`data-loading` and `data-disabled` mark those states. The engine writes `data-glass="on"` after its first frame and moves `.fancy-smoked-button-inner` (swell, pull) through its inline `transform`; nothing else is written on the element.

## Accessibility

- A real `<button>` or `<a>`: native focus, Space / Enter, form behaviour.
- The focus ring is on the element itself (an ivory line with a dark halo, so it reads on light and dark pages), never drawn in the canvas.
- While `loading`, the button stays focusable with `aria-busy="true"` and `aria-disabled="true"`, so focus is not thrown out mid-task. Give the label a busy wording if the change matters ("Saving").
- With `prefers-reduced-motion: reduce` the glass snaps (one frame per change) and the spinner stops turning.
- In forced-colours mode the canvas is hidden and the button takes system button colours.

## Fallback

Before the first frame, during SSR and without WebGL2, the button shows a CSS glass (smoke, hairline rim, blur). The engine turns it off with `data-glass="on"`.

## Implementation notes

- One view, one body shape on the button. Hover swell, pull and press are engine behaviours enabled per shape; `loading` and `disabled` turn all three off and settle the glass.
- Clicks while `loading` (and on a disabled link) are cancelled in one handler before your `onclick`.
