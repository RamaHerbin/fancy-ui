<!--
	Thermal trail ticket: a die-cut event ticket read through a heat camera.
	The face is a WebGL2 heat field (see heat-engine.ts) clipped by an SVG
	mask of the ticket outline (shape.ts); the type sits on top in a
	difference blend so it stays legible on every stop of the ramp.
-->
<script lang="ts">
	import { untrack } from "svelte";
	import { frameLoop } from "../../loop.js";
	import type { ExperimentProps } from "../../types.js";
	import { HeatEngine, type StepInput } from "./heat-engine.js";
	import { RAMPS, rampCss } from "./palettes.js";
	import { TEAR, ticketMask } from "./shape.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	const ramp = $derived(RAMPS[String(controls.palette)] ?? RAMPS.thermal);
	const cooling = $derived(Number(controls.cooling ?? 1));
	const spread = $derived(Number(controls.spread ?? 0.45));
	const brush = $derived(Number(controls.brush ?? 1));
	const dwellGain = $derived(Number(controls.dwell ?? 1.6));
	const idleOn = $derived(controls.idle !== false);

	/** Heat deposited per second at the brush centre, before boosts. */
	const DEPOSIT = 3.4;
	/** Pointer speed (css px/s) that doubles the deposit, so fast strokes still glow. */
	const VREF = 220;
	const BRUSH = 0.11;
	const SPOT_MS = 1500;

	let root: HTMLDivElement | undefined = $state();
	let wrap: HTMLDivElement | undefined = $state();
	let ticket: HTMLDivElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	let readout: HTMLElement | undefined = $state();

	let box = $state({ w: 0, h: 0, dpr: 1 });
	let engine: HeatEngine | null = $state.raw(null);
	let glFailed = $state(false);
	let glEpoch = $state(0);
	/** Reduced-motion click spot; a new object restarts its fade. */
	let spot: { x: number; y: number; at: number } | null = $state.raw(null);

	const orient = $derived(box.h > box.w ? "portrait" : "landscape");
	const mask = $derived(ticketMask(box.w, box.h));
	const legend = $derived(rampCss(ramp, orient === "portrait" ? "to right" : "to top"));

	type Spring = { x: number; v: number };
	const spring = (s: Spring, target: number, k: number, c: number, dt: number) => {
		s.v += (k * (target - s.x) - c * s.v) * dt;
		s.x += s.v * dt;
	};

	// Everything the loop mutates lives here, outside reactivity.
	const st = {
		present: false,
		fresh: true,
		down: false,
		uv: [0.5, 0.5] as [number, number],
		prev: [0.5, 0.5] as [number, number],
		lastSeen: -1e9,
		speed: 0,
		dwell: 0,
		space: false,
		charge: 0,
		idleLevel: 0,
		idleClock: 0,
		localHeat: 0,
		readoutAt: 0,
		press: { x: 0, v: 0 } as Spring,
		rx: { x: 0, v: 0 } as Spring,
		ry: { x: 0, v: 0 } as Spring,
	};

	const NO_SPLAT: [number, number, number, number] = [0, 0, 0, 1];

	function baseStep(dt: number): StepInput {
		return {
			dt,
			seg: [0, 0, 0, 0],
			splat: [0, 1],
			idle: NO_SPLAT,
			pulse: NO_SPLAT,
			spread,
			cooling,
		};
	}

	/** A composed opening pose: one stroke that ends lingering, then a breath of cooling. */
	function seed(e: HeatEngine) {
		e.clear();
		const [ax, ay] = e.aspect;
		const portrait = box.h > box.w;
		const path = (t: number): [number, number] =>
			portrait
				? [0.14 + 0.62 * t, 0.6 - 0.36 * Math.sin(t * Math.PI * 0.62)]
				: [0.07 + 0.5 * t, 0.84 - 0.5 * Math.pow(Math.sin(t * Math.PI * 0.5), 1.4)];
		const dt = 1 / 60;
		const N = 66;
		let prev = path(0);
		for (let i = 1; i <= N + 34; i++) {
			const s = baseStep(dt);
			if (i <= N + 22) {
				const p = path(Math.min(i / N, 1));
				const v = Math.hypot((p[0] - prev[0]) * box.w, (p[1] - prev[1]) * box.h) / dt;
				const lingering = i > N ? (i - N) / 22 : 0;
				s.seg = [prev[0] * ax, prev[1] * ay, p[0] * ax, p[1] * ay];
				s.splat = [DEPOSIT * dt * (1 + v / VREF) * (1 + dwellGain * lingering), BRUSH * brush];
				prev = p;
			}
			e.step(s);
		}
	}

	function draw(e: HeatEngine, spotAmount = 0, sx = 0, sy = 0) {
		const [ax, ay] = e.aspect;
		e.render({ ramp, spot: [sx * ax, sy * ay, spotAmount, BRUSH * brush * 1.3] });
	}

	// Measure the ticket (its size is decided by CSS container queries).
	$effect(() => {
		if (!ticket) return;
		const ro = new ResizeObserver(() => {
			if (!ticket) return;
			box = {
				w: ticket.offsetWidth,
				h: ticket.offsetHeight,
				dpr: Math.min(window.devicePixelRatio || 1, 2),
			};
		});
		ro.observe(ticket);
		return () => ro.disconnect();
	});

	// GL context, recreated after a context loss.
	$effect(() => {
		void glEpoch;
		if (!canvas) return;
		const c = canvas;
		const e = HeatEngine.create(c);
		if (!e) {
			glFailed = true;
			return;
		}
		glFailed = false;
		engine = e;
		const lost = (ev: Event) => {
			ev.preventDefault();
			engine = null;
		};
		const restored = () => glEpoch++;
		c.addEventListener("webglcontextlost", lost);
		c.addEventListener("webglcontextrestored", restored);
		return () => {
			c.removeEventListener("webglcontextlost", lost);
			c.removeEventListener("webglcontextrestored", restored);
			if (!e.gl.isContextLost()) e.dispose();
			engine = null;
		};
	});

	// Size or mode change: reallocate, re-seed the composed pose, paint once.
	$effect(() => {
		const e = engine;
		const { w, h, dpr } = box;
		void reducedMotion;
		if (!e || w === 0) return;
		untrack(() => {
			e.resize(w, h, dpr);
			seed(e);
			draw(e);
		});
	});

	// Palette change while still: repaint once.
	$effect(() => {
		void ramp;
		const e = untrack(() => engine);
		if (e && untrack(() => box.w) > 0) draw(e);
	});

	function setReadout(t: number) {
		if (!readout || t - st.readoutAt < 120) return;
		st.readoutAt = t;
		const h = Math.max(st.localHeat, st.idleLevel * 0.42, st.charge * 1.2);
		readout.textContent = (21.4 + 44 * Math.min(h, 1.6)).toFixed(1);
	}

	function tick(t: number, dtMs: number) {
		const e = engine;
		if (!e || box.w === 0) return;
		const dt = Math.min(dtMs, 50) / 1000;
		if (dt <= 0) {
			draw(e);
			return;
		}
		const [ax, ay] = e.aspect;
		const s = baseStep(dt);

		spring(st.press, st.down || st.space ? 1 : 0, 320, 24, dt);
		let rate = 0;
		if (st.present) {
			if (st.fresh) {
				st.prev = [st.uv[0], st.uv[1]];
				st.fresh = false;
			}
			const v = Math.hypot((st.uv[0] - st.prev[0]) * box.w, (st.uv[1] - st.prev[1]) * box.h) / dt;
			st.speed += (Math.min(v, 2400) - st.speed) * (1 - Math.exp(-dt * 14));
			// Lingering charges the brush; moving drains it quickly.
			st.dwell =
				st.speed < 110 ? Math.min(1, st.dwell + dt / 0.9) : Math.max(0, st.dwell - dt / 0.22);
			rate = DEPOSIT * (1 + dwellGain * st.dwell * st.dwell);
			s.seg = [st.prev[0] * ax, st.prev[1] * ay, st.uv[0] * ax, st.uv[1] * ay];
			s.splat = [rate * dt * (1 + st.speed / VREF), BRUSH * brush * (1 + 0.65 * st.press.x)];
			st.prev = [st.uv[0], st.uv[1]];
			st.lastSeen = t;
		} else {
			st.dwell = Math.max(0, st.dwell - dt / 0.3);
		}

		// Body heat: wanders in when nobody is around, leaves quickly when someone is.
		const wantIdle = idleOn && !st.present && !st.space && t - st.lastSeen > 1600 ? 1 : 0;
		st.idleLevel += (wantIdle - st.idleLevel) * (1 - Math.exp(-dt * (wantIdle ? 0.7 : 4)));
		st.idleClock += dt;
		const k = st.idleClock;
		const ix = 0.42 + 0.3 * Math.sin(k * 0.23) + 0.06 * Math.sin(k * 0.71 + 1.3);
		const iy = 0.5 + 0.26 * Math.sin(k * 0.17 + 2.1) + 0.05 * Math.cos(k * 0.53);
		if (st.idleLevel > 0.002) {
			const breathe = 0.85 + 0.15 * Math.sin(k * 1.1);
			s.idle = [ix * ax, iy * ay, 1.05 * st.idleLevel * breathe * dt, BRUSH * brush * 1.9];
		}

		// Space: a throbbing pulse from the centre that grows while held.
		st.charge = st.space ? Math.min(1, st.charge + dt / 1.2) : Math.max(0, st.charge - dt / 0.5);
		if (st.space) {
			const throb = 0.7 + 0.3 * Math.sin(t * 0.011);
			s.pulse = [
				0.5 * ax,
				0.5 * ay,
				(4 + 10 * st.charge) * throb * dt,
				BRUSH * brush * (0.9 + 1.6 * st.charge),
			];
		}

		e.step(s);
		draw(e);

		// Readout follows the same cooling law at the brush head.
		st.localHeat = Math.max(
			0,
			st.localHeat + dt * (rate - cooling * (0.32 * st.localHeat + 1.5 * st.localHeat ** 2))
		);
		setReadout(t);

		// The ticket leans toward whatever is warming it.
		const fx = st.present ? st.uv[0] - 0.5 : st.space ? 0 : (ix - 0.5) * 0.35 * st.idleLevel;
		const fy = st.present ? st.uv[1] - 0.5 : st.space ? 0 : (iy - 0.5) * 0.35 * st.idleLevel;
		spring(st.ry, Math.max(-0.6, Math.min(0.6, fx)) * 9, 70, 11, dt);
		spring(st.rx, -Math.max(-0.6, Math.min(0.6, fy)) * 7, 70, 11, dt);
		if (wrap) {
			wrap.style.transform = `perspective(1400px) rotateX(${st.rx.x.toFixed(3)}deg) rotateY(${st.ry.x.toFixed(3)}deg) scale(${(1 - 0.018 * st.press.x).toFixed(4)})`;
		}
	}

	$effect(() => {
		if (!active || reducedMotion || !engine || box.w === 0) return;
		return frameLoop(tick);
	});

	// Reduced motion: each spot fades out once over SPOT_MS, then the loop ends.
	$effect(() => {
		const sp = spot;
		const e = engine;
		if (!sp || !e || !reducedMotion || !active) return;
		let raf = 0;
		const frame = (now: number) => {
			const k = Math.min(1, (now - sp.at) / SPOT_MS);
			draw(e, 1.25 * Math.pow(1 - k, 1.7), sp.x, sp.y);
			if (k < 1) raf = requestAnimationFrame(frame);
		};
		raf = requestAnimationFrame(frame);
		return () => cancelAnimationFrame(raf);
	});

	$effect(() => {
		if (reducedMotion && wrap) wrap.style.transform = "";
	});

	// Pointer: listened on the whole stage so strokes can enter from outside.
	$effect(() => {
		const r = root;
		if (!r) return;
		const toUv = (ev: PointerEvent) => {
			const rect = ticket?.getBoundingClientRect();
			if (!rect || rect.width === 0) return false;
			st.uv = [(ev.clientX - rect.left) / rect.width, (ev.clientY - rect.top) / rect.height];
			return true;
		};
		const enter = () => {
			// Only a pointer over (or just around) the ticket counts as present.
			const [u, v] = st.uv;
			const near = u > -0.06 && u < 1.06 && v > -0.1 && v < 1.1;
			if (!near) {
				st.present = false;
				return;
			}
			if (!st.present) st.fresh = true;
			st.present = true;
		};
		const move = (ev: PointerEvent) => {
			if (ev.pointerType !== "mouse" && !st.down) return;
			if (toUv(ev)) enter();
		};
		const down = (ev: PointerEvent) => {
			if (!toUv(ev)) return;
			if (reducedMotion) {
				const [u, v] = st.uv;
				if (u >= 0 && u <= 1 && v >= 0 && v <= 1) spot = { x: u, y: v, at: performance.now() };
				return;
			}
			st.down = true;
			enter();
		};
		const up = (ev: PointerEvent) => {
			st.down = false;
			if (ev.pointerType !== "mouse") st.present = false;
		};
		const leave = () => {
			st.down = false;
			st.present = false;
		};
		r.addEventListener("pointermove", move);
		r.addEventListener("pointerdown", down);
		r.addEventListener("pointerup", up);
		r.addEventListener("pointercancel", up);
		r.addEventListener("pointerleave", leave);
		return () => {
			r.removeEventListener("pointermove", move);
			r.removeEventListener("pointerdown", down);
			r.removeEventListener("pointerup", up);
			r.removeEventListener("pointercancel", up);
			r.removeEventListener("pointerleave", leave);
		};
	});

	function onkeydown(ev: KeyboardEvent) {
		if (ev.key !== " " && ev.key !== "Enter") return;
		ev.preventDefault();
		if (ev.repeat) return;
		if (reducedMotion) {
			spot = { x: 0.5, y: 0.5, at: performance.now() };
			return;
		}
		st.space = true;
	}
	function onkeyup(ev: KeyboardEvent) {
		if (ev.key === " " || ev.key === "Enter") st.space = false;
	}
	function onblur() {
		st.space = false;
	}
