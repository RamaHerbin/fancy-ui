<!--
	Smudge mesh gradient: a full-bleed OKLab mesh of colour pins. Drag a pin and
	its colour is dragged across the field like wet paint; drag empty space to
	smear without moving a pin. Smears relax back to the clean mesh.
-->
<script lang="ts">
	import { untrack } from "svelte";
	import { frameLoop } from "../../loop.js";
	import type { ExperimentProps } from "../../types.js";
	import {
		MAX_PINS,
		PALETTE_NAMES,
		isPaletteName,
		mixLch,
		oklabToCss,
		paletteLab,
		swatch,
		type PaletteName,
	} from "./color.js";
	import { createField, MAX_SEGMENTS, type Field, type FieldState, type Segment } from "./field.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	const controlPalette = $derived<PaletteName>(
		isPaletteName(controls.palette) ? controls.palette : "sea"
	);
	const pinCount = $derived(
		Math.min(MAX_PINS, Math.max(3, Math.round(Number(controls.pins ?? 6))))
	);
	const falloff = $derived(Number(controls.falloff ?? 2.6));
	const smudge = $derived(Number(controls.smudge ?? 1));
	const relax = $derived(Number(controls.relax ?? 3));
	const grain = $derived(Number(controls.grain ?? 0.6));

	/** Home composition, uv with y down. Slots 0-5 carry the default six pins. */
	const HOME: readonly [number, number][] = [
		[0.15, 0.22],
		[0.5, 0.13],
		[0.85, 0.3],
		[0.3, 0.62],
		[0.73, 0.64],
		[0.45, 0.84],
		[0.08, 0.9],
		[0.94, 0.88],
	];

	// ---- simulation state (plain, mutated every frame; never reactive) ----
	const pos = new Float32Array(MAX_PINS * 2);
	const prevPos = new Float32Array(MAX_PINS * 2);
	const vel = new Float32Array(MAX_PINS * 2);
	const target = new Float32Array(MAX_PINS * 2);
	HOME.forEach(([x, y], i) => {
		pos.set([x, y], i * 2);
		prevPos.set([x, y], i * 2);
		target.set([x, y], i * 2);
	});
	const lab = paletteLab("sea");
	const labFrom = new Float32Array(lab);
	const labTo = new Float32Array(lab);
	let fadeStart = -1;
	const FADE_MS = 900;
	const FADE_STAGGER = 60;

	const fieldState: FieldState = { pos, lab, count: 6, power: 2.6, grain: 0.6 };

	interface Drag {
		kind: "pin" | "smear";
		pin: number;
		dx: number;
		dy: number;
		x: number;
		y: number;
		lastX: number;
		lastY: number;
		vx: number;
		vy: number;
	}
	const drags = new Map<number, Drag>();

	let root: HTMLDivElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	const pinEls: (HTMLButtonElement | null)[] = [];
	let field: Field | null = null;
	let ready = $state(false);
	let failed = $state(false);
	let size = $state({ w: 0, h: 0 });
	let palette = $state<PaletteName>("sea");
	let touched = $state(false);
	let draggingPin = $state(-1);

	/** The loop keeps rendering until this time, then idles (canvas keeps its frame). */
	let busyUntil = 0;
	let needsReset = true;
	let staticQueued = 0;

	const clamp01 = (v: number) => Math.min(0.985, Math.max(0.015, v));
	const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

	function syncState() {
		fieldState.count = pinCount;
		fieldState.power = falloff;
		fieldState.grain = grain;
	}

	function syncHandles(colours: boolean) {
		for (let i = 0; i < MAX_PINS; i++) {
			const el = pinEls[i];
			if (!el) continue;
			el.style.setProperty("--x", pos[i * 2].toFixed(4));
			el.style.setProperty("--y", pos[i * 2 + 1].toFixed(4));
			if (colours)
				el.style.setProperty("--pin", oklabToCss(lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]));
		}
	}

	function kick() {
		busyUntil = performance.now() + relax * 1000 * 1.25 + 400;
		if (reducedMotion || !active) queueStatic();
	}

	/** Reduced motion (or a parked loop): one composed still per change. */
	function queueStatic() {
		if (staticQueued) return;
		staticQueued = requestAnimationFrame(() => {
			staticQueued = 0;
			if (!field) return;
			syncState();
			field.drawBase(fieldState);
			needsReset = true;
			syncHandles(true);
		});
	}

	function applyPalette(name: PaletteName, instant: boolean) {
		palette = name;
		labTo.set(paletteLab(name));
		if (instant || reducedMotion) {
			lab.set(labTo);
			labFrom.set(labTo);
			fadeStart = -1;
			syncHandles(true);
		} else {
			labFrom.set(lab);
			fadeStart = performance.now();
		}
		kick();
	}

	// Control -> palette (first run is instant; chips override until the control changes).
	let paletteSeeded = false;
	$effect(() => {
		const name = controlPalette;
		untrack(() => {
			applyPalette(name, !paletteSeeded);
			paletteSeeded = true;
		});
	});

	// ---- GL lifetime ----
	$effect(() => {
		if (!canvas) return;
		const el = canvas;
		const build = () => {
			field = createField(el);
			failed = !field;
			ready = !!field;
			needsReset = true;
		};
		build();
		const ro = new ResizeObserver(([rec]) => {
			const box = rec.contentRect;
			size = { w: box.width, h: box.height };
		});
		ro.observe(el);
		const lost = (e: Event) => {
			e.preventDefault();
			ready = false;
			field = null;
		};
		const restored = () => {
			build();
			if (field && size.w > 0) {
				const dpr = Math.min(window.devicePixelRatio || 1, 2);
				field.resize(size.w * dpr, size.h * dpr);
			}
			kick();
		};
		el.addEventListener("webglcontextlost", lost);
		el.addEventListener("webglcontextrestored", restored);
		return () => {
			ro.disconnect();
			el.removeEventListener("webglcontextlost", lost);
			el.removeEventListener("webglcontextrestored", restored);
			if (staticQueued) cancelAnimationFrame(staticQueued);
			staticQueued = 0;
			field?.dispose();
			field = null;
			ready = false;
		};
	});

	$effect(() => {
		if (!ready || size.w === 0) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		field?.resize(size.w * dpr, size.h * dpr);
		needsReset = true;
		untrack(kick);
	});

	// Any tunable change re-renders (and lets the paint relax into it).
	$effect(() => {
		void [pinCount, falloff, grain, reducedMotion, ready];
		untrack(() => {
			syncHandles(true);
			kick();
		});
	});

	// ---- frame loop ----
	function integratePins(dt: number) {
		let moving = false;
		const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
		const h = dt / steps;
		for (let i = 0; i < pinCount; i++) {
			const held = draggingPin === i;
			const k = held ? 900 : 340;
			const c = 2 * Math.sqrt(k) * (held ? 0.9 : 0.72);
			for (const axis of [0, 1]) {
				const j = i * 2 + axis;
				prevPos[j] = pos[j];
				let p = pos[j];
				let v = vel[j];
				for (let s = 0; s < steps; s++) {
					v += (k * (target[j] - p) - c * v) * h;
					p += v * h;
				}
				if (Math.abs(target[j] - p) < 1e-4 && Math.abs(v) < 2e-3) {
					p = target[j];
					v = 0;
				} else moving = true;
				pos[j] = p;
				vel[j] = v;
			}
		}
		return moving;
	}

	function fadeColours(now: number) {
		if (fadeStart < 0) return false;
		let done = true;
		for (let i = 0; i < MAX_PINS; i++) {
			const t = Math.min(1, Math.max(0, (now - fadeStart - i * FADE_STAGGER) / FADE_MS));
			if (t < 1) done = false;
			mixLch(labFrom, labTo, i, easeInOutCubic(t), lab);
		}
		if (done) fadeStart = -1;
		return true;
	}

	const segments: Segment[] = [];

	function tick(now: number, dtMs: number) {
		if (!field) return;
		const dt = Math.max(dtMs, 1) / 1000;
		syncState();
		const moving = integratePins(dt);
		const fading = fadeColours(now);

		segments.length = 0;
		if (smudge > 0) {
			for (let i = 0; i < pinCount && segments.length < MAX_SEGMENTS; i++) {
				const ax = prevPos[i * 2];
				const ay = prevPos[i * 2 + 1];
				const bx = pos[i * 2];
				const by = pos[i * 2 + 1];
				if (Math.hypot(bx - ax, by - ay) < 2e-4) continue;
				segments.push({ ax, ay, bx, by, vx: (bx - ax) / dt, vy: (by - ay) / dt, r: 0.1 });
			}
			for (const d of drags.values()) {
				if (d.kind !== "smear" || segments.length >= MAX_SEGMENTS) continue;
				const mx = d.x - d.lastX;
				const my = d.y - d.lastY;
				d.vx = d.vx * 0.35 + (mx / dt) * 0.65;
				d.vy = d.vy * 0.35 + (my / dt) * 0.65;
				if (Math.hypot(mx, my) > 2e-4) {
					segments.push({
						ax: d.lastX,
						ay: d.lastY,
						bx: d.x,
						by: d.y,
						vx: d.vx,
						vy: d.vy,
						r: 0.085,
					});
				}
				d.lastX = d.x;
				d.lastY = d.y;
			}
		}

		if (moving || fading || segments.length > 0 || drags.size > 0) kick();
		if (moving || fading) syncHandles(fading);

		if (needsReset) {
			field.reset(fieldState);
			needsReset = false;
		}
		if (now > busyUntil) return;
		// A palette crossfade pulls the paint along quickly so field and pins stay in step.
		field.step(fieldState, segments, dt, smudge, fading ? Math.min(relax, 0.7) : relax);
	}

	$effect(() => {
		if (!active || reducedMotion || !ready) return;
		untrack(kick);
		return frameLoop(tick);
	});

	// ---- interaction ----
	function toUv(e: PointerEvent): [number, number] {
		const r = root!.getBoundingClientRect();
		return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
	}

	function settleInstantly(i: number) {
		pos[i * 2] = prevPos[i * 2] = target[i * 2];
		pos[i * 2 + 1] = prevPos[i * 2 + 1] = target[i * 2 + 1];
		vel[i * 2] = vel[i * 2 + 1] = 0;
		syncHandles(false);
	}

	function onPinDown(e: PointerEvent, i: number) {
		if (e.button !== 0) return;
		e.stopPropagation();
		const el = e.currentTarget as HTMLElement;
		el.setPointerCapture(e.pointerId);
		const [x, y] = toUv(e);
		drags.set(e.pointerId, {
			kind: "pin",
			pin: i,
			dx: target[i * 2] - x,
			dy: target[i * 2 + 1] - y,
			x,
			y,
			lastX: x,
			lastY: y,
			vx: 0,
			vy: 0,
		});
		draggingPin = i;
		touched = true;
	}

	function onFieldDown(e: PointerEvent) {
		if (e.button !== 0 || e.target !== canvas) return;
		root!.setPointerCapture(e.pointerId);
		const [x, y] = toUv(e);
		drags.set(e.pointerId, {
			kind: "smear",
			pin: -1,
			dx: 0,
			dy: 0,
			x,
			y,
			lastX: x,
			lastY: y,
			vx: 0,
			vy: 0,
		});
		touched = true;
		kick();
	}

	function onMove(e: PointerEvent) {
		const d = drags.get(e.pointerId);
		if (!d) return;
		const [x, y] = toUv(e);
		d.x = x;
		d.y = y;
		if (d.kind === "pin") {
			target[d.pin * 2] = clamp01(x + d.dx);
			target[d.pin * 2 + 1] = clamp01(y + d.dy);
			if (reducedMotion) settleInstantly(d.pin);
		}
		kick();
	}

	function onUp(e: PointerEvent) {
		const d = drags.get(e.pointerId);
		if (!d) return;
		drags.delete(e.pointerId);
		if (d.kind === "pin" && draggingPin === d.pin) draggingPin = -1;
	}

	function onPinKey(e: KeyboardEvent, i: number) {
		const step = e.shiftKey ? 0.09 : 0.02;
		const dir: Record<string, [number, number]> = {
			ArrowLeft: [-1, 0],
			ArrowRight: [1, 0],
			ArrowUp: [0, -1],
			ArrowDown: [0, 1],
		};
		const m = dir[e.key];
		if (!m) return;
		e.preventDefault();
		e.stopPropagation();
		target[i * 2] = clamp01(target[i * 2] + m[0] * step);
		target[i * 2 + 1] = clamp01(target[i * 2 + 1] + m[1] * step);
		if (reducedMotion) settleInstantly(i);
		touched = true;
		kick();
	}

	function bindPin(el: HTMLButtonElement, i: number) {
		pinEls[i] = el;
		el.style.setProperty("--x", pos[i * 2].toFixed(4));
		el.style.setProperty("--y", pos[i * 2 + 1].toFixed(4));
		el.style.setProperty("--pin", oklabToCss(lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]));
		return {
			destroy() {
				if (pinEls[i] === el) pinEls[i] = null;
			},
		};
	}
