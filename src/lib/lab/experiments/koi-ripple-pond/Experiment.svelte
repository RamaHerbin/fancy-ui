<!--
	Koi Ripple Pond: a top-down pastel pond. Click or tap to drop a ripple, drag to
	draw a wake, Space for a ripple somewhere random, and the food button to call
	the school over. All rendering lives in pond.ts; this file wires size,
	controls, input and the frame loop, and tears every one of them down.
-->
<script lang="ts">
	import { frameLoop } from "../../loop.js";
	import type { ExperimentProps } from "../../types.js";
	import { createPond, type Pond, type PondParams } from "./pond.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	let canvas: HTMLCanvasElement | undefined = $state();
	let surface: HTMLDivElement | undefined = $state();
	let pond: Pond | null = $state.raw(null);
	let failed = $state(false);

	const params: PondParams = $derived({
		koi: Math.round(Number(controls.koi ?? 12)),
		ripple: Number(controls.ripple ?? 1),
		calm: Number(controls.calm ?? 0.45),
		refraction: Number(controls.refraction ?? 1),
		petals: Number(controls.petals ?? 1),
		palette: String(controls.palette ?? "spring"),
		reducedMotion,
	});

	$effect(() => {
		if (!canvas) return;
		const engine = createPond(canvas, () => params);
		if (!engine) {
			failed = true;
			return;
		}
		const el = canvas;
		const ro = new ResizeObserver(([record]) => {
			const box = record.contentRect;
			engine.resize(box.width, box.height, Math.min(window.devicePixelRatio || 1, 1.5));
		});
		ro.observe(el);
		pond = engine;
		return () => {
			ro.disconnect();
			engine.dispose();
			pond = null;
		};
	});

	// any control change repaints once, so a parked or reduced-motion pond stays truthful
	$effect(() => {
		void params;
		pond?.render();
	});

	$effect(() => {
		const engine = pond;
		// Reduced motion: a still pond. The params effect above paints the pose
		// once; interactions repaint it themselves.
		if (!engine || !active || reducedMotion) return;
		return frameLoop((_t, dt) => engine.frame(dt));
	});

	// Reduced motion: a click's soft ring still fades, so the loop runs for
	// that fade only, then stops again.
	let touch = $state(0);
	$effect(() => {
		const engine = pond;
		if (!engine || !active || !reducedMotion || touch === 0) return;
		const until = performance.now() + 1700;
		const stop = frameLoop((t, dt) => {
			engine.frame(dt);
			if (t > until) stop();
		});
		return stop;
	});

	function local(e: PointerEvent): [number, number] {
		const r = canvas!.getBoundingClientRect();
		return [e.clientX - r.left, e.clientY - r.top];
	}

	function onPointerDown(e: PointerEvent) {
		if (!pond || e.button > 0) return;
		surface?.setPointerCapture(e.pointerId);
		pond.pointerDown(...local(e));
		if (reducedMotion) touch++;
	}
	function onPointerMove(e: PointerEvent) {
		pond?.pointerMove(...local(e));
	}
	function onPointerUp(e: PointerEvent) {
		if (surface?.hasPointerCapture(e.pointerId)) surface.releasePointerCapture(e.pointerId);
		pond?.pointerUp();
	}
	function onKey(e: KeyboardEvent) {
		if (e.key === " " || e.key === "Enter") {
			e.preventDefault();
			pond?.randomDrop();
		}
	}
</script>

<div class="lab-koi-ripple-pond" data-failed={failed}>
	<div
		bind:this={surface}
		class="surface"
		role="button"
		tabindex="0"
		aria-label="Koi pond. Click, tap or press Space to drop a ripple; drag to draw a wake."
		onpointerdown={onPointerDown}
		onpointermove={onPointerMove}
		onpointerup={onPointerUp}
		onpointercancel={onPointerUp}
		onkeydown={onKey}
	>
		<canvas bind:this={canvas} aria-hidden="true"></canvas>
	</div>
	{#if failed}
		<p class="fallback">This pond needs WebGL2 with float render targets.</p>
	{:else}
		<button type="button" class="food" onclick={() => pond?.scatterFood()}>
			<span class="pellets" aria-hidden="true"><i></i><i></i><i></i></span>
			Scatter food
		</button>
	{/if}
</div>

<style>
	.lab-koi-ripple-pond {
		--pond-ink: #2f4a46;
		--pond-cream: #fffaf0;
		--pond-pill: rgba(255, 252, 244, 0.82);
		--pond-pill-edge: rgba(47, 74, 70, 0.14);
		--pond-pellet: #c98a55;
		--pond-focus: #ffffff;
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: linear-gradient(160deg, #bfe3a0, #93cc7c);
		font-family: ui-rounded, "SF Pro Rounded", system-ui, sans-serif;
		color: var(--pond-ink);
	}
	.surface {
		position: absolute;
		inset: 0;
		touch-action: none;
		cursor: crosshair;
		outline: none;
		border: 0;
	}
	.surface:focus-visible {
		box-shadow: inset 0 0 0 3px var(--pond-focus);
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}
	.food {
		position: absolute;
		/* bottom-left: the stage's own control panel docks bottom-right */
		left: clamp(10px, 3cqmin, 28px);
		bottom: clamp(10px, 3cqmin, 28px);
		display: inline-flex;
		align-items: center;
		gap: 0.55em;
		padding: 0.6em 1.05em 0.6em 0.85em;
		font: inherit;
		font-size: clamp(12px, 1.8cqmin, 15px);
		font-weight: 600;
		letter-spacing: 0.01em;
		color: var(--pond-ink);
		background: var(--pond-pill);
		border: 1px solid var(--pond-pill-edge);
		border-radius: 999px;
		box-shadow:
			0 1px 0 rgba(255, 255, 255, 0.9) inset,
			0 6px 18px -8px rgba(30, 60, 50, 0.45);
		backdrop-filter: blur(6px);
		cursor: pointer;
		transition:
			transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1),
			box-shadow 200ms ease-out;
	}
	.food:hover {
		transform: translateY(-1px);
	}
	.food:active {
		transform: translateY(1px) scale(0.97);
		transition-duration: 90ms;
	}
	.food:focus-visible {
		outline: 2px solid var(--pond-ink);
		outline-offset: 2px;
	}
	.pellets {
		position: relative;
		width: 1.1em;
		height: 1em;
	}
	.pellets i {
		position: absolute;
		width: 0.36em;
		height: 0.36em;
		border-radius: 50%;
		background: var(--pond-pellet);
		box-shadow: inset -1px -1px 0 rgba(0, 0, 0, 0.12);
	}
	.pellets i:nth-child(1) {
		left: 0;
		top: 0.1em;
	}
	.pellets i:nth-child(2) {
		left: 0.5em;
		top: 0;
	}
	.pellets i:nth-child(3) {
		left: 0.28em;
		top: 0.55em;
	}
	.fallback {
		position: absolute;
		inset: auto 0 45% 0;
		margin: 0;
		text-align: center;
		font-size: 14px;
		color: var(--pond-ink);
	}
	@media (prefers-reduced-motion: reduce) {
		.food {
			transition: none;
		}
	}
</style>
