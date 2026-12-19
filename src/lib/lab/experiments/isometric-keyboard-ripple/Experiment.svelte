<!--
	Isometric keyboard ripple: an SVG line-art key deck. Each key is a group
	with a side silhouette, a shaded right face and a top face; a press moves
	the top face down the iso z axis and rebuilds the sides. Depth comes from
	one damped spring per key, kicked by the press and by impulses scheduled to
	neighbours at distance / speed.
-->
<script lang="ts">
	import { untrack } from "svelte";
	import { frameLoop } from "../../loop.js";
	import type { ExperimentProps } from "../../types.js";
	import {
		CAP_H,
		S,
		ZK,
		bounds,
		buildKeys,
		caseBody,
		caseTop,
		distToCell,
		etch,
		hull,
		pts,
		strip,
		unIso,
		well,
		type Pt,
	} from "./deck.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	/* ---- static geometry ---- */
	const keys = buildKeys();
	const N = keys.length;
	const byCode = new Map(keys.map((k, i) => [k.code, i]));
	const box = bounds([...caseBody, ...keys.flatMap((k) => k.top)]);
	const PAD = 26;
	const viewBox = `${(box.x - PAD).toFixed(1)} ${(box.y - PAD).toFixed(1)} ${(box.w + PAD * 2).toFixed(1)} ${(box.h + PAD * 2).toFixed(1)}`;
	const topRest = keys.map((k) => pts(k.top));
	const sideRest = keys.map((k) => pts(hull([...k.foot, ...k.top])));
	const rightRest = keys.map((k) => facePts(k.rightFoot, k.rightTop, 0));
	const legendZ = -CAP_H * S * ZK;

	function facePts(foot: [Pt, Pt], top: [Pt, Pt], dy: number): string {
		return pts([foot[0], foot[1]]) + pts([top[1], top[0]], dy);
	}

	/* ---- tunables: panel values seed local state, the in-piece bar overrides ---- */
	let intensity = $state(1);
	let theme = $state("blueprint");
	$effect(() => {
		intensity = Number(controls.intensity ?? 1);
	});
	$effect(() => {
		theme = String(controls.theme ?? "blueprint");
	});
	const speed = $derived(Number(controls.speed ?? 12));
	const damping = $derived(Number(controls.damping ?? 0.4));
	const autotype = $derived(controls.autotype !== false);

	/** Travel of a fully pressed cap, in SVG units on screen. */
	const travel = $derived(Math.min(CAP_H - 0.06, 0.36 * intensity) * S * ZK);
	const reach = $derived(1.6 + 3.6 * intensity);

	/* ---- per-key spring state (plain typed arrays, never reactive) ---- */
	const x = new Float32Array(N);
	const v = new Float32Array(N);
	const shown = new Float32Array(N);
	const hold = new Float32Array(N);
	let hover = -1;
	let pointerKey = -1;
	const typed = new Set<number>();
	type Kick = { i: number; at: number; amp: number };
	let queue: Kick[] = [];
	const releases: { i: number; at: number }[] = [];

	let svg: SVGSVGElement | undefined = $state();
	let topEls: SVGGElement[] = [];
	let sideEls: SVGPolygonElement[] = [];
	let rightEls: SVGPolygonElement[] = [];

	/* Element handles for the per-frame writes, collected once the deck exists. */
	$effect(() => {
		if (!svg) return;
		topEls = [...svg.querySelectorAll<SVGGElement>("g.cap")];
		sideEls = [...svg.querySelectorAll<SVGPolygonElement>("polygon.side")];
		rightEls = [...svg.querySelectorAll<SVGPolygonElement>("polygon.right")];
		untrack(() => {
			for (let i = 0; i < N; i++) render(i);
		});
	});
	const downFlag = new Uint8Array(N);

	let status = $state("rest");
	let lastKey = $state("—");
	let quietUntil = 0;

	const K = 430;

	function render(i: number) {
		const dz = Math.max(-0.3, Math.min(1.12, x[i])) * travel;
		shown[i] = x[i];
		const k = keys[i];
		topEls[i]?.setAttribute("transform", `translate(0 ${dz.toFixed(2)})`);
		const topNow: Pt[] = k.top.map(([a, b]) => [a, b + dz]);
		sideEls[i]?.setAttribute("points", pts(hull([...k.foot, ...topNow])));
		rightEls[i]?.setAttribute("points", facePts(k.rightFoot, k.rightTop, dz));
		const group = topEls[i]?.parentElement;
		group?.style.setProperty("--d", Math.max(0, Math.min(1, x[i])).toFixed(3));
		const down = x[i] > 0.5 ? 1 : 0;
		if (down !== downFlag[i]) {
			downFlag[i] = down;
			group?.setAttribute("data-down", String(down));
		}
	}

	function target(i: number): number {
		return Math.max(hold[i], hover === i ? 0.24 : 0);
	}

	/** Under reduced motion there is no spring and no wave: snap to target. */
	function snap(i: number) {
		x[i] = target(i);
		v[i] = 0;
		render(i);
	}

	function press(i: number, strength: number, now: number) {
		hold[i] = 1;
		lastKey = keys[i].legend || keys[i].code.replace(/^(Key|Digit)/, "").toLowerCase();
		if (reducedMotion) {
			snap(i);
			return;
		}
		v[i] += 14 * strength;
		const src = keys[i];
		const r = reach * (0.55 + 0.45 * strength);
		const next: Kick[] = [];
		for (let j = 0; j < N; j++) {
			if (j === i) continue;
			const d = distToCell(src, keys[j].cx, keys[j].cy);
			if (d >= r) continue;
			const f = Math.pow(1 - d / r, 1.35);
			next.push({ i: j, at: now + (d / speed) * 1000, amp: 30 * f * strength });
		}
		queue = queue.concat(next);
	}

	function release(i: number) {
		hold[i] = 0;
		if (reducedMotion) snap(i);
	}

	/* ---- the simulation tick ---- */
	let autoIdx = 0;
	let autoNext = 0;
	const PHRASE = "press a key and the deck answers. ";

	function step(now: number, dtMs: number) {
		if (queue.length) {
			const rest: Kick[] = [];
			for (const q of queue) {
				if (q.at <= now) v[q.i] += q.amp;
				else rest.push(q);
			}
			queue = rest;
		}
		for (let r = releases.length - 1; r >= 0; r--) {
			if (releases[r].at <= now) {
				const i = releases[r].i;
				releases.splice(r, 1);
				if (!typed.has(i) && pointerKey !== i) hold[i] = 0;
			}
		}
		if (autotype && now > quietUntil && pointerKey < 0 && typed.size === 0) {
			if (autoNext === 0) autoNext = now + 1200;
			if (now >= autoNext) {
				const ch = PHRASE[autoIdx % PHRASE.length];
				autoIdx++;
				const code = ch === " " ? "Space" : ch === "." ? "Period" : `Key${ch.toUpperCase()}`;
				const i = byCode.get(code);
				if (i !== undefined) {
					press(i, 0.45, now);
					releases.push({ i, at: now + 95 });
				}
				const endOfPhrase = autoIdx % PHRASE.length === 0;
				autoNext = now + (endOfPhrase ? 3200 : 150 + ((autoIdx * 97) % 7) * 28);
			}
		} else {
			autoNext = 0;
		}

		const dt = Math.min(dtMs, 50) / 1000;
		const subs = Math.max(1, Math.ceil(dt / (1 / 240)));
		const h = dt / subs;
		const c = 2 * damping * Math.sqrt(K);
		let moving = 0;
		for (let i = 0; i < N; i++) {
			const tg = target(i);
			if (Math.abs(x[i] - tg) < 0.0008 && Math.abs(v[i]) < 0.004) {
				if (x[i] !== tg) {
					x[i] = tg;
					v[i] = 0;
					render(i);
				}
				continue;
			}
			moving++;
			for (let s = 0; s < subs; s++) {
				v[i] += (K * (tg - x[i]) - c * v[i]) * h;
				x[i] += v[i] * h;
			}
			if (x[i] > 1.15) {
				x[i] = 1.15;
				v[i] = Math.min(v[i], 0);
			} else if (x[i] < -0.35) {
				x[i] = -0.35;
				v[i] = Math.max(v[i], 0);
			}
			if (Math.abs(x[i] - shown[i]) > 0.0015) render(i);
		}
		const s = moving > 2 || queue.length ? "ripple" : moving ? "press" : "rest";
		if (s !== status) status = s;
	}

	$effect(() => {
		if (!active || reducedMotion) return;
		return frameLoop((t, dt) => step(t, dt));
	});

	/* Leaving reduced motion mid-press or entering it mid-wave: settle cleanly. */
	$effect(() => {
		if (!reducedMotion) return;
		untrack(() => {
			queue = [];
			for (let i = 0; i < N; i++) snap(i);
			status = "rest";
		});
	});

	/* Re-render every key when travel changes (intensity slider). */
	$effect(() => {
		void travel;
		untrack(() => {
			for (let i = 0; i < N; i++) render(i);
		});
	});

	/* ---- pointer ---- */
	function keyAt(e: PointerEvent): number {
		const ctm = svg?.getScreenCTM();
		if (!svg || !ctm) return -1;
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
		const [gx, gy] = unIso(p.x, p.y, CAP_H * 0.6);
		for (let i = 0; i < N; i++) {
			const k = keys[i];
			if (gx >= k.x0 && gx < k.x1 && gy >= k.y0 && gy < k.y1) return i;
		}
		return -1;
	}

	function setHover(i: number) {
		if (i === hover) return;
		const prev = hover;
		hover = i;
		if (reducedMotion) {
			if (prev >= 0) snap(prev);
			if (i >= 0) snap(i);
		}
	}

	function onMove(e: PointerEvent) {
		const i = keyAt(e);
		setHover(i);
		if (pointerKey >= 0 && i >= 0 && i !== pointerKey) {
			release(pointerKey);
			pointerKey = i;
			press(i, 0.6, performance.now());
		}
		if (i >= 0 || pointerKey >= 0) quietUntil = performance.now() + 4000;
	}

	function onDown(e: PointerEvent) {
		const i = keyAt(e);
		if (i < 0) return;
		svg?.setPointerCapture(e.pointerId);
		quietUntil = performance.now() + 4000;
		pointerKey = i;
		press(i, 1, performance.now());
	}

	function onUp() {
		if (pointerKey >= 0) release(pointerKey);
		pointerKey = -1;
	}

	function onLeave() {
		if (pointerKey < 0) setHover(-1);
	}

	/* ---- physical keyboard ---- */
	$effect(() => {
		if (!active) return;
		const isField = (t: EventTarget | null) =>
			t instanceof HTMLElement &&
			(t.isContentEditable || /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(t.tagName));
		const down = (e: KeyboardEvent) => {
			if (e.metaKey || e.ctrlKey || e.altKey || isField(e.target)) return;
			const i = byCode.get(e.code);
			if (i === undefined || e.code === "Tab") return;
			if (e.code === "Space") e.preventDefault();
			quietUntil = performance.now() + 4000;
			if (e.repeat || typed.has(i)) return;
			typed.add(i);
			press(i, 1, performance.now());
		};
		const up = (e: KeyboardEvent) => {
			const i = byCode.get(e.code);
			if (i === undefined || !typed.has(i)) return;
			typed.delete(i);
			if (pointerKey !== i) release(i);
		};
		const blur = () => {
			for (const i of typed) release(i);
			typed.clear();
		};
		window.addEventListener("keydown", down);
		window.addEventListener("keyup", up);
		window.addEventListener("blur", blur);
		return () => {
			window.removeEventListener("keydown", down);
			window.removeEventListener("keyup", up);
			window.removeEventListener("blur", blur);
			blur();
		};
	});

	const nextTheme = $derived(theme === "blueprint" ? "graphite" : "blueprint");
