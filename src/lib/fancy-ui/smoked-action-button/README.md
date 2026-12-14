# SmokedActionButton

A smoked-glass button for an action that takes a moment. Activate it and its trailing icon leaves the body as a droplet of glass: the body bulges, a neck forms, thins and lets go, and the droplet hovers beside the button, lit softly, while the action runs. When the action settles the droplet flows back, the neck forms again and it melts into the body; then the outcome shows (a label swap, a light in green or amber, an announcement) and the button returns to idle.

It belongs to the smoked-glass family and draws with the same engine as [SmokedButton](../smoked-button/README.md).

## Usage

```svelte
<script lang="ts">
	import { SmokedActionButton } from "fancy-ui-svelte";

	async function publish() {
		await fetch("/api/publish", { method: "POST" });
	}
</script>

<SmokedActionButton onAction={publish} pendingLabel="Publishing" successLabel="Published">
	Publish
</SmokedActionButton>
```

```svelte
<!-- Your own icon becomes the droplet -->
<SmokedActionButton onAction={send} pendingLabel="Sending" successLabel="Sent">
	Send invite
	{#snippet icon()}<SendIcon />{/snippet}
</SmokedActionButton>
```

`onAction` may return a promise: resolve shows `successLabel`, reject (or a throw) shows `errorLabel`. Anything else counts as done at once. A rejected promise never leaves the button pending.

The droplet docks beside the button in a room the component reserves (28 / 33 / 40 px for `sm` / `md` / `lg`) without moving the layout: keep that much free space after the button. In a right-to-left page it leaves from the left and the default arrow (`.fancy-smoked-action-arrow`) is mirrored; a custom `icon` is drawn as given.

## Props

| Prop           | Type                         | Default    | Description                                                                       |
| -------------- | ---------------------------- | ---------- | --------------------------------------------------------------------------------- |
| `onAction`     | `() => unknown`              | —          | The action; a returned promise keeps the button busy until it settles             |
| `pendingLabel` | `string`                     | —          | Shown and announced while the action runs; unset keeps the label                  |
| `successLabel` | `string`                     | `"Done"`   | Shown and announced after it resolves                                             |
| `errorLabel`   | `string`                     | `"Failed"` | Shown and announced (assertively) after it rejects                                |
| `resetAfter`   | `number`                     | `1800`     | How long the outcome shows before returning to idle, ms                           |
| `glow`         | `string`                     | `"violet"` | Light colour (house hue or `#hex`); the outcome answers in green or amber         |
| `tone`         | `"auto" \| "night" \| "day"` | `"auto"`   | Night or day glass, or picked from what is behind it; as for SmokedGlass          |
| `size`         | `"sm" \| "md" \| "lg"`       | `"md"`     | Height (36 / 44 / 56 px), padding and type size                                   |
| `disabled`     | `boolean`                    | `false`    | Native disabled                                                                   |
| `icon`         | `Snippet`                    | an arrow   | The trailing icon that leaves as the droplet (decorative)                         |
| `class`        | `string`                     | `""`       | Classes on the outer element (margins, width)                                     |
| `ref`          | `HTMLButtonElement`          | —          | Bindable rendered button                                                          |
| `children`     | `Snippet`                    | —          | The label                                                                         |
| `onclick`      | `(event) => void`            | —          | Fires on an activation that starts the action, after `onAction`; never while busy |

Other attributes and listeners go to the `<button>`; `type` defaults to `"button"`.

## Markup

```html
<span
	class="fancy-smoked-action …"
	data-glass-host
	data-size="md"
	data-state="idle"
	data-glass="on"
>
	<canvas aria-hidden="true" data-glass-canvas></canvas>
	<span class="fancy-smoked-action-inner">
		<button type="button" data-state="idle" class="fancy-smoked-action-button …">
			<span class="fancy-smoked-action-labels">
				<span data-cell="label">…</span>
				<span data-cell="pending" aria-hidden="true">…</span>
				<span data-cell="success" aria-hidden="true">…</span>
				<span data-cell="error" aria-hidden="true">…</span>
			</span>
			<span class="fancy-smoked-action-icon" aria-hidden="true">…</span>
		</button>
	</span>
	<span class="fancy-smoked-action-status" role="status" aria-live="polite"></span>
</span>
```

`data-state` is `idle`, `pending`, `settling` (the droplet is melting back), `success` or `error`. All labels share one grid cell, so the button is as wide as the widest and never changes width. The engine writes `data-glass="on"` on the outer element and the swell transform on `.fancy-smoked-action-inner`; the component writes the droplet's travel on `.fancy-smoked-action-icon`.

## Accessibility

- A real `<button>`. While busy (`pending` and `settling`) it has `aria-busy="true"`, keeps focus and stays focusable, and ignores clicks and Enter / Space: nothing is queued.
- The accessible name is the visible label of the current state. A `role="status"` region outside the button announces the pending label (when given), then the outcome; the error is announced assertively.
- The focus ring is on the button (an ivory line with a dark halo, kept on the CSS fallback too), never in the canvas.
- With `prefers-reduced-motion: reduce` there is no droplet: the glass holds a still light while the action runs, and the outcome swaps in at once.
- In forced-colours mode the canvas is hidden, the button takes system button colours, and there is no droplet: the icon stays in the button.

## Fallback

During SSR, before the first frame and without WebGL2 the button shows a CSS glass. There is no droplet: the icon dims (and breathes, unless reduced motion is set) while the action runs; labels and announcements are the same.

## Implementation notes

- One view on the outer element. The button is the body shape; the droplet is a second body shape added on activation and removed once it has melted back. The neck is the engine's smooth union: the wrapper animates the view's union radius, wide while the droplet is joined and narrower than the gap once it has let go.
- `smoked-action-button-core.ts` holds the state machine (with an attempt ticket, so a promise that outlives an unmount or a retry changes nothing) and the droplet timeline: pure functions from progress to centre, half-sizes, union radius and held light. The wrappers only drive time and apply frames.
- A promise that settles while the droplet is still leaving waits for it to finish leaving, then melts it back: a fast action still reads as one deliberate gesture (about 1 s).
- The animation loop runs only from activation until the droplet is back.
