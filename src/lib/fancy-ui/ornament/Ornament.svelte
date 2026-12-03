<script lang="ts" module>
	import type { OrnamentBand, OrnamentFinish } from "./ornament-core.js";

	export interface OrnamentProps {
		/** Colour of the glass, `#rgb` or `#rrggbb`. */
		color?: string;
		/** Surface: clear glass, soft velvet or fine glitter. */
		finish?: OrnamentFinish;
		/** Metallic band around the equator. */
		band?: OrnamentBand;
		/** Diameter of the sphere in CSS pixels. The box is twice as wide. */
		size?: number;
		/** Length of the thread above the cap, in CSS pixels. */
		threadLength?: number;
		/** Idle sway, 0..1. 0 hangs perfectly still at rest. */
		swing?: number;
		/** Hover nudges, drag and arrow keys move it. Off: decorative and hidden from assistive tech. */
		interactive?: boolean;
		/** Strength of the soft halo behind the sphere, 0..1. */
		glow?: number;
		/** Seed for the glitter, the resting turn and the sway phase. Read once, on mount. */
		seed?: number;
		/** Accessible name while interactive. */
		label?: string;
		/** Additional CSS classes */
		class?: string;
	}
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { createReducedMotion } from "../_internals/motion/media-query.svelte.js";
	import {
		createOrnament,
		fallbackSphere,
		ornamentGeometry,
		ORNAMENT_DEFAULTS,
		type OrnamentEngine,
	} from "./ornament-core.js";

	let {
		color = ORNAMENT_DEFAULTS.color,
		finish = ORNAMENT_DEFAULTS.finish,
		band = ORNAMENT_DEFAULTS.band,
		size = ORNAMENT_DEFAULTS.size,
		threadLength = ORNAMENT_DEFAULTS.threadLength,
		swing = ORNAMENT_DEFAULTS.swing,
		interactive = true,
		glow = ORNAMENT_DEFAULTS.glow,
		seed = ORNAMENT_DEFAULTS.seed,
		label = "Swing the ornament",
		class: className = "",
	}: OrnamentProps = $props();

	let root: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let engine: OrnamentEngine | null = $state.raw(null);

	// Started before the engine effect so the very first frame already knows.
	const reduced = createReducedMotion();
	$effect(() => reduced.start());

	const box = $derived(ornamentGeometry(size, threadLength));
	// Reduced motion leaves nothing to move, so there is nothing to focus either.
	const active = $derived(interactive && !reduced.current);

	// One engine per mount: every prop is live except the seed, which only
	// means something at creation, so nothing here is tracked.
	$effect(() => {
		if (!canvas) return;
		const instance = untrack(() =>
			createOrnament(
				{ canvas, root },
				{
					seed,
					color,
					finish,
					band,
					size,
					threadLength,
					swing,
					interactive,
					glow,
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
			color,
			finish,
			band,
			size,
			threadLength,
			swing,
			interactive,
			glow,
			reducedMotion: reduced.current,
		});
	});
</script>

<!-- The role is "button" whenever tabindex is set; the check cannot see a conditional role. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	bind:this={root}
	class={cn(
		"fancy-ornament focus-visible:ring-ring relative inline-block shrink-0 rounded-lg outline-none focus-visible:ring-2",
		className
	)}
	style:width="{box.width}px"
	style:height="{box.height}px"
	role={active ? "button" : undefined}
	aria-label={active ? label : undefined}
	aria-hidden={active ? undefined : "true"}
	tabindex={active ? 0 : undefined}
	data-ready={engine ? "" : undefined}
>
	<!-- Shown on the server, before the first frame, and when WebGL is unavailable. -->
	{#if !engine}
		<div class="fancy-ornament-fallback pointer-events-none absolute inset-0">
			<div
				class="absolute top-0 left-1/2 w-px -translate-x-1/2 bg-neutral-400/80"
				style:height="{box.capTop}px"
			></div>
			<div
				class="absolute left-1/2 -translate-x-1/2 rounded-full"
				style:top="{box.arm - box.radius}px"
				style:width="{box.radius * 2}px"
				style:height="{box.radius * 2}px"
				style:background={fallbackSphere(color)}
			></div>
			<div
				class="absolute left-1/2 -translate-x-1/2 rounded-[2px] bg-gradient-to-r from-amber-700 via-amber-200 to-amber-700"
				style:top="{box.capTop}px"
				style:width="{box.capWidth}px"
				style:height="{box.capHeight}px"
			></div>
		</div>
	{/if}
	<canvas
		bind:this={canvas}
		aria-hidden="true"
		class="absolute inset-0 block h-full w-full"
		style:touch-action={active ? "pan-y" : undefined}
		style:cursor={active ? "grab" : undefined}
	></canvas>
</div>