</script>

<div class="root" data-theme={theme} data-still={reducedMotion}>
	<div class="hud" aria-hidden="true">
		<span>iso deck · {N} keys</span>
		<span class="state" data-state={status}>{status} · {lastKey}</span>
	</div>

	<svg
		bind:this={svg}
		class="deck"
		{viewBox}
		preserveAspectRatio="xMidYMid meet"
		aria-hidden="true"
		onpointermove={onMove}
		onpointerdown={onDown}
		onpointerup={onUp}
		onpointercancel={onUp}
		onpointerleave={onLeave}
	>
		<polygon class="case-side" points={pts(caseBody)} />
		<polygon class="case-top" points={pts(caseTop)} />
		<polygon class="well" points={pts(well)} />
		<polygon class="strip" points={pts(strip)} />
		<text class="etch" transform="matrix(1 0.5 -1 0.5 0 0)" x={etch.x} y={etch.y}>
			deck/05 — line study
		</text>

		{#each keys as k, i (k.code)}
			<g class="key" data-down={String(downFlag[i])}>
				<polygon class="side" points={sideRest[i]} />
				<polygon class="right" points={rightRest[i]} />
				<g class="cap">
					<polygon class="top" points={topRest[i]} />
					{#if k.legend}
						<text class="legend" transform="matrix(1 0.5 -1 0.5 0 {legendZ})" x={k.lx} y={k.ly}>
							{k.legend}
						</text>
					{/if}
				</g>
			</g>
		{/each}
	</svg>

	<div class="bar">
		<label class="range">
			<span>intensity</span>
			<input type="range" min="0.3" max="1.6" step="0.05" bind:value={intensity} />
			<output>{intensity.toFixed(2)}</output>
		</label>
		<button
			type="button"
			class="toggle"
			aria-label="Theme: {theme}. Switch to {nextTheme}"
			onclick={() => (theme = nextTheme)}
		>
			{theme}
		</button>
	</div>
</div>

<style>
	.root {
		--paper: #e3eaf3;
		--grid-minor: rgba(36, 70, 140, 0.07);
		--grid-major: rgba(36, 70, 140, 0.13);
		--ink: #23438a;
		--ink-soft: rgba(35, 67, 138, 0.42);
		--cap: #f5f8fc;
		--cap-down: #c4d4ee;
		--side: #dbe3ef;
		--shade: #c6d3e6;
		--case: #edf2f8;
		--case-side: #d5deea;
		--well: #e6edf6;
		--line: 1;
		--font: ui-monospace, monospace;
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: clamp(4px, 1.5cqmin, 14px);
		padding: clamp(10px, 3cqmin, 28px);
		background-color: var(--paper);
		background-image:
			linear-gradient(var(--grid-major) 1px, transparent 1px),
			linear-gradient(90deg, var(--grid-major) 1px, transparent 1px),
			linear-gradient(var(--grid-minor) 1px, transparent 1px),
			linear-gradient(90deg, var(--grid-minor) 1px, transparent 1px);
		background-size:
			80px 80px,
			80px 80px,
			16px 16px,
			16px 16px;
		background-position: center;
		color: var(--ink);
		font-family: var(--font);
		font-size: clamp(10px, 1.6cqmin, 12px);
		letter-spacing: 0.04em;
		overflow: hidden;
		transition:
			background-color 0.45s ease,
			color 0.45s ease;
	}
	.root[data-theme="graphite"] {
		--paper: #121314;
		--grid-minor: transparent;
		--grid-major: transparent;
		--ink: #c3c7cc;
		--ink-soft: rgba(195, 199, 204, 0.32);
		--cap: #1c1e20;
		--cap-down: #3a3e44;
		--side: #161719;
		--shade: #0d0e0f;
		--case: #17181a;
		--case-side: #0e0f10;
		--well: #141517;
		background-image: radial-gradient(rgba(255, 255, 255, 0.07) 1px, transparent 1.2px);
		background-size: 18px 18px;
	}
	.root[data-still="true"],
	.root[data-still="true"] * {
		transition: none !important;
	}

	.hud {
		display: flex;
		justify-content: space-between;
		gap: 1em;
		color: var(--ink-soft);
		white-space: nowrap;
	}
	.state {
		color: var(--ink);
	}
	.state[data-state="rest"] {
		color: var(--ink-soft);
	}

	.deck {
		width: 100%;
		height: 100%;
		min-height: 0;
		overflow: visible;
		touch-action: none;
		cursor: crosshair;
	}
	polygon {
		stroke: var(--ink);
		stroke-width: var(--line);
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
		transition:
			fill 0.45s ease,
			stroke 0.45s ease;
	}
	.case-side {
		fill: var(--case-side);
	}
	.case-top {
		fill: var(--case);
	}
	.well {
		fill: var(--well);
		stroke: var(--ink-soft);
	}
	.strip {
		fill: none;
		stroke: var(--ink-soft);
	}
	.side {
		fill: var(--side);
	}
	.right {
		fill: var(--shade);
		stroke: none;
	}
	.top {
		fill: color-mix(in oklab, var(--cap-down) calc(var(--d, 0) * 100%), var(--cap));
		transition: stroke 0.45s ease;
	}
	.key[data-down="1"] .top {
		stroke-width: 1.6;
	}
	text {
		font-family: var(--font);
		fill: var(--ink);
		user-select: none;
		pointer-events: none;
	}
	.legend {
		font-size: 8.5px;
		letter-spacing: 0.06em;
	}
	.etch {
		font-size: 9px;
		letter-spacing: 0.22em;
		fill: var(--ink-soft);
	}

	.bar {
		display: flex;
		align-items: center;
		gap: clamp(8px, 2cqmin, 18px);
		min-width: 0;
	}
	.range {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 0.9em;
		min-width: 0;
	}
	.range span,
	output {
		color: var(--ink-soft);
	}
	output {
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	input[type="range"] {
		flex: 1;
		min-width: 60px;
		appearance: none;
		background: transparent;
		height: 22px;
		margin: 0;
	}
	input[type="range"]::-webkit-slider-runnable-track {
		height: 1px;
		background: var(--ink);
	}
	input[type="range"]::-moz-range-track {
		height: 1px;
		background: var(--ink);
	}
	input[type="range"]::-webkit-slider-thumb {
		appearance: none;
		width: 13px;
		height: 13px;
		margin-top: -6px;
		border-radius: 50%;
		border: 1px solid var(--ink);
		background: var(--paper);
	}
	input[type="range"]::-moz-range-thumb {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		border: 1px solid var(--ink);
		background: var(--paper);
	}
	input[type="range"]:focus-visible {
		outline: 1px dashed var(--ink);
		outline-offset: 3px;
	}
	.toggle {
		font: inherit;
		color: var(--ink);
		background: transparent;
		border: 1px solid var(--ink-soft);
		border-radius: 6px;
		padding: 0.45em 0.9em;
		cursor: pointer;
		min-width: 9.5ch;
	}
	.toggle:hover {
		border-color: var(--ink);
	}
	.toggle:focus-visible {
		outline: 1px dashed var(--ink);
		outline-offset: 3px;
	}
</style>
