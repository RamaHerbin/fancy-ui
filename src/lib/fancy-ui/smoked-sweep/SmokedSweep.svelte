<script lang="ts" module>
	import type { SweepDirection, SweepPhase } from "./smoked-sweep-core.js";
	import type { SweepTone } from "./smoked-sweep.js";

	/**
	 * SmokedSweep: a component face for `smokedSweep()`. It renders nothing; it
	 * holds the options and exposes `sweep()` and `cancel()`, and reports the
	 * phase. The function works without it.
	 */
	export interface SmokedSweepProps {
		/** Which way the band travels. */
		direction?: SweepDirection;
		/** Up to four house hue names or CSS colours for the sheets of light ahead of the glass. */
		colors?: string[];
		/** Cover plus reveal, ms (240–8000). */
		duration?: number;
		/** Stacking order of the band. */
		zIndex?: number;
		/**
		 * `"night"` (smoked dark glass), `"day"` (pale frosted glass), or `"auto"`: picked from the
		 * page background when the sweep starts.
		 */
		tone?: SweepTone;
		/** Current phase (read-only, bindable). */
		phase?: SweepPhase;
	}
</script>

<script lang="ts">
	import { smokedSweep } from "./smoked-sweep.js";

	let {
		direction = "right",
		colors,
		duration = 1200,
		zIndex,
		tone = "auto",
		phase = $bindable("idle"),
	}: SmokedSweepProps = $props();

	/** Every sweep this component started that has not finished, running or queued. */
	const pending = new Set<AbortController>();

	/**
	 * Run one sweep; swap the page in `onCovered`. Resolves once the new page is
	 * revealed. Calls queue behind one another.
	 */
	export function sweep(
		onCovered: (() => void | Promise<void>) | undefined = undefined
	): Promise<void> {
		const own = new AbortController();
		pending.add(own);
		return smokedSweep({
			direction,
			colors,
			duration,
			zIndex,
			tone,
			onCovered,
			signal: own.signal,
			onPhase: (p) => (phase = p),
		}).finally(() => pending.delete(own));
	}

	/** Cancel the running sweep (its promise rejects with an AbortError) and any queued one. */
	export function cancel(): void {
		for (const c of pending) c.abort();
		pending.clear();
	}

	$effect(() => () => cancel());
</script>
