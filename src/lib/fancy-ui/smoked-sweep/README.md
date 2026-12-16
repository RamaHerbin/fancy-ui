# SmokedSweep

A page-turn transition. A band of smoked glass with a lit ivory edge sweeps across the viewport; while it covers the screen your code swaps the page; then the band carries on the same way and reveals the new page. Sheets of light in up to four colours run just ahead of the glass as it arrives and trail behind it as it leaves.

It is a function, `smokedSweep()`, and works with no component on the page. `SmokedSweep` is an optional component face for it.

Part of the smoked-glass family; see [SmokedGlass](../smoked-glass/README.md).

## Usage

```ts
import { smokedSweep } from "fancy-ui-svelte";

await smokedSweep({
	direction: "right",
	colors: ["violet", "blue"],
	onCovered: () => {
		page = next; // swap while the screen is covered
	},
});
```

`onCovered` may return a promise: the glass holds until it settles (a slow fetch, a lazy route).

## Options

| Option      | Type                                  | Default              | Description                                                                                                                                                                          |
| ----------- | ------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `direction` | `"left" \| "right" \| "up" \| "down"` | `"right"`            | Which way the band travels                                                                                                                                                           |
| `colors`    | `string[]`                            | `["violet", "blue"]` | Up to four house hues (`cyan`, `blue`, `violet`, `magenta`, `green`, `amber`) or CSS colours. The first lights the leading edge, the last the trailing one                           |
| `tone`      | `"auto" \| "night" \| "day"`          | `"auto"`             | Night or day glass, or picked from the page background when the sweep starts                                                                                                         |
| `duration`  | `number`                              | `1200`               | Cover plus reveal, ms (240–8000): 45 % covering, 55 % revealing. The swap's own time comes on top                                                                                    |
| `onCovered` | `() => void \| Promise<void>`         | —                    | Called once the screen is hidden; a returned promise is awaited (at least 90 ms of held glass)                                                                                       |
| `onPhase`   | `(phase) => void`                     | —                    | `covering`, `covered`, `revealing`, `idle`                                                                                                                                           |
| `signal`    | `AbortSignal`                         | —                    | Cancels: the band is removed at once, a queued sweep does not wait its turn, and the promise rejects with the reason (`AbortError`). A running `onCovered` is not stopped: see below |
| `zIndex`    | `number`                              | `2147483000`         | Stacking order of the band                                                                                                                                                           |

Returns a promise that resolves when the reveal ends. It rejects only when `signal` aborts, or when `onCovered` throws (after the band has left, so the page is never left covered).

Calls queue: a second call while a sweep runs starts when the first ends. Abort a sweep you no longer want.

An abort cannot stop an `onCovered` that has already started. If it awaits something, check the signal after the await (or pass it on to `fetch`) so a cancelled sweep does not change the page once the band has gone:

```ts
const controller = new AbortController();
smokedSweep({
	signal: controller.signal,
	onCovered: async () => {
		const next = await load(id, { signal: controller.signal });
		if (controller.signal.aborted) return;
		page = next;
	},
}).catch(() => {
	// Cancelled: the band is gone and the page was not swapped.
});
```

## The component

```svelte
<script lang="ts">
	import { SmokedSweep } from "fancy-ui-svelte";

	let sweeper: ReturnType<typeof SmokedSweep>;
	let phase = $state("idle");
</script>

<SmokedSweep bind:this={sweeper} bind:phase direction="left" colors={["amber", "magenta"]} />
<!-- cancel() and unmounting reject the sweep with an AbortError: catch it. -->
<button onclick={() => sweeper.sweep(() => (page = next)).catch(() => {})}>Next</button>
```

| Prop        | Type                                               | Default                        |
| ----------- | -------------------------------------------------- | ------------------------------ |
| `direction` | `"left" \| "right" \| "up" \| "down"`              | `"right"`                      |
| `colors`    | `string[]`                                         | violet, blue                   |
| `duration`  | `number`                                           | `1200`                         |
| `zIndex`    | `number`                                           | `2147483000`                   |
| `phase`     | `"idle" \| "covering" \| "covered" \| "revealing"` | `"idle"` (read-only, bindable) |

