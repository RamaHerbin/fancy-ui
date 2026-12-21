/**
 * Optional helper for experiments: a rAF loop whose teardown is the return
 * value, so it drops straight into an `$effect`:
 *
 *   $effect(() => {
 *     if (!active || reducedMotion) return;
 *     return frameLoop((t, dt) => draw(t));
 *   });
 *
 * The effect re-runs when `active` flips, which cancels the frame.
 */
export function frameLoop(tick: (timeMs: number, deltaMs: number) => void): () => void {
	let raf = 0;
	let last = -1;
	let stopped = false;
	const step = (now: number) => {
		const dt = last < 0 ? 0 : Math.min(now - last, 100);
		last = now;
		tick(now, dt);
		// The tick may have stopped the loop itself.
		if (!stopped) raf = requestAnimationFrame(step);
	};
	raf = requestAnimationFrame(step);
	return () => {
		stopped = true;
		cancelAnimationFrame(raf);
	};
}
