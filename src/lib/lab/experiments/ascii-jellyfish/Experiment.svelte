<!--
	ASCII Jellyfish: a procedural jellyfish drawn only with monospace glyphs.
	The sim (sim.ts) runs at a fixed 60 Hz step; the renderer (render.ts)
	samples it into a per-cell density field and blits glyph tiles.
-->
<script lang="ts">
	import { untrack } from "svelte";
	import { frameLoop } from "../../loop.js";
	import type { ExperimentProps } from "../../types.js";
	import { GlyphField } from "./render.js";
	import {
		STEP,
		burst,
		createJelly,
		nudge,
		presentStill,
		step,
		type Jelly,
		type Pointer,
	} from "./sim.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	const period = $derived(Number(controls.pulse ?? 2.6));
	const cell = $derived(Number(controls.cell ?? 8));
	const reach = $derived(Number(controls.reach ?? 1));
	const skittish = $derived(Number(controls.skittish ?? 1));
	const glow = $derived(Number(controls.glow ?? 0.85));
	const fringe = $derived(String(controls.fringe ?? "#8f6bff"));

	let canvas: HTMLCanvasElement | undefined = $state();
	/** No 2D context (locked-down browser): show a sentence instead of a blank grid. */
	let noCanvas = $state(false);
	$effect(() => {
		if (canvas) noCanvas = !canvas.getContext("2d");
	});
	let size = $state({ w: 0, h: 0, dpr: 1 });
	/** Bumped whenever the field is rebuilt so the static paint re-runs. */
	let generation = $state(0);
	let grid = $state({ w: 8, h: 14 });

	const field = new GlyphField();
	const pointer: Pointer = { x: 0, y: 0, on: false };
	let jelly: Jelly | null = null;
	let still: Jelly | null = null;
	let clock = 0;
	let carry = 0;

	function radiusFor(w: number, h: number): number {
		return Math.max(40, Math.min(190, Math.min(w * 0.24, h * 0.2)));
	}

	function paint() {
		const ctx = canvas?.getContext("2d");
		if (!ctx || !jelly || size.w === 0) return;
		if (reducedMotion) {
			still ??= createJelly(size.w, size.h, jelly.R, reach);
			still.R = jelly.R;
			still.reach = reach;
			presentStill(still, size.w, size.h, clock);
			field.draw(ctx, still, glow, 0);
		} else {
			field.draw(ctx, jelly, glow, clock);
		}
	}

	$effect(() => {
		if (!canvas) return;
		const ro = new ResizeObserver(([record]) => {
			const box = record.contentRect;
			size = { w: box.width, h: box.height, dpr: Math.min(window.devicePixelRatio || 1, 2) };
		});
		ro.observe(canvas);
		return () => ro.disconnect();
	});

	// Rebuild the grid, atlas and backdrop when the box, cell size or palette change.
	$effect(() => {
		if (!canvas || size.w === 0) return;
		const { w, h, dpr } = size;
		canvas.width = Math.round(w * dpr);
		canvas.height = Math.round(h * dpr);
		field.resize(w, h, dpr, cell, fringe);
		grid = { w: field.cwC, h: field.chC };
		const R = radiusFor(w, h);
		untrack(() => {
			if (!jelly) {
				jelly = createJelly(w, h, R, reach);
			} else {
				jelly.R = R;
				jelly.x = Math.min(w - R, Math.max(R, jelly.x));
				jelly.y = Math.min(h - R, Math.max(R, jelly.y));
			}
			generation++;
		});
	});

	$effect(() => {
		if (!jelly) return;
		jelly.reach = reach;
	});

	// One finished frame whenever something visible changes while not looping.
	$effect(() => {
		void [generation, glow, reach, reducedMotion];
		paint();
	});

	$effect(() => {
		// Reduced motion: no loop at all; the effect above paints one still pose.
		if (!active || size.w === 0 || reducedMotion) return;
		return frameLoop((_now, dtMs) => {
			const dt = dtMs / 1000;
			clock += dt;
			if (!jelly) return;
			carry = Math.min(carry + dt, STEP * 5);
			const params = { w: size.w, h: size.h, period, skittish };
			while (carry >= STEP) {
				step(jelly, params, pointer);
				carry -= STEP;
			}
			paint();
		});
	});

	// Input: native listeners so arrow keys can be kept from the stage navigation.
	$effect(() => {
		const el = canvas;
		if (!el) return;
		const locate = (e: PointerEvent) => {
			const box = el.getBoundingClientRect();
			pointer.x = e.clientX - box.left;
			pointer.y = e.clientY - box.top;
		};
		const move = (e: PointerEvent) => {
			locate(e);
			pointer.on = true;
		};
		const down = (e: PointerEvent) => {
			locate(e);
			pointer.on = true;
			if (jelly && !reducedMotion) burst(jelly);
		};
		const leave = () => {
			pointer.on = false;
		};
		const key = (e: KeyboardEvent) => {
			if (!jelly || reducedMotion) return;
			const dirs: Record<string, [number, number]> = {
				ArrowLeft: [-1, 0],
				ArrowRight: [1, 0],
				ArrowUp: [0, -1],
				ArrowDown: [0, 1],
			};
			const dir = dirs[e.key];
			if (dir) nudge(jelly, dir[0], dir[1]);
			else if (e.key === " " || e.key === "Enter") burst(jelly);
			else return;
			e.preventDefault();
			e.stopPropagation();
		};
		el.addEventListener("pointermove", move);
		el.addEventListener("pointerdown", down);
		el.addEventListener("pointerleave", leave);
		el.addEventListener("pointercancel", leave);
		el.addEventListener("keydown", key);
		return () => {
			el.removeEventListener("pointermove", move);
			el.removeEventListener("pointerdown", down);
			el.removeEventListener("pointerleave", leave);
			el.removeEventListener("pointercancel", leave);
			el.removeEventListener("keydown", key);
		};
	});
</script>

<canvas
	bind:this={canvas}
	class="lab-ascii-jellyfish"
	style:--jf-cell-w="{grid.w}px"
	style:--jf-cell-h="{grid.h}px"
	tabindex="0"
	aria-label="A jellyfish drawn in text glyphs. It swims away from the pointer; click, Space or Enter makes it thrust upward, arrow keys nudge it."
></canvas>
{#if noCanvas}
	<p class="lab-ascii-jellyfish-note">A jellyfish drawn in text glyphs needs a 2D canvas.</p>
{/if}

<style>
	.lab-ascii-jellyfish {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		--jf-line: rgba(110, 214, 204, 0.05);
		background:
			linear-gradient(to right, var(--jf-line) 1px, transparent 1px) 0 0 / var(--jf-cell-w)
				var(--jf-cell-h),
			linear-gradient(to bottom, var(--jf-line) 1px, transparent 1px) 0 0 / var(--jf-cell-w)
				var(--jf-cell-h),
			radial-gradient(120% 100% at 50% 40%, #06262b 0%, #03171b 55%, #010a0c 100%);
		touch-action: none;
		cursor: crosshair;
		outline: none;
		border: 0 solid transparent;
	}

	.lab-ascii-jellyfish-note {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		margin: 0;
		padding: 10%;
		text-align: center;
		color: #7ff0dc;
		pointer-events: none;
	}

	.lab-ascii-jellyfish:focus-visible {
		box-shadow: inset 0 0 0 2px #7ff0dc;
	}
</style>