</script>

<div
	bind:this={root}
	class="lab-smudge-mesh-gradient"
	class:failed
	role="presentation"
	onpointerdown={onFieldDown}
	onpointermove={onMove}
	onpointerup={onUp}
	onpointercancel={onUp}
	onlostpointercapture={onUp}
>
	<canvas bind:this={canvas} aria-hidden="true"></canvas>

	<p class="hint" class:gone={touched} aria-hidden="true">
		drag a pin <span>·</span> drag the field to smudge
	</p>

	{#each { length: pinCount } as _, i (i)}
		<button
			type="button"
			class="pin"
			class:held={draggingPin === i}
			aria-label={`Colour pin ${i + 1}. Arrow keys move it, Shift moves it further.`}
			use:bindPin={i}
			onpointerdown={(e) => onPinDown(e, i)}
			onpointermove={onMove}
			onpointerup={onUp}
			onpointercancel={onUp}
			onlostpointercapture={onUp}
			onkeydown={(e) => onPinKey(e, i)}
		></button>
	{/each}

	<div class="chips" role="group" aria-label="Palette">
		{#each PALETTE_NAMES as name (name)}
			<button
				type="button"
				class="chip"
				aria-pressed={palette === name}
				aria-label={`${name} palette`}
				onclick={() => {
					touched = true;
					applyPalette(name, false);
				}}
			>
				<span class="swatch" style:background={swatch(name)}></span>
				<span class="name">{name}</span>
			</button>
		{/each}
	</div>
</div>

<style>
	.lab-smudge-mesh-gradient {
		--smg-ink: #f6f9ff;
		--smg-shadow: rgb(6 12 48 / 0.42);
		--smg-glass: rgb(10 18 60 / 0.28);
		--smg-glass-edge: rgb(255 255 255 / 0.26);
		--smg-chip-on: rgb(255 255 255 / 0.94);
		--smg-chip-on-ink: #0b1238;
		position: absolute;
		inset: 0;
		overflow: hidden;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		cursor: crosshair;
		background: linear-gradient(160deg, #dff4ff 0%, #22c8f0 22%, #1748ff 55%, #0a2ee0 78%, #ff8fc0);
		font-family:
			ui-sans-serif,
			system-ui,
			-apple-system,
			"Segoe UI",
			sans-serif;
	}

	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}

	.failed canvas {
		display: none;
	}

	.hint {
		position: absolute;
		left: max(14px, 3cqmin);
		top: max(12px, 2.6cqmin);
		margin: 0;
		color: var(--smg-ink);
		font-size: 12px;
		font-weight: 500;
		letter-spacing: 0.04em;
		text-shadow: 0 1px 10px var(--smg-shadow);
		pointer-events: none;
		transition:
			opacity 600ms cubic-bezier(0.22, 1, 0.36, 1),
			translate 600ms cubic-bezier(0.22, 1, 0.36, 1);
	}

	.hint span {
		opacity: 0.6;
		padding-inline: 0.3em;
	}

	.hint.gone {
		opacity: 0;
		translate: 0 -6px;
	}

	.pin {
		position: absolute;
		left: 0;
		top: 0;
		width: 22px;
		height: 22px;
		padding: 0;
		border-radius: 50%;
		border: 2.5px solid #ffffff;
		background: var(--pin, #ffffff);
		box-shadow:
			0 0 0 1px rgb(8 14 50 / 0.24),
			0 6px 16px -4px rgb(8 14 50 / 0.5),
			inset 0 1px 2px rgb(255 255 255 / 0.55);
		transform: translate(calc(var(--x, 0.5) * 100cqw - 50%), calc(var(--y, 0.5) * 100cqh - 50%));
		cursor: grab;
		touch-action: none;
		outline: none;
		transition: scale 380ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.pin::before {
		content: "";
		position: absolute;
		inset: -12px;
		border-radius: 50%;
	}

	.pin.held {
		scale: 1.32;
		cursor: grabbing;
	}

	.pin:hover:not(.held) {
		scale: 1.12;
	}

	.pin:focus-visible::after {
		content: "";
		position: absolute;
		inset: -8px;
		border-radius: 50%;
		border: 2px solid #ffffff;
		box-shadow: 0 0 0 1px rgb(8 14 50 / 0.3);
	}

	.chips {
		position: absolute;
		left: 50%;
		bottom: max(14px, 3.4cqmin);
		translate: -50% 0;
		display: flex;
		gap: 4px;
		padding: 4px;
		border-radius: 999px;
		border: 1px solid var(--smg-glass-edge);
		background: var(--smg-glass);
		backdrop-filter: blur(16px) saturate(1.5);
		-webkit-backdrop-filter: blur(16px) saturate(1.5);
		box-shadow: 0 10px 30px -12px var(--smg-shadow);
		cursor: default;
	}

	.chip {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 5px 11px 5px 5px;
		border-radius: 999px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--smg-ink);
		font: inherit;
		font-size: 12px;
		font-weight: 500;
		letter-spacing: 0.03em;
		line-height: 1;
		cursor: pointer;
		transition:
			background-color 260ms cubic-bezier(0.22, 1, 0.36, 1),
			color 260ms cubic-bezier(0.22, 1, 0.36, 1),
			scale 300ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.chip:hover {
		background: rgb(255 255 255 / 0.14);
	}

	.chip:active {
		scale: 0.95;
	}

	.chip:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}

	.chip[aria-pressed="true"] {
		background: var(--smg-chip-on);
		color: var(--smg-chip-on-ink);
	}

	.swatch {
		width: 16px;
		height: 16px;
		border-radius: 50%;
		border: 1px solid rgb(255 255 255 / 0.7);
		flex: none;
	}

	@container (max-width: 340px) {
		.chip {
			padding: 5px;
		}
		.name {
			display: none;
		}
	}
</style>