Methods: `sweep(onCovered?)` returns the sweep's promise; `cancel()` aborts every sweep it started (they reject with an `AbortError`). Unmounting cancels too. It renders no markup.

## With a router

### SvelteKit

`onNavigate` waits for the promise it is given, so return one that resolves once the page is covered, and let the navigation finish under the glass:

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
	import { onNavigate } from "$app/navigation";
	import { smokedSweep } from "fancy-ui-svelte";

	let { children } = $props();

	onNavigate((navigation) => {
		if (navigation.from?.url.pathname === navigation.to?.url.pathname) return;
		return new Promise<void>((covered) => {
			smokedSweep({
				onCovered: async () => {
					covered(); // let SvelteKit swap the page now
					await navigation.complete.catch(() => {}); // reveal once the new page is in
				},
			});
		});
	});
</script>

{@render children()}
```

With the View Transitions API, keep the sweep outside it: the band is a canvas on `document.body`, so start the sweep first and call `document.startViewTransition` inside `onCovered`, or use one or the other.

### React Router

```tsx
const navigate = useNavigate();

function go(to: string) {
	smokedSweep({ onCovered: () => navigate(to) });
}
```

`navigate` swaps synchronously; with data loaders, wait for them inside `onCovered` (for example `await` the fetcher or a `navigation.state === "idle"` promise).

### Vue Router

```ts
router.beforeEach((to, from) => {
	if (to.path === from.path) return;
	return new Promise<void>((covered) => {
		smokedSweep({
			onCovered: () =>
				new Promise<void>((revealed) => {
					// Reveal once the new route has rendered (or the navigation failed).
					const stop = router.afterEach(() => {
						stop();
						nextTick(revealed);
					});
					covered(); // let the router go on under the glass
				}),
		});
	});
});
```

## Accessibility and reduced motion

- The band is `aria-hidden`, takes no pointer events and never moves focus. Announce the new page as you would without it.
- Keep the button that starts a sweep focusable while it runs: mark it `aria-disabled="true"` and ignore clicks, rather than setting `disabled`, which drops keyboard focus to the page.
- With `prefers-reduced-motion: reduce` the sweep becomes a short cross-fade through the smoke (180 ms in, the swap, 90 ms held, 180 ms out). `onCovered`, the phases and the promise behave the same.
- A hidden tab finishes each phase at once, so an awaited navigation never hangs.

## How it draws

- Pure timeline in `smoked-sweep-core.ts`, tested: positions are in travel units (0 = the edge the band enters by, 1 = the one it leaves by). Every edge runs from −0.16 to 1.16 on one cubic Bézier `(0.7, 0, 0.18, 1)`; light layers start 4 % of the phase apart, so they lead the glass while covering and trail it while revealing. The edge is slanted by 0.08 and bowed by 0.025 across the viewport, so it reads as a pane turning rather than a wipe.
- `smoked-sweep.ts` appends one fixed canvas to `document.body` for the length of a sweep and removes it afterwards (`data-smoked-sweep`, `data-state` = the phase, `data-renderer` = `webgl2`, `2d` or `none`). It draws with a small WebGL2 program of its own: smoke with a breath of white along one side, fine grain, a thinner bevel that lets the light beneath show, the colours trapped behind each edge, and an ivory rim. Device-pixel ratio is capped at 2.
- The WebGL2 context lives only as long as the sweep: the program is deleted and the context explicitly lost when it ends, so the page never holds it next to the glass engine's. It does not go through the shared glass engine, whose shapes are sized for controls and whose drawing is copied per view; a full-viewport band drawn once per frame is simpler on its own.
- Without WebGL2 the same layers are painted with Canvas 2D (polygons, gradients, an ivory stroke). When WebGL2 is there but its program fails to build, the 2D fallback is painted on a fresh canvas, since a canvas that gave out a WebGL2 context gives no 2D one. Without either, nothing is drawn and the timeline, `onCovered` and the promise still run.
