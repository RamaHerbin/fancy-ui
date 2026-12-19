<script lang="ts">
	import { inView } from "$lib/fancy-ui/_internals/motion/in-view.js";
	import { createWordmark, wordmarkFont } from "./wordmark.js";

	let { progress, paused }: { progress: number; paused: boolean } = $props();

	let near = $state(false);
	let canvas: HTMLCanvasElement | undefined = $state();
	let field = $state.raw<Awaited<ReturnType<typeof createWordmark>>>();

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
				const ready = await createWordmark(surface, signal);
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
</script>

<div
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

<style>
	.wordmark {
		position: relative;
		max-width: 1440px;
		margin-inline: auto;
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
		filter: drop-shadow(0 0 7px #9363ff66);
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
		.wordmark {
			margin-block: 18px;
		}
	}
</style>
