# MoltenButton

A glossy pill of liquid chrome. At rest it is a calm capsule with a soft specular band and a bright rim. Under the pointer, or on keyboard focus, ribbons of the same liquid erupt from the body and orbit it while the body wobbles and leans toward the pointer; when the pointer leaves, they melt back into the capsule. A press squashes it, and Space or Enter presses it from the centre.

It is the button of the Molten family and draws with the shared Molten engine, so a page of molten controls uses one WebGL2 context.

## Usage

```svelte
<script lang="ts">
	import { MoltenButton } from "fancy-ui-svelte";

	let saving = $state(false);
</script>

<MoltenButton onclick={() => (saving = true)} loading={saving}>Save draft</MoltenButton>
<MoltenButton href="/guide" hue={200} reflection>Read the guide</MoltenButton>
<MoltenButton hue={null} theme="light">Follows the light theme's hue</MoltenButton>
```

The liquid is drawn outside the button: the ribbons reach about one button height above and below it and a little past each end, and `reflection` adds a faint mirror under it. Leave room around it, and do not put `overflow: hidden` on a tight parent.

## Props

| Prop         | Type                                     | Default  | Description                                                                                                 |
| ------------ | ---------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------- |
| `size`       | `"sm" \| "md" \| "lg"`                   | `"md"`   | Height (36 / 44 / 56 px), padding and type size                                                             |
| `hue`        | `number \| null`                         | `318`    | Liquid hue in degrees; the thin-film colour shifts around it. `null` lets the theme pick (magenta / yellow) |
| `ribbons`    | `boolean`                                | `true`   | Ribbons erupt and orbit the body on hover and keyboard focus                                                |
| `reflection` | `boolean`                                | `false`  | A faint blurred reflection under the button                                                                 |
| `theme`      | `"auto" \| "dark" \| "light"`            | `"auto"` | The page the button sits on; `auto` reads it from the page and follows changes                              |
| `href`       | `string`                                 | —        | Render an `<a>` instead of a `<button>`                                                                     |
| `loading`    | `boolean`                                | `false`  | `aria-busy`, a spinner over the label, clicks refused; the button keeps focus                               |
| `disabled`   | `boolean`                                | `false`  | Native `disabled` on a button; on a link, `href` is dropped and it leaves the tab order                     |
| `class`      | `string`                                 | `""`     | Additional classes                                                                                          |
| `ref`        | `HTMLButtonElement \| HTMLAnchorElement` | —        | Bindable rendered element                                                                                   |
| `children`   | `Snippet`                                | —        | The label                                                                                                   |

Other attributes and listeners go to the rendered element; your pointer, key, focus and click handlers still run. `type` defaults to `"button"`.

`theme: "auto"` reads, in order, a computed `color-scheme` that names only one scheme, a `dark` class on the root element, then the system preference, and follows changes to all three. Each Molten control reads `theme: "auto"` its own way: MoltenButton from `color-scheme`, then a root `dark` class, then the system; MoltenSwitch from the first opaque background behind it; MoltenSlider from the root's `dark`/`light` class or `data-theme`, then the system. They agree on pages that set both a root class and a matching background; on a page that only paints a dark background, or a dark section inside a light page, they can disagree. Pass `theme` explicitly when you mix them.

## Markup

```html
<button
	class="fancy-molten-button …"
	type="button"
	style="--molten-hue: 318"
	data-molten-host
	data-molten-theme="dark"
	data-ink="light"
	data-size="md"
	data-molten="on"
>
	<canvas aria-hidden="true" data-molten-canvas></canvas>
	<span class="fancy-molten-button-inner"><span class="fancy-molten-button-label">…</span></span>
</button>
```

`data-pressed`, `data-loading` and `data-disabled` mark those states; `data-ink` is the label ink the hue needs. The engine sizes and places the canvas (it overflows the button) and writes `data-molten="on"` after its first frame; it writes nothing else on the element.

## Accessibility

- A real `<button>` or `<a>`: native focus, Space / Enter, form behaviour. The canvas is `aria-hidden`.
- The label is real DOM above the canvas. Its ink follows the hue: light ink with a soft dark shadow on deep hues (magenta, violet, blue, red), dark ink on bright ones (amber through yellow and green to cyan), whichever pairing gives the label the higher contrast against the body behind it, in the engine's colours and in the CSS fallback alike.
- The focus ring is on the element itself (a line with a halo either side, so it reads on light and dark pages); keyboard focus also raises the ribbons behind it.
- While `loading`, the button stays focusable with `aria-busy="true"` and `aria-disabled="true"`, so focus is not thrown out mid-task.
- With `prefers-reduced-motion: reduce` there are no ribbons and no lean, the press snaps, and each change draws one still frame. The spinner stops turning.
- In forced-colours mode the canvas is hidden and the button takes system button colours.
- On touch, a tap presses the button but does not raise the ribbons (hover would stay stuck).

## Fallback

During SSR, before the first frame, without WebGL2 and under forced colours, the button is a CSS capsule built from `--molten-hue`: a saturated gradient body, a specular band, a bright inner rim and a soft glow. The engine replaces it with `data-molten="on"`, and a lost GPU context brings it back.

## Implementation notes

- `molten-button-core.ts` is pure: size and hue normalisation, theme resolution, label ink, the scene sent to the engine and the keys that press. Every interaction state goes through `buttonScene()` and one diffed `setScene` call.
- The view attaches once per element, with the first scene, in an effect that only tracks the element refs. Props change the scene, never the view.
- `disabled` and `loading` send `ribbons: 0, press: 0`, and a press held when the button turns inert is released.
