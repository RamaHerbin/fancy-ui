# SmokedDialog

A modal dialog on a pane of frosted smoked glass. The page dims behind it, and the pane rises from a little below its place on a spring with a slight overshoot; as it lands, its upper rim catches a soft light in the `glow` hue that blooms and fades. The glass reads the dimmed page behind it. An `alert` mode gives the interrupting decision semantics of an alert dialog.

It is part of the smoked-glass family (see [SmokedGlass](../smoked-glass/README.md)) and draws through the same shared WebGL2 engine. Inspired by the dialog of a glass UI kit (credited in the registry).

## Usage

```svelte
<script lang="ts">
	import {
		SmokedDialog,
		SmokedDialogTrigger,
		SmokedDialogContent,
		SmokedDialogTitle,
		SmokedDialogDescription,
		SmokedDialogClose,
	} from "fancy-ui-svelte";

	let open = $state(false);

	function copyLink() {
		navigator.clipboard.writeText(location.href);
	}
</script>

<SmokedDialog bind:open>
	<SmokedDialogTrigger>Share the board</SmokedDialogTrigger>
	<SmokedDialogContent>
		<SmokedDialogTitle>Share “Night shift”</SmokedDialogTitle>
		<SmokedDialogDescription>Anyone with the link can view the board.</SmokedDialogDescription>
		<div class="flex justify-end gap-2">
			<SmokedDialogClose size="sm">Not now</SmokedDialogClose>
			<SmokedDialogClose size="sm" glow="cyan" onclick={copyLink}>Copy link</SmokedDialogClose>
		</div>
	</SmokedDialogContent>
</SmokedDialog>
```

## Parts and props

**SmokedDialog** (no element of its own)

| Prop           | Type                      | Default | Description                                                                                   |
| -------------- | ------------------------- | ------- | --------------------------------------------------------------------------------------------- |
| `open`         | `boolean`                 | `false` | Bindable                                                                                      |
| `onOpenChange` | `(open: boolean) => void` | —       | Every change from inside: the trigger, a Close, Escape, an outside press                      |
| `alert`        | `boolean`                 | `false` | `role="alertdialog"`; an outside press never closes it, Escape does; focus on the safe action |
| `dismissible`  | `boolean`                 | `true`  | Escape and an outside press close the dialog. Ignored with `alert`                            |

**SmokedDialogContent** (portalled to `<body>` while open)

| Prop           | Type                         | Default    | Description                                                                                |
| -------------- | ---------------------------- | ---------- | ------------------------------------------------------------------------------------------ |
| `initialFocus` | `HTMLElement \| null`        | `null`     | Focused on open. Default: the first focusable element (alert: the least destructive Close) |
| `glow`         | `string`                     | `"violet"` | Colour of the light the rim catches on landing                                             |
| `backdrop`     | `GlassBackdrop`              | `"page"`   | What the glass reads; `"none"` is flat smoke                                               |
| `tone`         | `"auto" \| "night" \| "day"` | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass                   |
| `class`        | `string`                     | `""`       | Classes on the glass pane (width, radius; default `max-w-md`, `rounded-[28px]`)            |
| `ref`          | `HTMLDivElement`             | —          | Bindable dialog element                                                                    |

Other attributes go to the dialog element.

**SmokedDialogTrigger** and **SmokedDialogClose** are [SmokedButton](../smoked-button/README.md)s (all its props but `href`; `ref` is the button). A Close closes after its own `onclick`, unless that handler calls `event.preventDefault()`. `destructive` on a Close makes it glow rose and, in an alert dialog, keeps the first focus off it.

**SmokedDialogTitle** (`<h2>`) and **SmokedDialogDescription** (`<p>`) name and describe the dialog; each takes `class` and native attributes.

## Markup and state

```html
<button aria-haspopup="dialog" aria-expanded="true" aria-controls="…-content">…</button>
<!-- in <body> -->
<div class="fancy-smoked-dialog-scrim" data-state="open" aria-hidden="true"></div>
<div
	id="…-content"
	role="dialog"
	aria-modal="true"
	aria-labelledby="…-title"
	aria-describedby="…-description"
	tabindex="-1"
	data-state="open"
>
	<div class="fancy-smoked-dialog" data-glass-host data-glass="on">
		<canvas aria-hidden="true" data-glass-canvas></canvas>
		<div class="fancy-smoked-dialog-inner">
			<h2 id="…-title">…</h2>
			<p id="…-description">…</p>
			<button data-smoked-dialog-close>…</button>
			<button data-smoked-dialog-close data-destructive>…</button>
		</div>
	</div>
</div>
```

- `aria-labelledby` / `aria-describedby` are set only while a Title / Description is mounted.
- While leaving, both layers carry `data-state="closing"` and the dialog is `inert`.

## Behaviour

- Focus is trapped in the dialog, the page does not scroll, and focus returns to the trigger the moment the dialog starts to close (or to the trigger if what had focus is gone).
- Escape and an outside press close it when `dismissible`; an alert closes on Escape only (Escape is the safe choice). A Close always closes.
- Nested layers (a SmokedSelect list inside the dialog, a popover) take Escape first.

## Motion

- Rise: a spring of 2.1 Hz, damping 0.66, from 28 px below at scale 0.96, carried by a CSS `linear()` easing sampled from the spring (742 ms; it first reaches its place at 232 ms and overshoots slightly). Where `linear()` is not supported, a fixed overshooting curve over 600 ms. Opacity fades in over 300 ms.
- Landing: at the first arrival the rim is lit from the upper left (where the key light comes from), held 280 ms, then fades on the engine's own release spring. It is timed on animation frames with the same clamped step as the glass.
- Exit: 200 ms, sinking 10 px to scale 0.98 while fading. The scrim fades in over 300 ms and out over 200 ms.
- The glass reads the page again once the pane has landed.
- With `prefers-reduced-motion: reduce` there is no rise, no landing light and no fade: the pane and the scrim appear and leave at once.

## Fallback and forced colours

- Before the first frame and without WebGL2 the pane is CSS glass (a dark fill with a 24 px backdrop blur and an ivory inner line).
- In forced-colours mode the canvas is hidden and the pane uses `Canvas` / `CanvasText` with a border.

## Notes

- The body scrolls inside the pane (`max-height: 100dvh − 2rem`), so a SmokedSelect list in a dialog is clipped by it: give it room or prefer a short option list.
- One view, one body shape on the pane. The engine writes only the inner element's transform and `data-glass`; the rise animates the dialog element, which is not the glass host.
