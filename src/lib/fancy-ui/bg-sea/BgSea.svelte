<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { BgSeaPalette, BgSeaPreset, BgSeaQuality } from "./bg-sea-core.js";

	export interface BgSeaProps {
		/** Named palette: `dusk` (crimson and orange), `moon` (silver blue) or `noon` (bright cyan). */
		preset?: BgSeaPreset;
		/** Override any of the preset's colours (`trough`, `face`, `accent`, `glint`), `#rgb` or `#rrggbb`. */
		colors?: Partial<BgSeaPalette>;
		/** Time multiplier. `0` holds the sea still. */
		speed?: number;
		/** `0` is calm and glassy, `1` the default, `2` rough. */
		choppiness?: number;
		/** Glint amount, `0` (none) to `3`. */
		glint?: number;
		/** Tilt of the horizon in degrees, `-8` to `8`. */
		tilt?: number;
		/** Internal resolution of the sea: `high` (full), `medium` (0.75) or `low` (0.5). */
		quality?: BgSeaQuality;
		/** Hold the sea still without tearing it down. */
		paused?: boolean;
		/** Same seed, same sea. */
		seed?: number;
		/** Freeze the sea at this many seconds, for stills and captures. */
		time?: number;
		/** Additional CSS classes for the root. */
		class?: string;
		/** Content rendered above the sea. */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		BG_SEA_DEFAULTS,
		createBgSea,
		fallbackBackground,
		resolvePalette,
		type BgSeaEngine,
	} from "./bg-sea-core.js";

	let {
		preset = BG_SEA_DEFAULTS.preset,
		colors,
		speed = BG_SEA_DEFAULTS.speed,
		choppiness = BG_SEA_DEFAULTS.choppiness,
		glint = BG_SEA_DEFAULTS.glint,
		tilt = BG_SEA_DEFAULTS.tilt,
		quality = BG_SEA_DEFAULTS.quality,
		paused = false,
		seed = BG_SEA_DEFAULTS.seed,
		time,
		class: className = "",
		children,
	}: BgSeaProps = $props();

	let canvas: HTMLCanvasElement;
	let engine: BgSeaEngine | null = $state.raw(null);

	// Started before the engine effect so the very first frame already knows.
	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	const fallback = $derived(fallbackBackground(resolvePalette(preset, colors)));

	// One engine per mount: every prop is live, so nothing here is tracked.
	$effect(() => {
		if (!canvas) return;
		const instance = untrack(() =>
			createBgSea(
				{ canvas },
				{
					preset,
					colors,
					speed,
					choppiness,
					glint,
					tilt,
					quality,
					paused,
					seed,
					time,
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
			preset,
			colors,
			speed,
			choppiness,
			glint,
			tilt,
			quality,
			paused,
			seed,
			time,
			reducedMotion: reduced.current,
		});
	});
</script>

<div
	class={cn("fancy-bg-sea absolute inset-0 overflow-hidden bg-black", className)}
	data-ready={engine ? "" : undefined}
>
	<!-- Shown on the server, before the first frame, and when WebGL2 is unavailable. -->
	{#if !engine}
		<div
			class="fancy-bg-sea-fallback pointer-events-none absolute inset-0"
			style:background={fallback}
			aria-hidden="true"
		></div>
	{/if}
	<canvas
		bind:this={canvas}
		class="pointer-events-none absolute inset-0 block h-full w-full"
		aria-hidden="true"
	></canvas>
	{#if children}
		<div class="relative h-full w-full">
			{@render children()}
		</div>
	{/if}
</div>
