<!--
	Pendulum Toggle: a quiet/ring switch built as a desk cradle in a glass tube.
	Every material is CSS (radial-gradient steel, layered-gradient glass, conic
	brass bezel). A small damped-pendulum integrator (cradle.ts) runs in rAF and
	writes rotate() to the hanging elements; the switch commits on the impact
	that sends the far ball out. Reduced motion: no swing, instant flip, eased
	needle, one highlight pulse.
-->
<script lang="ts">
	import type { ExperimentProps } from "../../types.js";
	import { frameLoop } from "../../loop.js";
	import { Cradle, type CradleParams } from "./cradle.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	// Layout, in box units (the box is 100 x 110 units, 1 unit = --u).
	const ROD_Y = 46;
	const LEN = 24;
	const TUBE_X = 4;
	const TUBE_Y = 42;
	const MAX_ANGLE = (42 * Math.PI) / 180;
	const NEEDLE = 40; // needle rest angle, degrees either side of 12 o'clock
	const BASE_PERIOD = 0.78; // seconds, one full swing at pace 1

	const count = $derived(Math.round(Number(controls.balls ?? 5)));
	const swingDeg = $derived(Number(controls.swing ?? 34));
	const pace = $derived(Number(controls.pace ?? 1));
	const drag = $derived(Number(controls.drag ?? 0.22));
	const restitution = $derived(Number(controls.restitution ?? 0.985));
	const enamel = $derived(String(controls.enamel ?? "#134a3e"));

	const ballD = $derived(Math.min(11, 58 / count));
	const restX = $derived(
		Array.from({ length: count }, (_, i) => 50 + (i - (count - 1) / 2) * ballD)
	);

	// Gauge scale, in the face's -50..50 viewBox.
	const ticks = Array.from({ length: 21 }, (_, i) => {
		const deg = -50 + i * 5;
		const major = i % 10 === 0;
		const a = (deg * Math.PI) / 180;
		const r0 = major ? 33 : i % 2 === 0 ? 37 : 39;
		const r1 = 44;
		return {
			x1: r0 * Math.sin(a),
			y1: -r0 * Math.cos(a),
			x2: r1 * Math.sin(a),
			y2: -r1 * Math.cos(a),
			major,
		};
	});

	let checked = $state(false);
	let pulse = $state(0);
	let pressed = $state<"quiet" | "ring" | null>(null);

	let root: HTMLDivElement | undefined = $state();
	let box: HTMLDivElement | undefined = $state();
	let needleEl: SVGGElement | undefined = $state();

	// Animation state lives outside the reactive graph: the loop writes the DOM.
	let cradle = new Cradle(5);
	let hangers: HTMLElement[] = [];
	let balls: HTMLElement[] = [];
	let shadows: HTMLElement[] = [];
	let armed: boolean | null = null;
	let awake = false;
	let needle = -NEEDLE;
	let needleVel = 0;
	let jolt = 0;

	function params(): CradleParams {
		return {
			omega0: (2 * Math.PI * pace) / BASE_PERIOD,
			drag: 0.04 + drag * 1.4,
			restitution,
			spacing: ballD / LEN,
		};
	}

	function writePose() {
		for (let i = 0; i < hangers.length; i++) {
			const t = cradle.theta[i] ?? 0;
			hangers[i]!.style.transform = `rotate(${-t}rad)`;
			balls[i]!.style.transform = `rotate(${t}rad)`;
			const lift = 1 - Math.cos(t);
			shadows[i]!.style.transform =
				`translateX(calc(${(LEN * Math.sin(t)).toFixed(3)} * var(--u))) scaleX(${(1 + lift * 2.2).toFixed(3)})`;
			shadows[i]!.style.opacity = Math.max(0, 1 - lift * 5).toFixed(3);
		}
	}

	function writeNeedle() {
		if (needleEl) needleEl.style.transform = `rotate(${needle.toFixed(2)}deg)`;
	}

	// Rebuild the chain when the ball count changes (after the DOM has the new nodes).
	$effect(() => {
		const n = count;
		if (!root) return;
		hangers = [...root.querySelectorAll<HTMLElement>(".hanger")];
		balls = [...root.querySelectorAll<HTMLElement>(".ball")];
		shadows = [...root.querySelectorAll<HTMLElement>(".floor-shadow")];
		cradle = new Cradle(n);
		armed = null;
		writePose();
	});

	// Reduced motion: chain at rest, needle eased by CSS to the committed value.
	$effect(() => {
		const target = checked ? NEEDLE : -NEEDLE;
		if (!reducedMotion) {
			awake = true;
			return;
		}
		cradle.reset();
		armed = null;
		writePose();
		needle = target;
		needleVel = 0;
		writeNeedle();
	});

	function commit(strength: number) {
		if (armed !== null) {
			checked = armed;
			armed = null;
		}
		jolt = Math.max(jolt, strength);
	}

	function tick(dtMs: number) {
		if (!awake) return;
		const dt = dtMs / 1000;
		cradle.step(dt, params(), commit);
		if (jolt > 0) {
			// each clack shivers the gauge a little
			needleVel += (Math.random() < 0.5 ? -1 : 1) * jolt * 9;
			jolt = 0;
		}
		const target = checked ? NEEDLE : -NEEDLE;
		const sub = Math.max(1, Math.ceil(dt / 0.004));
		const h = dt / sub;
		for (let s = 0; s < sub; s++) {
			needleVel += (-170 * (needle - target) - 8.5 * needleVel) * h;
			needle += needleVel * h;
		}
		writePose();
		writeNeedle();
		if (cradle.atRest() && Math.abs(needle - target) < 0.02 && Math.abs(needleVel) < 0.05) {
			cradle.reset();
			needle = target;
			needleVel = 0;
			writePose();
			writeNeedle();
			awake = false;
		}
	}

	$effect(() => {
		if (!active || reducedMotion) return;
		return frameLoop((_, dt) => tick(dt));
	});

	/**
	 * Swing the ball on the far side from `target` into the chain. `scale` < 1 is
	 * the soft swing of the side keys. The ball starts part-way down its arc with
	 * the speed it would have there, so the clack lands within a few frames.
	 */
	function strike(target: boolean, scale: number) {
		if (reducedMotion) {
			armed = null;
			if (checked !== target) {
				checked = target;
				pulse++;
			}
			return;
		}
		const p = params();
		const side = target ? 0 : count - 1;
		const sign = target ? -1 : 1;
		const amp = Math.min(MAX_ANGLE, ((swingDeg * Math.PI) / 180) * scale);
		const start = amp * 0.45;
		const speed = Math.sqrt(2 * p.omega0 * p.omega0 * (Math.cos(start) - Math.cos(amp)));
		if (cradle.held === side) cradle.held = -1;
		cradle.theta[side] = sign * start;
		cradle.omega[side] = -sign * speed;
		armed = target;
		awake = true;
	}

	function toggle() {
		strike(!(armed ?? checked), 1);
	}

	// ---- drag an outer ball out and let go ----
	let grip: {
		idx: number;
		id: number;
		px: number;
		py: number;
		x0: number;
		y0: number;
		offset: number;
		dragging: boolean;
		last: number;
		lastT: number;
		vel: number;
	} | null = null;
	let swallowClick = false;

	function angleAt(x: number, y: number, g: { px: number; py: number }) {
		return Math.atan2(x - g.px, y - g.py);
	}

	function onPointerDown(e: PointerEvent) {
		if (reducedMotion || !box || e.button !== 0) return;
		const el = (e.target as Element).closest<HTMLElement>("[data-grip]");
		if (!el) return;
		const idx = Number(el.dataset.grip);
		const rect = box.getBoundingClientRect();
		const u = rect.width / 100;
		const g = {
			px: rect.left + (restX[idx] ?? 50) * u,
			py: rect.top + ROD_Y * u,
		};
		const ballAngle = cradle.theta[idx] ?? 0;
		grip = {
			idx,
			id: e.pointerId,
			...g,
			x0: e.clientX,
			y0: e.clientY,
			offset: ballAngle - angleAt(e.clientX, e.clientY, g),
			dragging: false,
			last: ballAngle,
			lastT: e.timeStamp,
			vel: 0,
		};
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}

	function onPointerMove(e: PointerEvent) {
		if (!grip || e.pointerId !== grip.id) return;
		if (!grip.dragging) {
			if (Math.hypot(e.clientX - grip.x0, e.clientY - grip.y0) < 5) return;
			grip.dragging = true;
			cradle.held = grip.idx;
			cradle.omega[grip.idx] = 0;
			awake = true;
		}
		let t = angleAt(e.clientX, e.clientY, grip) + grip.offset;
		// the end balls only lift outward; inward they would push through the chain
		t = grip.idx === 0 ? Math.min(0, Math.max(-MAX_ANGLE, t)) : Math.max(0, Math.min(MAX_ANGLE, t));
		const dt = Math.max(1, e.timeStamp - grip.lastT) / 1000;
		grip.vel = grip.vel * 0.6 + ((t - grip.last) / dt) * 0.4;
		grip.last = t;
		grip.lastT = e.timeStamp;
		cradle.theta[grip.idx] = t;
	}

	function onPointerUp(e: PointerEvent) {
		if (!grip || e.pointerId !== grip.id) return;
		const g = grip;
		grip = null;
		if (!g.dragging) return;
		swallowClick = e.type === "pointerup";
		cradle.held = -1;
		const t = cradle.theta[g.idx] ?? 0;
		cradle.omega[g.idx] = Math.max(-6, Math.min(6, g.vel));
		// a lifted left ball sends the right one out: ring; and the reverse
		if (Math.abs(t) > (4 * Math.PI) / 180) armed = g.idx === 0;
		awake = true;
	}

	function onClick() {
		if (swallowClick) {
			swallowClick = false;
			return;
		}
		toggle();
	}

	let releaseTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => () => clearTimeout(releaseTimer));

	function press(which: "quiet" | "ring") {
		pressed = which;
		strike(which === "ring", 0.55);
		clearTimeout(releaseTimer);
		releaseTimer = setTimeout(() => {
			if (pressed === which) pressed = null;
		}, 150);
	}
