<!--
	Pixel ripple button: a real <button> whose face is a Canvas 2D grid of
	square cells. Hover sends soft rings out from the pointer, a press sends a
	strong ring that flips cells to ivory and leaves sparkles. The outer glow is
	a box-shadow driven by the summed energy of the live rings.
-->
<script lang="ts">
	import { frameLoop } from "../../loop.js";
	import type { ExperimentProps } from "../../types.js";
	import { CellField, type FieldTuning } from "./field.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	const cell = $derived(Math.round(Number(controls.cell ?? 5)));
	const tuning: FieldTuning = $derived({
		spread: Number(controls.spread ?? 1),
		decay: Number(controls.decay ?? 1),
		shimmer: Number(controls.shimmer ?? 0.5),
	});
	const glowGain = $derived(Number(controls.glow ?? 1));

	let button: HTMLButtonElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	let litCanvas: HTMLCanvasElement | undefined = $state();
	let size = $state({ w: 0, h: 0, dpr: 1 });
	let hovered = $state(false);

	const field = new CellField();

	// Spring state lives outside runes: it is written every frame.
	const pointer = { x: 0, y: 0, inside: false, lastSpawn: -1e9, sx: 0, sy: 0 };
	const hover = { x: 0, v: 0 };
	const press = { x: 1, v: 0, target: 1 };
	const glow = { x: 0, v: 0 };
	let clock = 0;

	function spring(s: { x: number; v: number }, target: number, k: number, c: number, dt: number) {
		const a = -k * (s.x - target) - c * s.v;
		s.v += a * dt;
		s.x += s.v * dt;
	}

	function local(e: PointerEvent) {
		if (!canvas) return { x: 0, y: 0 };
		const rect = canvas.getBoundingClientRect();
		const sx = canvas.clientWidth / (rect.width || 1);
		const sy = canvas.clientHeight / (rect.height || 1);
		return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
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

	function paint(target: HTMLCanvasElement | undefined, lift: number, dynamic: boolean) {
		const ctx = target?.getContext("2d");
		if (!ctx) return;
		field.render(ctx, tuning, {
			time: clock,
			hover: dynamic ? hover.x : 0,
			pointerX: pointer.x,
			pointerY: pointer.y,
			lift,
			dynamic,
		});
	}

	function applyStyle() {
		if (!button) return;
		const g = Math.max(0, glow.x) * glowGain;
		button.style.setProperty("--prb-glow", g.toFixed(3));
		button.style.setProperty("--prb-scale", press.x.toFixed(4));
	}

	// Backing store follows the box; any size, cell or tuning change repaints once.
	$effect(() => {
		if (!canvas || size.w === 0) return;
		const wd = Math.round(size.w * size.dpr);
		const hd = Math.round(size.h * size.dpr);
		for (const c of [canvas, litCanvas]) {
			if (!c) continue;
			c.width = wd;
			c.height = hd;
		}
		field.resize(wd, hd, cell, size.dpr);
		void tuning;
		paint(canvas, 0, !reducedMotion);
		if (reducedMotion) paint(litCanvas, 0.34, false);
	});

	// Reduced motion: no rings, no springs; the lit layer fades in on hover.
	$effect(() => {
		if (!reducedMotion || !button) return;
		field.ripples = [];
		field.sparkles = [];
		press.x = 1;
		glow.x = hovered ? 0.45 : 0;
		applyStyle();
	});

	$effect(() => {
		if (!active || reducedMotion || size.w === 0) return;
		return frameLoop((t, dtMs) => {
			const dt = Math.min(dtMs, 50) / 1000;
			clock = t;
			spring(hover, pointer.inside ? 1 : 0, 60, 14, dt);
			spring(press, press.target, 520, 22, dt);
			const energy = field.energy(t, tuning);
			spring(glow, 0.22 + hover.x * 0.18 + Math.min(energy, 1.6) * 0.55, 90, 16, dt);
			paint(canvas, 0, true);
			applyStyle();
		});
	});

	function spawn(x: number, y: number, strong: boolean) {
		if (reducedMotion) return;
		field.spawn(x, y, clock || performance.now(), strong);
	}

	function onEnter(e: PointerEvent) {
		hovered = true;
		const p = local(e);
		pointer.x = p.x;
		pointer.y = p.y;
		pointer.inside = true;
		pointer.sx = p.x;
		pointer.sy = p.y;
		pointer.lastSpawn = performance.now();
		spawn(p.x, p.y, false);
	}

	function onMove(e: PointerEvent) {
		const p = local(e);
		pointer.x = p.x;
		pointer.y = p.y;
		const now = performance.now();
		const moved = Math.hypot(p.x - pointer.sx, p.y - pointer.sy);
		if (now - pointer.lastSpawn > 170 && moved > 14) {
			pointer.lastSpawn = now;
			pointer.sx = p.x;
			pointer.sy = p.y;
			spawn(p.x, p.y, false);
		}
	}

	function onLeave() {
		hovered = false;
		pointer.inside = false;
		press.target = 1;
	}

	function onDown(e: PointerEvent) {
		if (e.button !== 0) return;
		const p = local(e);
		press.target = 0.955;
		spawn(p.x, p.y, true);
	}

	function onUp() {
		press.target = 1;
		// A light kick so the release overshoots a touch.
		press.v += 0.6;
	}

	function onKey(e: KeyboardEvent) {
		if (e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
		press.target = 0.955;
		spawn(size.w / 2, size.h / 2, true);
	}

	function onKeyUp(e: KeyboardEvent) {
		if (e.key !== "Enter" && e.key !== " ") return;
		press.target = 1;
		press.v += 0.6;
	}
</script>

<div class="lab-pixel-ripple" data-still={reducedMotion}>
	<button
		bind:this={button}
		type="button"
		class="btn"
		data-hover={hovered}
		onpointerenter={onEnter}
		onpointermove={onMove}
		onpointerleave={onLeave}
		onpointerdown={onDown}
		onpointerup={onUp}
		onpointercancel={onUp}
		onkeydown={onKey}
		onkeyup={onKeyUp}
		onblur={() => (press.target = 1)}
	>
		<span class="face">
			<canvas bind:this={canvas} class="cells" aria-hidden="true"></canvas>
			<canvas bind:this={litCanvas} class="cells lit" aria-hidden="true"></canvas>
			<span class="bevel" aria-hidden="true"></span>
		</span>
		<span class="label">
			Start building
			<svg class="arrow" viewBox="0 0 9 9" aria-hidden="true" shape-rendering="crispEdges">
				<rect x="0" y="4" width="7" height="1" />
				<rect x="4" y="1" width="1" height="1" />
				<rect x="5" y="2" width="1" height="1" />
				<rect x="6" y="3" width="1" height="1" />
				<rect x="7" y="4" width="1" height="1" />
				<rect x="6" y="5" width="1" height="1" />
				<rect x="5" y="6" width="1" height="1" />
				<rect x="4" y="7" width="1" height="1" />
			</svg>
		</span>
	</button>
	<p class="hint" aria-hidden="true">hover · click · tab then enter</p>
</div>

<style>
	.lab-pixel-ripple {
		--prb-ink: #f8f3e6;
		--prb-edge: #120f52;
		--prb-halo: 58, 84, 255;
		--prb-hint: rgba(226, 228, 255, 0.45);
		--prb-focus: #f8f3e6;
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: clamp(18px, 6cqmin, 40px);
		padding: 6cqmin;
		font-family:
			ui-sans-serif,
			system-ui,
			-apple-system,
			"Segoe UI",
			sans-serif;
	}
	:global([data-lab-stage="light"]) .lab-pixel-ripple {
		--prb-hint: rgba(18, 16, 70, 0.48);
		--prb-focus: #1b1772;
	}

	.btn {
		--prb-glow: 0.22;
		--prb-scale: 1;
		position: relative;
		width: min(84cqw, 360px);
		aspect-ratio: 3.15 / 1;
		min-height: 72px;
		padding: 0;
		margin: 0;
		border: 1px solid var(--prb-edge);
		border-radius: 26px;
		background: #1b1772;
		color: var(--prb-ink);
		cursor: pointer;
		transform: scale(var(--prb-scale));
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		box-shadow:
			0 0 calc(18px + 70px * var(--prb-glow)) calc(2px + 16px * var(--prb-glow))
				rgba(var(--prb-halo), calc(0.16 + 0.42 * var(--prb-glow))),
			0 18px 30px -16px rgba(16, 12, 90, 0.55),
			0 2px 0 0 rgba(12, 10, 60, 0.9);
	}
	.btn:focus {
		outline: none;
	}
	.btn:focus-visible {
		outline: 2px solid var(--prb-focus);
		outline-offset: 6px;
	}

	.face {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		overflow: hidden;
		isolation: isolate;
	}
	.cells {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		image-rendering: pixelated;
	}
	.lit {
		display: none;
	}
	/* Thick moulded edge: lit top lip, heavy bottom rim, soft vignette at the ends. */
	.bevel {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		pointer-events: none;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.28),
			inset 0 -5px 0 rgba(10, 8, 58, 0.55),
			inset 0 -9px 14px -6px rgba(10, 8, 58, 0.5),
			inset 10px 0 18px -12px rgba(10, 8, 58, 0.6),
			inset -10px 0 18px -12px rgba(10, 8, 58, 0.6);
	}

	.label {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.55em;
		font-size: clamp(17px, 2.2cqw + 9px, 22px);
		font-weight: 650;
		letter-spacing: -0.015em;
		line-height: 1;
		text-shadow:
			0 1px 0 rgba(12, 10, 60, 0.7),
			0 0 14px rgba(12, 10, 80, 0.55);
		pointer-events: none;
	}
	.arrow {
		width: 0.9em;
		height: 0.9em;
		fill: currentColor;
		filter: drop-shadow(0 1px 0 rgba(12, 10, 60, 0.7));
		transition: transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.btn[data-hover="true"] .arrow,
	.btn:focus-visible .arrow {
		transform: translateX(0.22em);
	}

	.hint {
		margin: 0;
		font-family: ui-monospace, "SF Mono", Menlo, monospace;
		font-size: 11px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--prb-hint);
	}

	/* Reduced motion: a still face, and an evenly lit layer that fades on hover. */
	.lab-pixel-ripple[data-still="true"] .lit {
		display: block;
		opacity: 0;
		transition: opacity 260ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.lab-pixel-ripple[data-still="true"] .btn[data-hover="true"] .lit,
	.lab-pixel-ripple[data-still="true"] .btn:focus-visible .lit {
		opacity: 1;
	}
	.lab-pixel-ripple[data-still="true"] .btn {
		transition: box-shadow 260ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.lab-pixel-ripple[data-still="true"] .arrow {
		transition: none;
	}
</style>
