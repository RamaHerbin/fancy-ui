<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	export interface FrostGlassProps extends Omit<HTMLAttributes<HTMLDivElement>, "class"> {
		/** How far the frost reaches toward the centre, 0..1 of the half short side. */
		coverage?: number;
		/** Seconds the frost takes to grow in from the edges on mount. 0 shows it grown. */
		growth?: number;
		/** The pointer melts a trail through the frost. */
		melt?: boolean;
		/** Seconds a fully melted spot takes to freeze over again. */
		refreeze?: number;
		/** Cold tint of the ice, `#rgb` or `#rrggbb`. */
		tint?: string;
		/** Strength of the slow glints on the crystal ridges, 0..1. */
		sparkle?: number;
		/** Blur behind the frost, in pixels. 0 turns it off. */
		blur?: number;
		/** Picks the crystal layout. The same seed always grows the same frost. */
		seed?: number;
		/** Additional CSS classes */
		class?: string;
		/** The pane's content. */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		blurLayerDeclarations,
		createFrostGlass,
		fallbackBackground,
		FROST_GLASS_DEFAULTS,
		type FrostGlassEngine,
	} from "./frost-glass-core.js";

	let {
		coverage = FROST_GLASS_DEFAULTS.coverage,
		growth = FROST_GLASS_DEFAULTS.growth,
		melt = FROST_GLASS_DEFAULTS.melt,
		refreeze = FROST_GLASS_DEFAULTS.refreeze,
		tint = FROST_GLASS_DEFAULTS.tint,
		sparkle = FROST_GLASS_DEFAULTS.sparkle,
		blur = FROST_GLASS_DEFAULTS.blur,
		seed = FROST_GLASS_DEFAULTS.seed,
		class: className = "",
		children,
		...rest
	}: FrostGlassProps = $props();

	let root: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let blurLayer: HTMLDivElement;
	let engine: FrostGlassEngine | null = $state.raw(null);

	// Applied one property at a time: the engine keeps the live frost shape in a
	// custom property on the same element, which a whole style string would erase.
	const blurStyle = $derived<Record<string, string | undefined>>(
		Object.fromEntries(blurLayerDeclarations(blur, coverage))
	);

	// Started before the engine effect so the very first frame already knows.
	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	// One engine per mount: every prop is live except `seed`, which only means
	// something when the crystals are laid out, so nothing here is tracked.
	$effect(() => {
		if (!canvas || !root) return;
		const instance = untrack(() =>
			createFrostGlass(
				{ canvas, root, blurLayer },
				{
					seed,
					coverage,
					growth,
					melt,
					refreeze,
					tint,
					sparkle,
					reducedMotion: reduced.current,
				}
			)
		);
		if (!instance) return;
		engine = instance;
		return () => {
			engine = null;
			instance.destroy();
		};
	});

	$effect(() => {
		engine?.setOptions({
			coverage,
			growth,
			melt,
			refreeze,
			tint,
			sparkle,
			reducedMotion: reduced.current,
		});
	});
</script>

<!--
	Stacking, bottom to top: the content, the blur layer, then the frost canvas.
	The frost is a pane in front of the content, like ice on a window; both
	layers ignore the pointer, so the content stays clickable and selectable.
-->
<div
	bind:this={root}
	{...rest}
	class={cn("fancy-frost-glass relative isolate overflow-hidden", className)}
	data-ready={engine ? "" : undefined}
>
	{@render children?.()}
	<div
		bind:this={blurLayer}
		class="fancy-frost-glass-blur pointer-events-none absolute inset-0 rounded-[inherit]"
		style:display={blurStyle["display"]}
		style:backdrop-filter={blurStyle["backdrop-filter"]}
		style:-webkit-backdrop-filter={blurStyle["-webkit-backdrop-filter"]}
		style:mask-image={blurStyle["mask-image"]}
		style:-webkit-mask-image={blurStyle["-webkit-mask-image"]}
		style:mask-size={blurStyle["mask-size"]}
		style:-webkit-mask-size={blurStyle["-webkit-mask-size"]}
		aria-hidden="true"
	></div>
	<!-- Shown on the server, before the first frame, and when WebGL is unavailable. -->
	{#if !engine}
		<div
			class="fancy-frost-glass-fallback pointer-events-none absolute inset-0 rounded-[inherit]"
			style:background={fallbackBackground(tint, coverage)}
			aria-hidden="true"
		></div>
	{/if}
	<canvas
		bind:this={canvas}
		class="pointer-events-none absolute inset-0 block h-full w-full rounded-[inherit]"
		aria-hidden="true"
	></canvas>
</div>
