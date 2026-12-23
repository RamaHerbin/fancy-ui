<script lang="ts">
	import { inView } from "$lib/fancy-ui/_internals/motion/in-view.js";
	import HdrLayer from "./HdrLayer.svelte";
	import { createWordmark, wordmarkFont } from "./wordmark.js";
	import type { WordmarkHdr } from "./wordmark-hdr.js";

	let {
		progress,
		paused,
		palette = 0,
	}: { progress: number; paused: boolean; palette?: number } = $props();

	let near = $state(false);
	let canvas: HTMLCanvasElement | undefined = $state();
	let field = $state.raw<Awaited<ReturnType<typeof createWordmark>>>();
	let hdr = $state.raw<WordmarkHdr>();
	/** The HDR renderer whose picture is on screen. */
	let shown = $state.raw<WordmarkHdr>();
	const lit = $derived(!!hdr && shown === hdr);
	let mark: HTMLDivElement;

	$effect(() => {
		if (!canvas || !document.fonts) return;
		const surface = canvas;
		const controller = new AbortController();
		const { signal } = controller;
		// Rasterize once the local variable face is ready. Until then keep
		// the same static type used on the server and with reduced motion.
		document.fonts
			.load(wordmarkFont, "FancyUI")
			.then(async () => {
				if (signal.aborted) return;
				const ready = await createWordmark(surface, signal, (light) => (shown = light));
				if (!signal.aborted) field = ready;
			})
			.catch(() => {
				// Font loading and canvas readback can be blocked by the browser.
			});
		return () => {
			controller.abort();
			field = undefined;
		};
	});

	$effect(() => field?.seek(progress));

	$effect(() => {
		if (!field) return;
		field.light(hdr);
	});

	// The SDR canvas is recoloured by CSS, the HDR one when it draws.
	$effect(() => {
		void palette;
		if (hdr) field?.refresh();
	});

	async function startHdr(surface: HTMLCanvasElement) {
		const { startWordmarkHdr } = await import("./wordmark-hdr.js");
		return field
			? startWordmarkHdr(surface, field.capacity, () => getComputedStyle(mark).filter)
			: null;
	}
</script>

<div class="frame">
	<div
		bind:this={mark}
		class="wordmark"
		data-scroll="wordmark"
		data-decorative
		aria-hidden="true"
		use:inView={{
			once: false,
			threshold: 0,
			rootMargin: "440px",
			onChange: (inside) => (near = inside),
		}}
	>
		{#if !field}<span>FancyUI</span>{/if}
		{#if near && !paused}
			<canvas
				bind:this={canvas}
				class:unlit={lit}
				onpointermove={(event) => field?.point(event)}
				onpointerdown={(event) => field?.point(event)}
				onpointerup={(event) => {
					if (event.pointerType !== "mouse") field?.leave();
				}}
				onpointerleave={() => field?.leave()}
				onpointercancel={() => field?.leave()}
			></canvas>
		{/if}
	</div>
	{#if near && !paused && field}
		<!-- Beside the wordmark, not in it: the palette filter would clamp it to SDR. -->
		<HdrLayer start={startHdr} bind:layer={hdr} {lit} />
	{/if}
</div>

<style>
	.frame {
		position: relative;
		max-width: 1440px;
		margin-inline: auto;
	}
	/* Colour in the air behind the letters, reaching up under the links. */
	.frame::before {
		content: "";
		position: absolute;
		z-index: -1;
		inset: -26% 0 -8%;
		pointer-events: none;
		filter: var(--palette-filter);
		background:
			radial-gradient(closest-side at 22% 56%, #f551a11c, transparent),
			radial-gradient(closest-side at 50% 58%, #7a2bff24, transparent),
			radial-gradient(closest-side at 79% 56%, #3882ff20, transparent);
	}
	.wordmark {
		position: relative;
		aspect-ratio: 3;
		container-type: inline-size;
		isolation: isolate;
		user-select: none;
		filter: var(--palette-filter);
	}
	canvas,
	span {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	canvas {
		mix-blend-mode: screen;
		/* Drawn again in the HDR canvas: see `wordmark-hdr.ts`. */
		filter: drop-shadow(0 0 7px #9363ff66) brightness(1);
		transition: filter 700ms var(--fx-ease);
	}
	/* Still the pointer target while the HDR canvas shows the letters. The
	   filter is not seen here: when the HDR light goes out, the letters start
	   from it and dim to their SDR look instead of cutting to it. */
	.unlit {
		opacity: 0;
		filter: drop-shadow(0 0 16px #a07affcc) brightness(1.7);
	}
	span {
		display: grid;
		transform: translateY(-9%);
		place-content: center;
		font: 700 24.7cqw/1 var(--fx-font-sans);
		letter-spacing: -0.05em;
		color: transparent;
		background: linear-gradient(110deg, #ff90cb 10%, #a884ff 48%, #6ddfff 92%);
		background-clip: text;
		mask-image: radial-gradient(circle, black 44%, transparent 64%);
		mask-size: max(1.5px, 0.18cqw) max(1.5px, 0.18cqw);
	}
	@media (max-width: 700px) {
		.frame {
			margin-block: 18px;
		}
	}
</style>
