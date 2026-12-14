import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { useLiveRef } from "../../internals/dom/use-live-ref.js";
import { smokedSweep, type SweepTone } from "./smoked-sweep.js";
import type { SweepDirection, SweepPhase } from "./smoked-sweep-core.js";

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
	/** Cover plus reveal, ms (240-8000). */
	duration?: number;
	/** Stacking order of the band. */
	zIndex?: number;
	/** Night glass, day glass, or picked from the page background. Default `"auto"`. */
	tone?: SweepTone;
	/** Called as the sweep moves through its phases. */
	onPhaseChange?: (phase: SweepPhase) => void;
}

/** What `ref` receives. */
export interface SmokedSweepHandle {
	/**
	 * Run one sweep; swap the page in `onCovered`. Resolves once the new page is
	 * revealed. Calls queue behind one another.
	 */
	sweep(onCovered?: () => void | Promise<void>): Promise<void>;
	/** Cancel the running sweep (its promise rejects with an AbortError) and any queued one. */
	cancel(): void;
}

export const SmokedSweep = forwardRef<SmokedSweepHandle, SmokedSweepProps>(function SmokedSweep(
	{ direction = "right", colors, duration = 1200, zIndex, tone = "auto", onPhaseChange },
	ref
) {
	// The options a sweep reads are the ones at the moment it is started.
	const live = useLiveRef({ direction, colors, duration, zIndex, tone, onPhaseChange });
	/** Every sweep this component started that has not finished, running or queued. */
	const pending = useRef(new Set<AbortController>());

	useImperativeHandle(
		ref,
		() => ({
			sweep(onCovered) {
				const own = new AbortController();
				pending.current.add(own);
				const o = live.current;
				return smokedSweep({
					direction: o.direction,
					colors: o.colors,
					duration: o.duration,
					zIndex: o.zIndex,
					tone: o.tone,
					onCovered,
					signal: own.signal,
					onPhase: (p) => live.current.onPhaseChange?.(p),
				}).finally(() => pending.current.delete(own));
			},
			cancel() {
				for (const c of pending.current) c.abort();
				pending.current.clear();
			},
		}),
		[live]
	);

	// Unmounting aborts every pending sweep.
	useEffect(() => {
		const set = pending.current;
		return () => {
			for (const c of set) c.abort();
			set.clear();
		};
	}, []);

	return null;
});

SmokedSweep.displayName = "SmokedSweep";
