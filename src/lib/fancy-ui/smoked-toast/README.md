# SmokedToast

Frosted smoked-glass toasts. Call `smokedToast()` from anywhere and mount `<SmokedToaster />` once. A new toast springs in from the edge while one pass of light runs back through the stack; older toasts step back (smaller, their text hidden) and the stack opens into a column on hover, focus or a tap. Swipe a toast toward its edge to dismiss it.

Part of the smoked-glass family ([SmokedGlass](../smoked-glass/README.md)). Same public shape as [Toast](../toast/README.md) where it makes sense.

## Usage

```svelte
<script lang="ts">
	import { SmokedToaster, smokedToast } from "fancy-ui-svelte";
</script>

<button onclick={() => smokedToast("Draft saved")}>Save</button>
<button onclick={() => smokedToast.success("Published", { description: "Live now" })}
	>Publish</button
>

<SmokedToaster position="bottom-right" />
```

```ts
smokedToast("Saved"); // default variant
smokedToast({ title: "Saved", description: "Two files", duration: 8000 });
smokedToast.success("Done");
smokedToast.error("Could not sync"); // announced assertively
smokedToast.info("Heads up");
const id = smokedToast.loading("Uploading…"); // stays until updated
smokedToast("Uploaded", { id, variant: "success" }); // update in place
smokedToast.promise(upload(), {
	loading: "Uploading…",
	success: (n) => `${n} files uploaded`,
	error: "Upload failed",
});
smokedToast("Archived", { action: { label: "Undo", onClick: undo } });
smokedToast.dismiss(id); // or smokedToast.dismiss() for all
```

Every call returns the toast id (`""` on the server, where it does nothing).

## SmokedToaster props

| Prop         | Type                                                                                              | Default           | Description                                                              |
| ------------ | ------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------ |
| `position`   | `"top-left" \| "top-center" \| "top-right" \| "bottom-left" \| "bottom-center" \| "bottom-right"` | `"bottom-right"`  | Corner (or edge centre) the stack anchors to                             |
| `duration`   | `number`                                                                                          | `5000`            | Default time on screen, ms, for toasts that do not set their own         |
| `max`        | `number`                                                                                          | `3`               | Toasts kept at once (1 to 5); a new one past it pushes out the oldest    |
| `label`      | `string`                                                                                          | `"Notifications"` | Accessible name of the list of toasts                                    |
| `closeLabel` | `string`                                                                                          | `"Dismiss"`       | Accessible name of each close button                                     |
| `backdrop`   | `SmokedGlassBackdrop`                                                                             | `"page"`          | What the glass shows through; `"page"` frosts the page behind the toasts |
| `tone`       | `"auto" \| "night" \| "day"`                                                                      | `"auto"`          | Night or day glass, or picked from what is behind it; as for SmokedGlass |
| `glows`      | `Partial<Record<variant, string>>`                                                                | —                 | Hue per variant over the defaults (`SMOKED_TOAST_GLOWS`)                 |
| `class`      | `string`                                                                                          | `""`              | Additional classes on the toaster box                                    |
| `ref`        | `HTMLDivElement`                                                                                  | —                 | Bindable toaster box                                                     |

## Toast options

| Option        | Type                                                       | Default            | Description                                                                 |
| ------------- | ---------------------------------------------------------- | ------------------ | --------------------------------------------------------------------------- |
| `id`          | `string`                                                   | —                  | An existing toast's id updates it in place (and restarts its time)          |
| `title`       | `string`                                                   | —                  | Primary line                                                                |
| `description` | `string`                                                   | —                  | Secondary line                                                              |
| `variant`     | `"default" \| "success" \| "error" \| "info" \| "loading"` | `"default"`        | Icon, glow hue, live region politeness                                      |
| `duration`    | `number`                                                   | toaster `duration` | ms on screen; `Infinity` until dismissed; `loading` stays until updated     |
| `action`      | `{ label: string; onClick: () => void }`                   | —                  | One action button; it does not close the toast by itself                    |
| `onClose`     | `(reason) => void`                                         | —                  | Called once: `"timeout"`, `"dismiss"`, `"swipe"`, `"action"` or `"evicted"` |

## Accessibility

- Two live regions, mounted empty and updated in place, exactly like Toaster: errors go to the `assertive` one, everything else to the `polite` one. A promise toast is announced again when it settles.
- Focus is never moved to a toast. Escape, while focus is in a toast, dismisses it and moves focus to the next toast's close button; every toast has a close button named by `closeLabel`.
- Timers pause while the pointer is over the stack, while focus is inside it, while it is opened by a tap, and while the tab is hidden; they continue from where they stopped.

## Motion

- Arrival: from just past the anchored edge on a spring (2.6 Hz, damping 0.74); 90 ms in, the newest toast lights up, then each older one, 70 ms apart, held 200 ms each. The page itself never moves.
- Collapsed: the newest sits at the edge; up to two older toasts peek 11 px past it, each 5 % smaller, text hidden. Expanded: a column with a 10 px gap.
- Swipe: the toast follows the pointer (captured) toward its edge and resists the other way; past 64 px, or faster than 0.45 px/ms, it leaves that way, otherwise it springs back. Centred stacks swipe either way.
- Leaving: the glass draws in to its centre line while the text fades.
- `prefers-reduced-motion: reduce`: no spring arrival, no ripple, no slide; the glass lands in one frame and the text fades.

## Markup

```html
<!-- portalled to <body> -->
<div aria-live="polite" aria-atomic="true" class="sr-only"></div>
<div aria-live="assertive" aria-atomic="true" class="sr-only"></div>
<div
	class="fancy-smoked-toaster …"
	data-glass-host
	data-position="bottom-right"
	data-expanded="false"
	data-glass="on"
>
	<canvas aria-hidden="true" data-glass-canvas></canvas>
	<div class="fancy-smoked-toaster-hit" aria-hidden="true"></div>
	<ol aria-label="Notifications">
		<li data-smoked-toast data-id="…" data-variant="success" data-depth="0" data-visible="true">
			<div data-smoked-toast-body>
				… <button data-smoked-toast-close aria-label="Dismiss">…</button>
			</div>
		</li>
	</ol>
</div>
```

## Limits

- One stack per page: when several toasters are mounted, the one mounted last shows it.
- The toaster box is fixed at `min(388px, 100vw)` × `min(100dvh, 560px)`; an expanded stack taller than that is cut at the far edge.
- Collapsed older toasts are drawn as part of one glass outline with the front one (the steps are filleted); they cannot be dimmed in the glass itself, only their text is hidden.
- At most 8 shapes: with 5 toasts and several leaving at once, a toast past the cap draws a CSS glass of its own (`data-glass-overflow`).
- The corner radius is fixed at 18 px.

## Fallback, forced colours

Before the first frame, during SSR and without WebGL2, each toast is a CSS glass panel with a backdrop blur. In forced-colours mode the canvas is hidden and toasts take system colours.

## Implementation notes

- The store is the pure `createSmokedToastStore()` in `smoked-toast-core.ts` (a list, a subscribe function, per-toast timers with a stack-wide pause); `smoked-toast.svelte.ts` mirrors it into a rune. Stack geometry (`smokedToastStack`, `smokedToastEnterSlot`, `smokedToastBox`), swipe rules and the ripple plan are pure functions there too.
- One view for the whole toaster, smooth union 8 px (below half the gap, so an expanded column never bridges). Each toast's DOM box moves on wrapper springs with the same frequency and damping as its glass shape's layout spring, so text and glass move together; a drag retunes both to a stiff spring.
