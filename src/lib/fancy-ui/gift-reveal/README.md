# GiftReveal

A wrapped box that opens to reveal whatever you put inside it. The box is built from real 3D faces (four walls, a floor, a lid with its own sides, a ribbon around it and a bow on top) and is lit from the upper left. No canvas and no WebGL: CSS 3D transforms, transitions and keyframes only.

Opening plays five overlapping steps:

1. The box squashes and wiggles, as if something inside stirs.
2. The bow loosens, the ribbon on the lid pulls out from under the knot, and the bands down the sides drop off.
3. Once the ribbon is off, the lid lifts, tips back and sails away along an arc, fading as it goes.
4. Light leaks from the seam, then a bright core fills the mouth, the inside walls light up from below, specks of light rise, and a soft glow spills onto the floor and around the box.
5. The content rises out of the mouth (hidden below the rim while it emerges) and settles just above it, while the box sinks back a little.

Closing plays a shorter reverse: the content goes first, the lid returns, the ribbon ties itself back on.

## Usage

```svelte
<script lang="ts">
	import { GiftReveal } from "fancy-ui-svelte";
</script>

<GiftReveal label="Open the gift">
	<div class="bg-card rounded-xl border p-4 shadow-lg">Thank you</div>
</GiftReveal>
```

```svelte
<!-- Driven from outside: the box itself ignores presses -->
<script lang="ts">
	let open = $state(false);
</script>

<GiftReveal bind:open trigger="manual">…</GiftReveal>
<button onclick={() => (open = !open)}>Toggle</button>
```

The root is an `inline-block` of 1.8 × `size` wide and 2.1 × `size` tall. The box sits at the bottom; the content settles in the space above it, centred. Content wider than the root overflows sideways, which is fine, but leave room above the box for it.

## Props

| Prop          | Type                  | Default     | Description                                                             |
| ------------- | --------------------- | ----------- | ----------------------------------------------------------------------- |
| `open`        | `boolean`             | `false`     | Whether the box is open. Bindable                                       |
| `trigger`     | `"click" \| "manual"` | `"click"`   | `click`: the box is a button. `manual`: only `open` opens and closes it |
| `once`        | `boolean`             | `false`     | Once opened, a press cannot close it again (`open` still can)           |
| `color`       | `string`              | `"#26324d"` | Wrapping paper, `#rgb` or `#rrggbb`                                     |
| `ribbonColor` | `string`              | `"#e9d6ad"` | Ribbon and bow, `#rgb` or `#rrggbb`                                     |
| `glowColor`   | `string`              | `"#ffd28a"` | The light that rises out of the box, `#rgb` or `#rrggbb`                |
| `size`        | `number`              | `160`       | Box width in pixels; everything else scales with it                     |
| `speed`       | `number`              | `1`         | Playback speed multiplier: 2 plays twice as fast (clamped to 0.1–10)    |
| `label`       | `string`              | `"Open"`    | Accessible name of the box button                                       |
| `onopen`      | `() => void`          | —           | Called when the box starts to open, whatever opened it                  |
| `onclose`     | `() => void`          | —           | Called when the box starts to close, whatever closed it                 |
| `class`       | `string`              | `""`        | Additional CSS classes on the root                                      |
| `children`    | `Snippet`             | —           | The revealed content                                                    |

Every prop is live. A colour that is not `#rgb` or `#rrggbb` falls back to the default.

## Accessibility

- The box is a real `<button type="button">` with `aria-expanded` and `aria-controls` pointing at the content. Click, tap, Enter and Space all open it. It shows a focus ring when reached by keyboard.
- Until the box opens, the content is `inert` and `aria-hidden`: it cannot be focused or read. Once open, it is a normal part of the page.
- Focus is never moved. After a keyboard user opens the box, focus stays on the box button, and the next Tab lands in the revealed content. Moving focus automatically would be a surprise, and the content may hold nothing focusable.
- With `once` after opening, or with `trigger="manual"`, the button stays in place and focusable but carries `aria-disabled="true"`, since pressing it does nothing.
- The light layers are `aria-hidden`.

## Reduced motion

With `prefers-reduced-motion: reduce` nothing moves or wiggles: the box fades out and the content fades in, in one short step (the `base` motion token, 300 ms). The hover hint and the rising specks of light are off. The preference is read live.

## Implementation notes

- Timing lives in `gift-reveal-core.ts`, a pure, framework-free module shared byte for byte by the Svelte, React and Vue versions. It defines each step's start and length (built from the motion tokens), the total, and the CSS custom properties the root carries. `speed` divides every number.
- Both directions are written on the root at once (`--gr-o-*` for opening, `--gr-c-*` for closing), because a CSS transition takes its timing from the state it is moving to.
- One-shot keyframes (the wiggle, the flare, the specks of light) only run after the state has actually changed. A box that mounts already open shows its open state without replaying the opening.
- Nothing that holds 3D children gets `opacity` or `filter`, which would flatten the 3D scene. Fades are applied to individual faces or to the 2D wrapper around the scene.
- The box, lid and ribbon are real 3D, seen through one fixed camera, so the box looks the same at every `size`. The bow, the light and the content are flat layers placed where that camera puts the lid and the mouth. Chrome draws rounded shapes inside a 3D scene without smoothing; as flat layers they stay crisp.
- Lighter and darker shades of each colour come from `color-mix(in oklab, …)`, which current browsers support.
- On hover or keyboard focus while closed, the lid gives a small hop and a sheen crosses the paper, as a hint that the box can be opened.
