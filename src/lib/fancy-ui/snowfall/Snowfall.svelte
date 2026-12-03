<script lang="ts" module>
	import type { SnowfallBlend } from "./snowfall-core.js";

	export interface SnowfallProps {
		/** Flakes per 100 000 CSS px² of the area. The total is capped at 1600. */
		density?: number;
		/** Time multiplier for every motion. 0 holds the flakes in place. */
		speed?: number;
		/** Horizontal drift, -1 (to the left) to 1 (to the right). */
		wind?: number;
		/** 0 puts every flake at the same distance; 1 spreads them from far and sharp to near and soft. */
		depth?: number;
		/** Multiplier on every flake's size. */
		size?: number;
		/** Flake colour, `#rgb` or `#rrggbb`. */
		color?: string;
		/** Soft halo around the sharp flakes, 0 to 1. */
		glow?: number;
		/** `glow` lightens the page, `normal` paints over it, `auto` picks from the brightness of `color`. */
		blend?: SnowfallBlend;
		/** Same seed, same flakes. */
		seed?: number;
		/** Hold the snow still without tearing it down. */
		paused?: boolean;
		/** Additional CSS classes */
		class?: string;
	}
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		createSnowfall,
		fallbackBackground,
		SNOWFALL_DEFAULTS,
		type SnowfallEngine,
	} from "./snowfall-core.js";

	let {
		density = SNOWFALL_DEFAULTS.density,
		speed = SNOWFALL_DEFAULTS.speed,
		wind = SNOWFALL_DEFAULTS.wind,
		depth = SNOWFALL_DEFAULTS.depth,
		size = SNOWFALL_DEFAULTS.size,
		color = SNOWFALL_DEFAULTS.color,
		glow = SNOWFALL_DEFAULTS.glow,
		blend = SNOWFALL_DEFAULTS.blend,
		seed = SNOWFALL_DEFAULTS.seed,
		paused = false,
		class: className = "",
	}: SnowfallProps = $props();

	let canvas: HTMLCanvasElement;
	let engine: SnowfallEngine | null = $state.raw(null);

	// Started before the engine effect so the very first frame already knows.
	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	// One engine per mount: every prop is live (a new seed refills the buffer
	// inside the engine), so nothing here is tracked.
	$effect(() => {
		if (!canvas) return;
		const instance = untrack(() =>
			createSnowfall(
				{ canvas },
				{
					density,
					speed,
					wind,
					depth,
					size,
					color,
					glow,
					blend,
					seed,
					paused,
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
			density,
			speed,
			wind,
			depth,
			size,
			color,
			glow,
			blend,
			seed,
			paused,
			reducedMotion: reduced.current,
		});
	});
</script>

<div
	class={cn("fancy-snowfall pointer-events-none absolute inset-0 overflow-hidden", className)}
	aria-hidden="true"
	data-ready={engine ? "" : undefined}
>
	<!-- Shown on the server, before the first frame, and when WebGL is unavailable. -->
	{#if !engine}
		<div
			class="fancy-snowfall-fallback absolute inset-0 opacity-60"
			style:background-image={fallbackBackground(color)}
		></div>
	{/if}
	<canvas bind:this={canvas} class="absolute inset-0 block h-full w-full"></canvas>
</div>