</script>

<div
	class="lab-thermal-trail-ticket"
	bind:this={root}
	data-orient={orient}
	data-still={reducedMotion}
	data-nogl={glFailed}
>
	<div class="wrap" bind:this={wrap}>
		<div
			class="ticket"
			bind:this={ticket}
			role="button"
			tabindex="0"
			aria-label="Afterglow, all-night listening room. Hall B, Pier 9, Saturday 13 March, doors 22:00. Admit one, ticket 0417. Hold Space to release a heat pulse."
			style:--tear="{TEAR * 100}%"
			style:--legend={legend}
			style:mask-image={mask}
			style:-webkit-mask-image={mask}
			{onkeydown}
			{onkeyup}
			{onblur}
		>
			<canvas bind:this={canvas} class="field" aria-hidden="true"></canvas>
			<div class="ink" aria-hidden="true">
				<div class="main">
					<div class="top">
						<span class="kicker">Thermal Sessions <i>/</i> Vol. 04</span>
						<span class="hud">max <b bind:this={readout}>21.4</b>°C</span>
					</div>
					<div class="title">
						<span class="name">Afterglow</span>
						<span class="sub">All-night listening room</span>
					</div>
					<div class="facts">
						<span><small>Venue</small>Hall B, Pier 9</span>
						<span><small>Doors</small>Sat 13 Mar · 22:00</span>
						<span><small>Entry</small>General floor</span>
					</div>
				</div>
				<div class="stub">
					<span class="admit">Admit one</span>
					<span class="no">№ 0417</span>
				</div>
			</div>
			<div class="legend" aria-hidden="true">
				<span class="bar"></span>
				<span class="lbl hot">hot</span>
				<span class="lbl cold">cold</span>
			</div>
		</div>
	</div>
	<p class="hint" aria-hidden="true">
		{reducedMotion
			? "Click the ticket to leave a heat mark"
			: "Linger to go white-hot · hold Space"}
	</p>
