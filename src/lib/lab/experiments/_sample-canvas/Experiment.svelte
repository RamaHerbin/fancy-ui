<!--
	Sample: a canvas that tracks its own box (ResizeObserver, capped DPR),
	runs a rAF loop only while active and not reduced-motion, and draws one
	still frame otherwise. Everything it starts, it stops on teardown.
-->
<script lang="ts">
	import { frameLoop } from "../../loop.js";
	import type { ExperimentProps } from "../../types.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	const PALETTES: Record<string, [string, string, string]> = {
		ember: ["#120806", "#ff8a3d", "#ffd9a8"],
		ice: ["#050a12", "#5ab8ff", "#d8f1ff"],
		mono: ["#0a0a0a", "#9a9a9a", "#f2f2f2"],
	};

	let canvas: HTMLCanvasElement | undefined = $state();
	let size = $state({ w: 0, h: 0, dpr: 1 });
	let clock = 0;

	const count = $derived(Math.round(Number(controls.count ?? 140)));
	const speed = $derived(Number(controls.speed ?? 1));
	const trails = $derived(controls.trails === true);
	const palette = $derived(PALETTES[String(controls.palette)] ?? PALETTES.ember);

	$effect(() => {
		if (!canvas) return;
		const ro = new ResizeObserver(([record]) => {
			const box = record.contentRect;
			size = { w: box.width, h: box.height, dpr: Math.min(window.devicePixelRatio || 1, 2) };
		});
		ro.observe(canvas);
		return () => ro.disconnect();
	});

	function draw(fade: boolean) {
		const ctx = canvas?.getContext("2d");
		if (!ctx || size.w === 0) return;
		const { w, h, dpr } = size;
		const [bg, mid, hot] = palette;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.globalAlpha = fade ? 0.18 : 1;
		ctx.fillStyle = bg;
		ctx.fillRect(0, 0, w, h);
		ctx.globalAlpha = 1;
		const r = Math.min(w, h) * 0.42;
		for (let i = 0; i < count; i++) {
			const k = i / count;
			const ring = 0.15 + 0.85 * ((i * 0.618034) % 1);
			const angle = k * Math.PI * 2 * 7 + clock * (0.25 + (1 - ring) * 0.9);
			const x = w / 2 + Math.cos(angle) * r * ring;
			const y = h / 2 + Math.sin(angle) * r * ring * 0.62;
			ctx.fillStyle = i % 5 === 0 ? hot : mid;
			ctx.beginPath();
			ctx.arc(x, y, 1 + (1 - ring) * 2.2, 0, Math.PI * 2);
			ctx.fill();
		}
	}

	// Backing store follows the box; any size or control change repaints once.
	$effect(() => {
		if (!canvas || size.w === 0) return;
		canvas.width = Math.round(size.w * size.dpr);
		canvas.height = Math.round(size.h * size.dpr);
		void [count, palette];
		draw(false);
	});

	$effect(() => {
		if (!active || reducedMotion || size.w === 0) return;
		return frameLoop((_t, dt) => {
			clock += (dt / 1000) * speed;
			draw(trails);
		});
	});
</script>

<canvas bind:this={canvas} class="root" aria-hidden="true"></canvas>

<style>
	.root {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}
</style>
