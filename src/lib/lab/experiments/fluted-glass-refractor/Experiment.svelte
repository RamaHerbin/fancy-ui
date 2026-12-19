<!--
	Fluted Glass Refractor: a pane of reeded glass over two drifting sunset
	blobs, rendered by one raw WebGL2 fragment shader (glass-gl.ts). Every
	parameter the shader sees goes through a damped spring, so preset changes
	swing the ribs round with weight and the glare lags a touch behind the
	finger. Dragging the pane steers the light; the smoked-glass dock edits the
	same values the stage panel seeds.
-->
<script lang="ts">
	import { untrack } from "svelte";
	import { frameLoop } from "../../loop.js";
	import type { ExperimentProps } from "../../types.js";
	import { createGlassRenderer, type GlassRenderer } from "./glass-gl.js";
	import { PRESETS, PRESET_ORDER, asPreset, type PresetName } from "./presets.js";
	import { snap, spring, stepSpring } from "./spring.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	// Composed still: blobs overlapping, warm one high left (seconds on the drift clock).
	const STILL_TIME = 3.4;
	const REST_LIGHT = { x: 0.32, y: 0.22 };
	const MIN_RIBS = 14;

	// Local, dock-editable copies of the controls, re-seeded whenever the host
	// sends a new controls object (stage panel or URL).
	let preset = $state<PresetName>("reeded");
	let width = $state(34);
	let refraction = $state(0.7);
	let frost = $state(0.06);
	let glare = $state(0.75);
	const drift = $derived(Number(controls.drift ?? 0.6));

	$effect(() => {
		preset = asPreset(controls.preset);
		width = Number(controls.width ?? 34);
		refraction = Number(controls.refraction ?? 0.7);
		frost = Number(controls.frost ?? 0.06);
		glare = Number(controls.glare ?? 0.75);
	});

	let light = $state({ ...REST_LIGHT });
	let dragging = $state(false);
	let touched = $state(false);

	let canvas: HTMLCanvasElement | undefined = $state();
	let renderer = $state<GlassRenderer | null>(null);
	let unsupported = $state(false);
	let size = $state({ w: 0, h: 0, dpr: 1 });

	// Spring state lives outside runes: it is written every frame.
	const sim = {
		width: spring(34),
		refraction: spring(0.7),
		frost: spring(0.06),
		glare: spring(0.75),
		angle: spring(0),
		wave: spring(0),
		frostBias: spring(0),
		lx: spring(REST_LIGHT.x),
		ly: spring(REST_LIGHT.y),
	};
	let clock = STILL_TIME;

	function targets() {
		const p = PRESETS[preset];
		const cap = size.w > 0 ? size.w / MIN_RIBS : width;
		return {
			width: Math.max(8, Math.min(width, cap)),
			refraction,
			frost,
			glare,
			angle: p.angle,
			wave: p.wave,
			frostBias: p.frostBias,
			lx: light.x,
			ly: light.y,
		};
	}

	type Key = keyof typeof sim;
	// Stiffness / damping ratio per channel: the pane itself is heavy, the light lighter.
	const FEEL: Record<Key, [number, number]> = {
		width: [110, 0.82],
		refraction: [130, 0.85],
		frost: [120, 0.9],
		glare: [150, 0.85],
		angle: [42, 0.68],
		wave: [48, 0.7],
		frostBias: [60, 0.9],
		lx: [70, 0.62],
		ly: [70, 0.62],
	};

	function advance(dt: number) {
		const t = targets();
		for (const key of Object.keys(sim) as Key[]) {
			const [k, z] = FEEL[key];
			stepSpring(sim[key], t[key], dt, k, z);
		}
	}

	function settle() {
		const t = targets();
		for (const key of Object.keys(sim) as Key[]) snap(sim[key], t[key]);
	}

	function render() {
		renderer?.draw({
			time: clock,
			width: sim.width.x,
			angle: sim.angle.x,
			wave: sim.wave.x,
			refraction: Math.max(0, sim.refraction.x),
			frost: Math.min(1.4, Math.max(0, sim.frost.x + sim.frostBias.x)),
			glare: Math.max(0, sim.glare.x),
			lightX: sim.lx.x,
			lightY: sim.ly.x,
		});
	}

	// GL context: created with the canvas, released with it.
	$effect(() => {
		if (!canvas) return;
		const r = createGlassRenderer(canvas);
		if (!r) {
			unsupported = true;
			return;
		}
		renderer = r;
		untrack(settle);
		return () => {
			r.dispose();
			renderer = null;
		};
	});

	$effect(() => {
		if (!canvas) return;
		const ro = new ResizeObserver(([record]) => {
			const box = record.contentRect;
			size = { w: box.width, h: box.height, dpr: Math.min(window.devicePixelRatio || 1, 1.75) };
		});
		ro.observe(canvas);
		return () => ro.disconnect();
	});

	$effect(() => {
		if (!renderer || size.w === 0) return;
		renderer.resize(size.w, size.h, size.dpr);
		// Repaint at once so a resize never shows a cleared buffer.
		render();
	});

	// Motion: springs + drifting blobs while active. Reduced motion: a composed
	// still that repaints only when a value changes (sliders, presets, light).
	$effect(() => {
		if (!renderer || size.w === 0 || !active) return;
		if (reducedMotion) {
			void [preset, width, refraction, frost, glare, light.x, light.y];
			clock = STILL_TIME;
			settle();
			render();
			return;
		}
		return frameLoop((_t, dt) => {
			clock += (dt / 1000) * drift;
			advance(dt);
			render();
		});
	});

	function steer(e: PointerEvent) {
		if (!canvas) return;
		const box = canvas.getBoundingClientRect();
		const nx = ((e.clientX - box.left) / box.width) * 2 - 1;
		const ny = ((e.clientY - box.top) / box.height) * 2 - 1;
		light = { x: clamp(nx * 1.15, -1.1, 1.1), y: clamp(-ny * 1.15, -1.1, 1.1) };
	}

	function clamp(v: number, lo: number, hi: number) {
		return Math.min(hi, Math.max(lo, v));
	}

	function onDown(e: PointerEvent) {
		if (e.button !== 0) return;
		dragging = true;
		touched = true;
		canvas?.setPointerCapture(e.pointerId);
		steer(e);
	}
	function onMove(e: PointerEvent) {
		if (dragging) steer(e);
	}
	function onUp(e: PointerEvent) {
		dragging = false;
		if (canvas?.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
	}

	const SLIDERS = [
		{ key: "width", label: "Flute width", min: 14, max: 96, step: 1, unit: "px", digits: 0 },
		{ key: "refraction", label: "Refraction", min: 0, max: 1.5, step: 0.01, unit: "", digits: 2 },
		{ key: "frost", label: "Frost", min: 0, max: 1, step: 0.01, unit: "", digits: 2 },
		{ key: "glare", label: "Glare", min: 0, max: 1.5, step: 0.01, unit: "", digits: 2 },
	] as const;
	type SliderKey = (typeof SLIDERS)[number]["key"];

	function valueOf(key: SliderKey): number {
		if (key === "width") return width;
		if (key === "refraction") return refraction;
		if (key === "frost") return frost;
		return glare;
	}
	function setValue(key: SliderKey, v: number) {
		if (key === "width") width = v;
		else if (key === "refraction") refraction = v;
		else if (key === "frost") frost = v;
		else glare = v;
	}
</script>

<div class="lab-fluted-glass-refractor" data-rm={reducedMotion} data-dragging={dragging}>
	<canvas
		bind:this={canvas}
		class="pane"
		aria-hidden="true"
		onpointerdown={onDown}
		onpointermove={onMove}
		onpointerup={onUp}
		onpointercancel={onUp}
	></canvas>

	{#if unsupported}
		<p class="fallback">This pane needs WebGL2.</p>
	{/if}

	<p class="hint" data-gone={touched}>Drag across the glass to move the light</p>

	<div class="dock" role="group" aria-label="Glass settings">
		<div class="chip presets" role="radiogroup" aria-label="Glass cut">
			{#each PRESET_ORDER as name (name)}
				<label class="cut" data-on={preset === name}>
					<input type="radio" name="fgr-preset" value={name} bind:group={preset} />
					<span>{PRESETS[name].label}</span>
				</label>
			{/each}
		</div>
		{#each SLIDERS as s (s.key)}
			{@const v = valueOf(s.key)}
			<label class="chip slider" style:--fill="{((v - s.min) / (s.max - s.min)) * 100}%">
				<span class="row">
					<span class="name">{s.label}</span>
					<span class="val">{v.toFixed(s.digits)}{s.unit}</span>
				</span>
				<input
					type="range"
					min={s.min}
					max={s.max}
					step={s.step}
					value={v}
					oninput={(e) => setValue(s.key, Number(e.currentTarget.value))}
				/>
			</label>
		{/each}
	</div>
</div>

<style>
	.lab-fluted-glass-refractor {
		--fgr-ink: #fff4ec;
		--fgr-ink-dim: rgba(255, 236, 226, 0.66);
		--fgr-smoke: rgba(30, 14, 40, 0.42);
		--fgr-smoke-hi: rgba(46, 22, 58, 0.56);
		--fgr-edge: rgba(255, 255, 255, 0.17);
		--fgr-accent-a: #ffb26b;
		--fgr-accent-b: #ff4f86;
		--fgr-accent-c: #8b5cf6;
		--fgr-font: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
		--fgr-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: #d9d3f3;
		font-family: var(--fgr-font);
		color: var(--fgr-ink);
	}

	.pane {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		cursor: grab;
		touch-action: none;
	}
	.lab-fluted-glass-refractor[data-dragging="true"] .pane {
		cursor: grabbing;
	}

	.fallback {
		position: absolute;
		inset: auto 0 50% 0;
		margin: 0;
		text-align: center;
		font-size: 14px;
		color: #3a2050;
	}

	.hint {
		position: absolute;
		top: clamp(12px, 3cqmin, 28px);
		right: clamp(12px, 3cqmin, 28px);
		margin: 0;
		padding: 7px 12px;
		border-radius: 999px;
		border: 1px solid var(--fgr-edge);
		background: var(--fgr-smoke);
		backdrop-filter: blur(12px) saturate(150%);
		-webkit-backdrop-filter: blur(12px) saturate(150%);
		font-size: 11px;
		letter-spacing: 0.04em;
		color: var(--fgr-ink-dim);
		pointer-events: none;
		transition:
			opacity 600ms cubic-bezier(0.22, 1, 0.36, 1),
			transform 600ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.hint[data-gone="true"] {
		opacity: 0;
		transform: translateY(-6px);
	}

	.dock {
		position: absolute;
		left: clamp(12px, 3cqmin, 32px);
		bottom: clamp(12px, 3cqmin, 32px);
		width: min(272px, calc(100% - 24px));
		display: grid;
		gap: 6px;
	}

	.chip {
		display: block;
		border-radius: 14px;
		border: 1px solid var(--fgr-edge);
		background: var(--fgr-smoke);
		backdrop-filter: blur(16px) saturate(160%);
		-webkit-backdrop-filter: blur(16px) saturate(160%);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.16),
			inset 0 -1px 0 rgba(0, 0, 0, 0.18),
			0 10px 28px -12px rgba(52, 14, 70, 0.55);
		transition: background-color 220ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.chip:hover,
	.chip:focus-within {
		background: var(--fgr-smoke-hi);
	}

	.presets {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		padding: 3px;
		gap: 2px;
	}
	.cut {
		position: relative;
		display: grid;
		place-items: center;
		padding: 7px 4px;
		border-radius: 11px;
		border: 1px solid transparent;
		font-size: 11px;
		font-weight: 550;
		letter-spacing: 0.02em;
		color: var(--fgr-ink-dim);
		cursor: pointer;
		white-space: nowrap;
		transition:
			color 200ms ease-out,
			background-color 260ms cubic-bezier(0.22, 1, 0.36, 1),
			border-color 260ms ease-out;
	}
	.cut[data-on="true"] {
		color: var(--fgr-ink);
		background: rgba(255, 255, 255, 0.13);
		border-color: rgba(255, 255, 255, 0.2);
	}
	.cut input {
		position: absolute;
		inset: 0;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.cut:has(input:focus-visible) {
		outline: 2px solid var(--fgr-accent-a);
		outline-offset: 1px;
	}

	.slider {
		padding: 8px 12px 9px;
		cursor: pointer;
	}
	.row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 8px;
		margin-bottom: 6px;
	}
	.name {
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--fgr-ink-dim);
	}
	.val {
		font-family: var(--fgr-mono);
		font-size: 11px;
		font-variant-numeric: tabular-nums;
		color: var(--fgr-ink);
	}

	input[type="range"] {
		appearance: none;
		-webkit-appearance: none;
		display: block;
		width: 100%;
		height: 16px;
		margin: 0;
		background: transparent;
		cursor: pointer;
	}
	input[type="range"]::-webkit-slider-runnable-track {
		height: 3px;
		border-radius: 3px;
		background:
			linear-gradient(
				90deg,
				var(--fgr-accent-a),
				var(--fgr-accent-b) calc(var(--fill) * 0.7),
				var(--fgr-accent-c) var(--fill),
				transparent var(--fill)
			),
			rgba(255, 255, 255, 0.16);
	}
	input[type="range"]::-moz-range-track {
		height: 3px;
		border-radius: 3px;
		background: rgba(255, 255, 255, 0.16);
	}
	input[type="range"]::-moz-range-progress {
		height: 3px;
		border-radius: 3px;
		background: linear-gradient(90deg, var(--fgr-accent-a), var(--fgr-accent-b));
	}
	input[type="range"]::-webkit-slider-thumb {
		-webkit-appearance: none;
		width: 14px;
		height: 14px;
		margin-top: -5.5px;
		border-radius: 50%;
		border: 1px solid rgba(255, 255, 255, 0.9);
		background: radial-gradient(circle at 35% 30%, #fff, #f3e6f2 60%, #d8c6e4);
		box-shadow: 0 2px 6px rgba(40, 8, 50, 0.45);
		transition: transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	input[type="range"]::-moz-range-thumb {
		width: 14px;
		height: 14px;
		border-radius: 50%;
		border: 1px solid rgba(255, 255, 255, 0.9);
		background: #fbf2f8;
		box-shadow: 0 2px 6px rgba(40, 8, 50, 0.45);
	}
	input[type="range"]:active::-webkit-slider-thumb {
		transform: scale(1.25);
	}
	input[type="range"]:focus-visible {
		outline: none;
	}
	.slider:has(input:focus-visible) {
		outline: 2px solid var(--fgr-accent-a);
		outline-offset: 2px;
	}

	.lab-fluted-glass-refractor[data-rm="true"] .hint,
	.lab-fluted-glass-refractor[data-rm="true"] .chip,
	.lab-fluted-glass-refractor[data-rm="true"] .cut {
		transition: none;
	}

	/* Index tiles are too small for chrome: the pane alone carries the piece. */
	@container (max-height: 340px) {
		.dock,
		.hint {
			display: none;
		}
	}
	@container (max-width: 520px) {
		.dock {
			left: 10px;
			right: 10px;
			width: auto;
			grid-template-columns: 1fr 1fr;
		}
		.presets {
			grid-column: 1 / -1;
		}
		.hint {
			left: 10px;
			right: 10px;
			top: 10px;
			text-align: center;
		}
	}
</style>