</div>

<style>
	.lab-thermal-trail-ticket {
		--page: #0a0a0c;
		--ink: #eeece4;
		--hint: #6d6c72;
		--focus: #9fd0ff;
		--sans:
			"Avenir Next Condensed", "Roboto Condensed", "Arial Narrow", "Helvetica Neue", Arial,
			sans-serif;
		--mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		overflow: hidden;
		background: radial-gradient(120% 80% at 50% 45%, #121216 0%, var(--page) 70%), var(--page);
		color: var(--ink);
		font-family: var(--sans);
		user-select: none;
		-webkit-user-select: none;
	}

	.wrap {
		position: relative;
		transform-style: flat;
		will-change: transform;
		filter: drop-shadow(0 2.4cqmin 3cqmin rgb(0 0 0 / 0.55))
			drop-shadow(0 0.3cqmin 0.4cqmin rgb(0 0 0 / 0.6));
	}

	.ticket {
		position: relative;
		width: min(92cqw, 190cqh, 900px);
		aspect-ratio: 2.1 / 1;
		container-type: size;
		isolation: isolate;
		overflow: hidden;
		background: #15161b;
		border: 0 solid transparent;
		outline: none;
		cursor: crosshair;
		touch-action: none;
		mask-size: 100% 100%;
		mask-repeat: no-repeat;
		-webkit-mask-size: 100% 100%;
		-webkit-mask-repeat: no-repeat;
	}

	@container (max-width: 599px) {
		.ticket {
			width: min(88cqw, 52cqh, 420px);
			aspect-ratio: 0.58 / 1;
		}
	}

	/* The mask would clip an outline, so focus is drawn around the wrapper. */
	.wrap:has(.ticket:focus-visible)::after {
		content: "";
		position: absolute;
		inset: -8px;
		border: 2px solid var(--focus);
		border-radius: 10px;
		pointer-events: none;
	}

	.field {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
	}

	[data-nogl="true"] .field {
		display: none;
	}
	[data-nogl="true"] .ticket {
		background:
			radial-gradient(
				18cqmin 14cqmin at 52% 42%,
				#fffbef,
				#ffcf2e 30%,
				#1d86ff 62%,
				transparent 85%
			),
			radial-gradient(40cqmin 30cqmin at 36% 60%, #0d1fb8, transparent 75%), #15161b;
	}

	/* Type in difference: off-white on the cold body, inverted on heat. */
	.ink {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-columns: var(--tear) 1fr;
		mix-blend-mode: difference;
		color: var(--ink);
		pointer-events: none;
	}

	.main {
		display: grid;
		grid-template-rows: auto 1fr auto;
		padding: 8cqh 5.5cqw 7.5cqh 6cqw;
		min-width: 0;
	}

	.top {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 2cqw;
		font-size: 3.4cqh;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		font-weight: 600;
	}
	.kicker i {
		font-style: normal;
		opacity: 0.55;
		padding-inline: 0.3em;
	}
	.hud {
		font-family: var(--mono);
		font-size: 0.86em;
		letter-spacing: 0.08em;
		white-space: nowrap;
		opacity: 0.85;
	}
	.hud b {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.title {
		align-self: center;
		display: grid;
		gap: 1.4cqh;
	}
	.name {
		font-size: 25cqh;
		line-height: 0.82;
		font-weight: 800;
		font-stretch: 75%;
		text-transform: uppercase;
		letter-spacing: -0.015em;
	}
	.sub {
		font-size: 4.2cqh;
		letter-spacing: 0.22em;
		text-transform: uppercase;
		font-weight: 500;
		padding-left: 0.2em;
	}

	.facts {
		display: grid;
		grid-template-columns: repeat(3, auto);
		justify-content: space-between;
		gap: 3cqw;
		font-size: 3.6cqh;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		font-weight: 600;
	}
	.facts span {
		display: grid;
		gap: 0.5cqh;
		white-space: nowrap;
	}
	.facts small {
		font-family: var(--mono);
		font-size: 0.66em;
		letter-spacing: 0.14em;
		font-weight: 400;
		opacity: 0.6;
	}

	.stub {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 2.4cqw;
		padding: 8cqh 2cqw;
	}
	.admit {
		writing-mode: vertical-rl;
		font-size: 15cqh;
		line-height: 0.9;
		font-weight: 800;
		font-stretch: 75%;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: transparent;
		-webkit-text-stroke: max(1px, 0.32cqh) var(--ink);
	}
	.no {
		writing-mode: vertical-rl;
		font-family: var(--mono);
		font-size: 3.2cqh;
		letter-spacing: 0.3em;
	}

	/* The ramp legend shows true colours, so it sits outside the blended ink. */
	.legend {
		position: absolute;
		right: 3.6cqw;
		top: 50%;
		height: 46cqh;
		translate: 0 -50%;
		width: 1.1cqw;
		pointer-events: none;
	}
	.legend .bar {
		position: absolute;
		inset: 0;
		border-radius: 99px;
		background: var(--legend);
		box-shadow: 0 0 0 1px rgb(255 255 255 / 0.18);
	}
	.legend .lbl {
		position: absolute;
		left: 50%;
		translate: -50% 0;
		font-family: var(--mono);
		font-size: 2.3cqh;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #8b8a91;
	}
	.legend .hot {
		bottom: calc(100% + 1.4cqh);
	}
	.legend .cold {
		top: calc(100% + 1.4cqh);
	}

	/* Portrait: stub at the bottom, tear line across. */
	[data-orient="portrait"] .ink {
		grid-template-columns: 1fr;
		grid-template-rows: var(--tear) 1fr;
	}
	[data-orient="portrait"] .main {
		padding: 7cqw 7cqw 6cqw;
	}
	[data-orient="portrait"] .top {
		font-size: 3.4cqw;
		flex-direction: column;
		gap: 1.6cqw;
	}
	[data-orient="portrait"] .title {
		gap: 2.4cqw;
	}
	[data-orient="portrait"] .name {
		font-size: 17.5cqw;
	}
	[data-orient="portrait"] .sub {
		font-size: 4.1cqw;
		letter-spacing: 0.16em;
	}
	[data-orient="portrait"] .facts {
		grid-template-columns: 1fr 1fr;
		font-size: 3.9cqw;
		gap: 3.4cqw 4cqw;
	}
	[data-orient="portrait"] .facts span:last-child {
		grid-column: 1 / -1;
	}
	[data-orient="portrait"] .facts span {
		gap: 0.6cqw;
	}
	[data-orient="portrait"] .stub {
		flex-direction: column;
		align-items: flex-start;
		justify-content: center;
		gap: 1.5cqw;
		padding: 5cqw 7cqw;
	}
	[data-orient="portrait"] .admit,
	[data-orient="portrait"] .no {
		writing-mode: horizontal-tb;
	}
	[data-orient="portrait"] .admit {
		font-size: 13cqw;
		-webkit-text-stroke-width: max(1px, 0.3cqw);
	}
	[data-orient="portrait"] .no {
		font-size: 3.2cqw;
	}
	[data-orient="portrait"] .legend {
		top: auto;
		right: 15cqw;
		bottom: 7.4cqw;
		translate: none;
		width: 22cqw;
		height: 1.5cqw;
	}
	[data-orient="portrait"] .legend .lbl {
		top: 50%;
		bottom: auto;
		translate: 0 -50%;
		font-size: 2.6cqw;
	}
	[data-orient="portrait"] .legend .hot {
		left: calc(100% + 1.8cqw);
	}
	[data-orient="portrait"] .legend .cold {
		left: auto;
		right: calc(100% + 1.8cqw);
	}

	.hint {
		position: absolute;
		left: 0;
		right: 0;
		bottom: max(14px, 4cqh);
		margin: 0;
		text-align: center;
		font-family: var(--mono);
		font-size: 11px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--hint);
		pointer-events: none;
	}
</style>