</script>

<div
	class="lab-pendulum-toggle"
	bind:this={root}
	data-paused={!active}
	data-still={reducedMotion}
	data-state={checked ? "ring" : "quiet"}
	style:--enamel={enamel}
>
	<div class="box" bind:this={box}>
		<div class="gauge" aria-hidden="true">
			<div class="gauge-face">
				<svg viewBox="-50 -50 100 100" class="dial">
					<path class="arc" d="M -33.7 -28.3 A 44 44 0 0 1 33.7 -28.3" />
					{#each ticks as t, i (i)}
						<line x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} class={t.major ? "tick major" : "tick"} />
					{/each}
					<text x="-19" y="-9" class="dial-word" data-on={!checked}>quiet</text>
					<text x="19" y="-9" class="dial-word" data-on={checked}>ring</text>
					<text x="0" y="24" class="dial-mark">chime</text>
					<g class="needle" bind:this={needleEl} style="transform: rotate(-{NEEDLE}deg)">
						<path class="needle-body" d="M -1.3 7 L -0.55 -38 L 0 -41 L 0.55 -38 L 1.3 7 Z" />
						<path class="needle-tip" d="M -0.62 -36 L 0 -41 L 0.62 -36 Z" />
					</g>
					<circle r="4.2" class="hub" />
					<circle r="1.3" class="hub-pin" />
				</svg>
				<span class="gauge-glass"></span>
				{#key pulse}
					{#if pulse > 0}<span class="pulse"></span>{/if}
				{/key}
			</div>
		</div>

		<button
			type="button"
			class="tube"
			role="switch"
			aria-checked={checked}
			aria-label="Chime"
			onclick={onClick}
			onpointerdown={onPointerDown}
			onpointermove={onPointerMove}
			onpointerup={onPointerUp}
			onpointercancel={onPointerUp}
		>
			<span class="tube-shadow" aria-hidden="true"></span>
			<span class="tube-back" aria-hidden="true"></span>
			<span class="mount" style:--mx={12} aria-hidden="true"></span>
			<span class="mount" style:--mx={80} aria-hidden="true"></span>
			<span class="rail" aria-hidden="true"></span>
			{#each restX as x, i (i)}
				<span
					class="floor-shadow"
					style:--x={x - TUBE_X}
					style:--d={ballD}
					style:--fy={ROD_Y + LEN + ballD / 2 + 1.2 - TUBE_Y}
					aria-hidden="true"
				></span>
			{/each}
			{#each restX as x, i (i)}
				<span
					class="hanger"
					style:--x={x - TUBE_X}
					style:--d={ballD}
					style:--len={LEN}
					style:--top={ROD_Y - TUBE_Y}
					data-grip={i === 0 || i === count - 1 ? i : undefined}
					aria-hidden="true"
				>
					<span class="wire"></span>
					<span class="ball"><span class="eyelet"></span></span>
				</span>
			{/each}
			<span class="tube-front" aria-hidden="true"></span>
			<span class="cap cap-l" aria-hidden="true"></span>
			<span class="cap cap-r" aria-hidden="true"></span>
		</button>

		<button
			type="button"
			class="key"
			style:--kx={16}
			data-pressed={pressed === "quiet"}
			aria-label="Quiet, soft swing"
			onclick={() => press("quiet")}
		>
			<span class="lamp" data-on={!checked}></span>
		</button>
		<button
			type="button"
			class="key"
			style:--kx={84}
			data-pressed={pressed === "ring"}
			aria-label="Ring, soft swing"
			onclick={() => press("ring")}
		>
			<span class="lamp" data-on={checked}></span>
		</button>

		<div class="scale" aria-hidden="true">
			<span class="word" data-on={!checked}>quiet</span>
			<span class="ticks"></span>
			<span class="word" data-on={checked}>ring</span>
		</div>

		<p class="caption" aria-hidden="true">
			<span class="caption-name">chime</span>
			<span class="caption-rule"></span>
			<span class="caption-state">{checked ? "ring" : "quiet"}</span>
		</p>
	</div>
</div>

<style>
	.lab-pendulum-toggle {
		--enamel: #134a3e;
		--enamel-hi: color-mix(in oklab, var(--enamel) 78%, #d8f0e4);
		--enamel-lo: color-mix(in oklab, var(--enamel) 50%, #000);
		--cream: #f3e9d2;
		--cream-deep: #dccaa4;
		--ink: #2b2118;
		--oxblood: #9a3322;
		--inlay: #f0deb0;
		--u: min(0.95cqw, 0.8cqh);
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		overflow: hidden;
		background:
			radial-gradient(70% 55% at 34% 22%, rgb(255 255 255 / 0.09), transparent 70%),
			radial-gradient(
				130% 95% at 50% 40%,
				var(--enamel-hi) 0%,
				var(--enamel) 46%,
				var(--enamel-lo) 100%
			);
		font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;
		color: var(--cream);
		user-select: none;
		-webkit-tap-highlight-color: transparent;
	}
	/* fired-enamel grain: a static turbulence tile, blended softly */
	.lab-pendulum-toggle::before {
		content: "";
		position: absolute;
		inset: 0;
		pointer-events: none;
		opacity: 0.22;
		mix-blend-mode: soft-light;
		background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 1.4 -.2'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
	}
	.box {
		position: relative;
		width: calc(var(--u) * 100);
		height: calc(var(--u) * 110);
	}

	/* ---------- gauge ---------- */
	.gauge {
		position: absolute;
		left: calc(var(--u) * 32);
		top: calc(var(--u) * 2);
		width: calc(var(--u) * 36);
		height: calc(var(--u) * 36);
		border-radius: 50%;
		background:
			radial-gradient(circle at 50% 50%, transparent 62%, rgb(0 0 0 / 0.25) 64%, transparent 68%),
			conic-gradient(
				from 210deg,
				#f6dfa6,
				#b07a33 12%,
				#6a4217 24%,
				#c48d45 38%,
				#fbe9bd 50%,
				#a46b2a 62%,
				#583512 74%,
				#bd8740 88%,
				#f6dfa6
			);
		box-shadow:
			0 calc(var(--u) * 1.6) calc(var(--u) * 2.8) rgb(0 0 0 / 0.5),
			0 calc(var(--u) * 0.3) calc(var(--u) * 0.5) rgb(0 0 0 / 0.35),
			inset 0 calc(var(--u) * 0.25) calc(var(--u) * 0.3) rgb(255 244 214 / 0.7),
			inset 0 calc(var(--u) * -0.3) calc(var(--u) * 0.4) rgb(40 20 0 / 0.5);
	}
	.gauge-face {
		position: absolute;
		inset: calc(var(--u) * 3);
		border-radius: 50%;
		overflow: hidden;
		background: radial-gradient(
			circle at 46% 38%,
			#fcf6e6 0%,
			var(--cream) 55%,
			var(--cream-deep) 100%
		);
		box-shadow:
			inset 0 calc(var(--u) * 0.9) calc(var(--u) * 1.4) rgb(70 44 12 / 0.55),
			inset 0 calc(var(--u) * -0.2) calc(var(--u) * 0.3) rgb(255 255 255 / 0.6);
	}
	.dial {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.arc {
		fill: none;
		stroke: var(--ink);
		stroke-width: 0.5;
		opacity: 0.55;
	}
	.tick {
		stroke: var(--ink);
		stroke-width: 0.6;
		stroke-linecap: round;
		opacity: 0.6;
	}
	.tick.major {
		stroke-width: 1.3;
		opacity: 0.9;
	}
	.dial-word {
		font-size: 7px;
		font-style: italic;
		text-anchor: middle;
		fill: var(--ink);
		opacity: 0.45;
		transition: opacity 400ms ease;
	}
	.dial-word[data-on="true"] {
		opacity: 0.95;
	}
	.dial-mark {
		font-size: 4.6px;
		letter-spacing: 1.4px;
		text-transform: uppercase;
		text-anchor: middle;
		fill: var(--ink);
		opacity: 0.5;
	}
	.needle {
		transform-origin: 0 0;
		filter: drop-shadow(0.8px 1.4px 0.8px rgb(60 36 10 / 0.45));
	}
	[data-still="true"] .needle {
		transition: transform 360ms cubic-bezier(0.22, 0.8, 0.25, 1);
	}
	.needle-body {
		fill: var(--ink);
	}
	.needle-tip {
		fill: var(--oxblood);
	}
	.hub {
		fill: #a87436;
		stroke: #5a3814;
		stroke-width: 0.5;
	}
	.hub-pin {
		fill: #f8e3b2;
	}
	.gauge-glass {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		pointer-events: none;
		background:
			linear-gradient(
				150deg,
				rgb(255 255 255 / 0.55) 0%,
				rgb(255 255 255 / 0.12) 26%,
				transparent 27%
			),
			radial-gradient(circle at 70% 85%, rgb(255 255 255 / 0.18), transparent 40%);
		mix-blend-mode: screen;
	}
	.pulse {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		pointer-events: none;
		box-shadow: inset 0 0 calc(var(--u) * 3) calc(var(--u) * 1) rgb(255 236 190 / 0.95);
		opacity: 0;
		animation: pulse 700ms ease-out 1;
	}
	[data-paused="true"] .pulse {
		animation-play-state: paused;
	}
	@keyframes pulse {
		0% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}

	/* ---------- glass tube (the switch) ---------- */
	.tube {
		all: unset;
		position: absolute;
		left: calc(var(--u) * 4);
		top: calc(var(--u) * 42);
		width: calc(var(--u) * 92);
		height: calc(var(--u) * 40);
		border-radius: calc(var(--u) * 20);
		cursor: pointer;
		border: 0 solid transparent;
	}
	.tube:focus-visible {
		outline: calc(var(--u) * 0.5) solid var(--inlay);
		outline-offset: calc(var(--u) * 1.2);
	}
	.tube > span {
		position: absolute;
		display: block;
	}
	.tube-shadow {
		inset: calc(var(--u) * 3) calc(var(--u) * 2) calc(var(--u) * -3.5);
		border-radius: inherit;
		background: radial-gradient(60% 55% at 50% 70%, rgb(0 0 0 / 0.38), transparent 75%);
		filter: blur(calc(var(--u) * 1.4));
	}
	.tube-back {
		inset: 0;
		border-radius: inherit;
		background:
			linear-gradient(
				180deg,
				rgb(214 240 232 / 0.16) 0%,
				rgb(214 240 232 / 0.04) 30%,
				rgb(4 22 18 / 0.22) 72%,
				rgb(214 240 232 / 0.1) 100%
			),
			radial-gradient(90% 60% at 50% 100%, rgb(255 230 190 / 0.08), transparent 70%);
		box-shadow:
			inset 0 calc(var(--u) * -1.6) calc(var(--u) * 2.4) rgb(0 0 0 / 0.28),
			inset 0 calc(var(--u) * 1.2) calc(var(--u) * 1.6) rgb(0 0 0 / 0.18);
	}
	.rail {
		left: calc(var(--u) * 10);
		right: calc(var(--u) * 10);
		top: calc(var(--u) * 3.1);
		height: calc(var(--u) * 1.8);
		border-radius: calc(var(--u) * 0.9);
		background: linear-gradient(180deg, #fbe5b0 0%, #c9924b 35%, #7a4c1c 70%, #b07b38 100%);
		box-shadow: 0 calc(var(--u) * 0.5) calc(var(--u) * 0.8) rgb(0 0 0 / 0.35);
	}
	.mount {
		left: calc(var(--u) * (var(--mx) - 1.2));
		top: calc(var(--u) * 0.2);
		width: calc(var(--u) * 2.4);
		height: calc(var(--u) * 4.4);
		border-radius: calc(var(--u) * 0.5) calc(var(--u) * 0.5) calc(var(--u) * 0.3)
			calc(var(--u) * 0.3);
		background: linear-gradient(90deg, #6a4217, #e8c47e 40%, #a06a2a 75%, #5a3612);
	}
	.floor-shadow {
		left: calc(var(--u) * (var(--x) - var(--d) * 0.42));
		top: calc(var(--u) * var(--fy));
		width: calc(var(--u) * var(--d) * 0.84);
		height: calc(var(--u) * 1.8);
		border-radius: 50%;
		background: radial-gradient(closest-side, rgb(0 0 0 / 0.55), transparent);
		filter: blur(calc(var(--u) * 0.3));
	}
	.hanger {
		left: calc(var(--u) * (var(--x) - var(--d) / 2));
		top: calc(var(--u) * var(--top));
		width: calc(var(--u) * var(--d));
		height: calc(var(--u) * (var(--len) + var(--d) / 2));
		transform-origin: 50% 0;
		will-change: transform;
	}
	.hanger[data-grip] {
		cursor: grab;
		touch-action: none;
	}
	.wire {
		position: absolute;
		left: calc(50% - var(--u) * 0.13);
		top: 0;
		width: calc(var(--u) * 0.26);
		height: calc(var(--u) * (var(--len) - var(--d) / 2 + 0.4));
		background: linear-gradient(90deg, #6d7378, #eef2f3 45%, #8c9296);
		border-radius: calc(var(--u) * 0.2);
	}
	.wire::before {
		/* collar on the rail */
		content: "";
		position: absolute;
		left: 50%;
		top: calc(var(--u) * -0.4);
		width: calc(var(--u) * 1.5);
		height: calc(var(--u) * 1.5);
		translate: -50% 0;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff2cf, #b07b38 55%, #5a3612);
	}
	.ball {
		position: absolute;
		left: 0;
		top: calc(var(--u) * (var(--len) - var(--d) / 2));
		width: calc(var(--u) * var(--d));
		height: calc(var(--u) * var(--d));
		border-radius: 50%;
		/* lit from the upper left; the lower half mirrors the green enamel and the cream dial */
		background:
			radial-gradient(
				circle at 33% 27%,
				rgb(255 255 255 / 1) 0 5%,
				rgb(255 255 255 / 0.55) 9%,
				transparent 17%
			),
			radial-gradient(circle at 70% 18%, rgb(255 255 255 / 0.4) 0 4%, transparent 10%),
			radial-gradient(circle at 50% 96%, rgb(255 233 196 / 0.75) 0 8%, transparent 30%),
			radial-gradient(
				140% 110% at 50% -6%,
				#fafcfd 0%,
				#d4dade 26%,
				#8a939a 40%,
				#2b3236 52%,
				#11161a 57%,
				#28453d 66%,
				#4f7a6c 78%,
				#a9b9aa 92%,
				#e6e0cd 100%
			);
		box-shadow:
			inset calc(var(--u) * -0.5) calc(var(--u) * -0.7) calc(var(--u) * 1.2) rgb(0 0 0 / 0.45),
			inset calc(var(--u) * 0.3) calc(var(--u) * 0.3) calc(var(--u) * 0.6) rgb(255 255 255 / 0.35),
			0 calc(var(--u) * 0.4) calc(var(--u) * 0.8) rgb(0 0 0 / 0.35);
	}
	.eyelet {
		position: absolute;
		left: 50%;
		top: calc(var(--u) * -0.5);
		width: calc(var(--u) * 1.4);
		height: calc(var(--u) * 1.2);
		translate: -50% 0;
		border-radius: 40% 40% 50% 50%;
		background: radial-gradient(circle at 40% 30%, #fff, #a6adb2 50%, #4a5156);
	}
	.tube-front {
		inset: 0;
		border-radius: inherit;
		pointer-events: none;
		box-shadow:
			inset 0 0 0 calc(var(--u) * 0.28) rgb(230 250 244 / 0.4),
			inset 0 calc(var(--u) * 0.9) calc(var(--u) * 0.6) calc(var(--u) * -0.3) rgb(255 255 255 / 0.4),
			inset 0 calc(var(--u) * -0.8) calc(var(--u) * 0.6) calc(var(--u) * -0.3)
				rgb(255 255 255 / 0.22),
			inset calc(var(--u) * 2.2) 0 calc(var(--u) * 2) calc(var(--u) * -1.4) rgb(255 255 255 / 0.22),
			inset calc(var(--u) * -2.2) 0 calc(var(--u) * 2) calc(var(--u) * -1.4) rgb(255 255 255 / 0.14);
	}

	/* long reflection along the top of the glass, fading at both ends */
	.tube-front::before,
	.tube-front::after {
		content: "";
		position: absolute;
		border-radius: 999px;
		mask-image: linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent);
	}
	.tube-front::before {
		left: 9%;
		right: 9%;
		top: 9%;
		height: 9%;
		background: linear-gradient(180deg, rgb(255 255 255 / 0.62), rgb(255 255 255 / 0.06));
	}
	/* a thinner caustic low on the glass */
	.tube-front::after {
		left: 16%;
		right: 16%;
		bottom: 9%;
		height: 2.4%;
		background: rgb(255 255 255 / 0.2);
		filter: blur(calc(var(--u) * 0.15));
	}
	/* crescent glints on the rounded ends */
	.cap {
		top: 14%;
		bottom: 14%;
		width: 16%;
		border-radius: 50%;
		pointer-events: none;
		border: calc(var(--u) * 0.55) solid transparent;
		mask-image: linear-gradient(180deg, transparent, #000 30%, #000 70%, transparent);
	}
	.cap-l {
		left: 2.2%;
		border-left-color: rgb(255 255 255 / 0.32);
	}
	.cap-r {
		right: 2.2%;
		border-right-color: rgb(255 255 255 / 0.18);
	}

	/* ---------- side keys ---------- */
	.key {
		all: unset;
		position: absolute;
		left: calc(var(--u) * (var(--kx) - 5.5));
		top: calc(var(--u) * 86);
		width: calc(var(--u) * 11);
		height: calc(var(--u) * 11);
		border-radius: 50%;
		border: 0 solid transparent;
		cursor: pointer;
		background: radial-gradient(
			circle at 36% 28%,
			color-mix(in oklab, var(--enamel) 50%, #eaf6ee) 0%,
			var(--enamel-hi) 24%,
			var(--enamel) 62%,
			var(--enamel-lo) 100%
		);
		box-shadow:
			calc(var(--u) * -0.5) calc(var(--u) * -0.5) calc(var(--u) * 1) rgb(255 255 255 / 0.14),
			calc(var(--u) * 0.7) calc(var(--u) * 1) calc(var(--u) * 1.6) rgb(0 0 0 / 0.5),
			0 0 0 calc(var(--u) * 0.9) var(--enamel-lo),
			0 0 0 calc(var(--u) * 1.1) rgb(255 255 255 / 0.06),
			inset 0 calc(var(--u) * 0.2) calc(var(--u) * 0.2) rgb(255 255 255 / 0.18);
		transition:
			box-shadow 120ms cubic-bezier(0.3, 0.7, 0.3, 1),
			scale 120ms cubic-bezier(0.3, 0.7, 0.3, 1);
	}
	.key:active,
	.key[data-pressed="true"] {
		scale: 0.96;
		box-shadow:
			0 0 0 calc(var(--u) * 0.9) var(--enamel-lo),
			0 0 0 calc(var(--u) * 1.1) rgb(255 255 255 / 0.06),
			inset calc(var(--u) * 0.6) calc(var(--u) * 0.9) calc(var(--u) * 1.3) rgb(0 0 0 / 0.55),
			inset calc(var(--u) * -0.4) calc(var(--u) * -0.5) calc(var(--u) * 0.8) rgb(255 255 255 / 0.1);
	}
	.key:focus-visible {
		outline: calc(var(--u) * 0.5) solid var(--inlay);
		outline-offset: calc(var(--u) * 1.6);
	}
	.lamp {
		position: absolute;
		left: 50%;
		top: 50%;
		width: calc(var(--u) * 2.2);
		height: calc(var(--u) * 2.2);
		translate: -50% -50%;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #3b4a44, #121b18);
		box-shadow: inset 0 calc(var(--u) * 0.2) calc(var(--u) * 0.3) rgb(0 0 0 / 0.7);
		transition:
			background 300ms ease,
			box-shadow 300ms ease;
	}
	.lamp[data-on="true"] {
		background: radial-gradient(circle at 40% 35%, #fff8e2, #f2cf86 45%, #c3823a);
		box-shadow:
			0 0 calc(var(--u) * 1.4) rgb(255 210 130 / 0.7),
			inset 0 calc(var(--u) * -0.2) calc(var(--u) * 0.3) rgb(120 60 10 / 0.5);
	}

	/* ---------- engraved scale ---------- */
	.scale {
		position: absolute;
		left: calc(var(--u) * 24);
		right: calc(var(--u) * 24);
		top: calc(var(--u) * 87);
		height: calc(var(--u) * 9);
		display: flex;
		align-items: center;
		gap: calc(var(--u) * 2);
	}
	.word {
		font-size: calc(var(--u) * 3.4);
		font-style: italic;
		letter-spacing: 0.02em;
		color: var(--enamel-lo);
		text-shadow:
			0 calc(var(--u) * 0.18) 0 rgb(255 255 255 / 0.16),
			0 calc(var(--u) * -0.12) 0 rgb(0 0 0 / 0.5);
		transition: color 400ms ease;
	}
	.word[data-on="true"] {
		color: var(--inlay);
		text-shadow:
			0 calc(var(--u) * 0.18) 0 rgb(0 0 0 / 0.4),
			0 0 calc(var(--u) * 1.2) rgb(255 220 150 / 0.25);
	}
	.ticks {
		flex: 1;
		height: calc(var(--u) * 2.6);
		background:
			linear-gradient(var(--enamel-lo), var(--enamel-lo)) 0 50% / 100% calc(var(--u) * 0.25)
				no-repeat,
			repeating-linear-gradient(
					90deg,
					var(--enamel-lo) 0 calc(var(--u) * 0.25),
					transparent calc(var(--u) * 0.25) calc(var(--u) * 2.4)
				)
				0 0 / 100% 100% no-repeat;
		filter: drop-shadow(0 calc(var(--u) * 0.18) 0 rgb(255 255 255 / 0.14));
	}

	.caption {
		position: absolute;
		left: calc(var(--u) * 6);
		right: calc(var(--u) * 6);
		top: calc(var(--u) * 100);
		margin: 0;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: calc(var(--u) * 2.4);
		font-size: calc(var(--u) * 4.4);
		line-height: 1;
	}
	.caption-rule {
		width: calc(var(--u) * 6);
		height: calc(var(--u) * 0.25);
		background: var(--inlay);
		opacity: 0.5;
	}
	.caption-name {
		color: var(--cream);
		font-variant: small-caps;
		letter-spacing: 0.14em;
		text-shadow: 0 calc(var(--u) * 0.25) calc(var(--u) * 0.5) rgb(0 0 0 / 0.35);
	}
	.caption-state {
		font-style: italic;
		color: var(--inlay);
		text-shadow: 0 calc(var(--u) * 0.25) calc(var(--u) * 0.5) rgb(0 0 0 / 0.35);
	}
</style>
