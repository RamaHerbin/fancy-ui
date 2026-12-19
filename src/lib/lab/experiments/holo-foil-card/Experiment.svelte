<!--
	Holo foil card. Everything you see is CSS layers keyed to five custom
	properties (--rx, --ry tilt; --mx, --my pointer in %; --flip). A tiny
	spring integrator writes them on demand and parks itself once settled,
	so a resting card costs nothing. No canvas.
-->
<script lang="ts">
	import type { ExperimentProps } from "../../types.js";
	import { untrack } from "svelte";
	import { guillocheMask } from "./guilloche.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	const foilControl = $derived(controls.foil === "silver" ? "silver" : "holo");
	const tilt = $derived(Number(controls.tilt ?? 16));
	const sheen = $derived(Number(controls.sheen ?? 0.75));
	const glare = $derived(Number(controls.glare ?? 0.7));
	const lobes = $derived(Math.round(Number(controls.lobes ?? 11)));
	const bounce = $derived(Number(controls.bounce ?? 0.4));

	const maskFront = $derived(guillocheMask(lobes, "front"));
	const maskBack = $derived(guillocheMask(lobes, "back"));

	// The chip overrides the control locally; a control change re-seeds it.
	let foil = $state<"holo" | "silver">("holo");
	$effect(() => {
		foil = foilControl;
	});

	let flipped = $state(false);
	let card: HTMLElement | undefined = $state();

	// Spring state. Keys: rx, ry (deg), mx, my (%), fl (flip deg).
	type Key = "rx" | "ry" | "mx" | "my" | "fl";
	const KEYS: Key[] = ["rx", "ry", "mx", "my", "fl"];
	const REST = { rx: 0, ry: 0, mx: 50, my: 50, fl: 0 };
	const x = { ...REST };
	const v = { rx: 0, ry: 0, mx: 0, my: 0, fl: 0 };
	const target = { ...REST };
	let raf = 0;
	let last = -1;

	function write() {
		if (!card) return;
		const s = card.style;
		s.setProperty("--rx", `${x.rx.toFixed(3)}deg`);
		s.setProperty("--ry", `${x.ry.toFixed(3)}deg`);
		s.setProperty("--mx", `${x.mx.toFixed(2)}%`);
		s.setProperty("--my", `${x.my.toFixed(2)}%`);
		s.setProperty("--flip", `${x.fl.toFixed(3)}deg`);
		// 0 at centre, 1 at a corner: drives glare strength.
		const d = Math.min(1, Math.hypot(x.mx - 50, x.my - 50) / 50);
		s.setProperty("--pd", d.toFixed(3));
	}

	function step(now: number) {
		const dt = last < 0 ? 1 / 60 : Math.min((now - last) / 1000, 1 / 30);
		last = now;
		// Damping ratio from "bounce": 0 -> critically damped, 0.9 -> lively.
		const zeta = 1 - bounce * 0.75;
		let moving = false;
		for (const k of KEYS) {
			const stiff = k === "fl" ? 90 : k === "mx" || k === "my" ? 210 : 170;
			const damp = 2 * Math.sqrt(stiff) * zeta;
			const a = stiff * (target[k] - x[k]) - damp * v[k];
			v[k] += a * dt;
			x[k] += v[k] * dt;
			if (Math.abs(target[k] - x[k]) > 0.01 || Math.abs(v[k]) > 0.01) moving = true;
			else {
				x[k] = target[k];
				v[k] = 0;
			}
		}
		write();
		raf = moving ? requestAnimationFrame(step) : 0;
		if (!raf) last = -1;
	}

	function kick() {
		if (reducedMotion) {
			Object.assign(x, target);
			write();
			return;
		}
		if (!active || raf) return;
		raf = requestAnimationFrame(step);
	}

	function park() {
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
		last = -1;
	}

	/** Pointer at (px, py) in 0..1 over the card's untransformed box. */
	function aim(px: number, py: number) {
		const cx = Math.min(1, Math.max(0, px));
		const cy = Math.min(1, Math.max(0, py));
		target.mx = cx * 100;
		target.my = cy * 100;
		// The face turns toward the pointer: the side under it sinks away.
		target.rx = (cy - 0.5) * 2 * tilt;
		target.ry = (cx - 0.5) * 2 * tilt;
		if (flipped) target.ry = -target.ry;
		kick();
	}

	function home() {
		Object.assign(target, { rx: 0, ry: 0, mx: 50, my: 50 });
		kick();
	}

	// Reduced motion: a composed still. Tilt off, sheen parked at a good angle.
	const STILL = { rx: 0, ry: 0, mx: 24, my: 20 };

	$effect(() => {
		// Re-run on these.
		const rm = reducedMotion;
		const on = active;
		const fl = flipped;
		target.fl = fl ? 180 : 0;
		if (rm) {
			park();
			Object.assign(target, STILL);
			Object.assign(x, target);
			x.fl = target.fl;
			for (const k of KEYS) v[k] = 0;
			write();
			return;
		}
		if (!on) {
			park();
			return;
		}
		kick();
		return park;
	});

	// Leaving the reduced-motion still: return to rest.
	$effect(() => {
		if (!reducedMotion) untrack(home);
	});

	let wrap: HTMLElement | undefined = $state();

	$effect(() => {
		const el = wrap;
		if (!el || reducedMotion || !active) return;
		const down = (e: PointerEvent) => {
			downAt = [e.clientX, e.clientY];
			move(e);
		};
		const move = (e: PointerEvent) => {
			const r = el.getBoundingClientRect();
			aim((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
		};
		const leave = () => home();
		el.addEventListener("pointermove", move);
		el.addEventListener("pointerdown", down);
		el.addEventListener("pointerleave", leave);
		el.addEventListener("pointercancel", leave);
		return () => {
			el.removeEventListener("pointermove", move);
			el.removeEventListener("pointerdown", down);
			el.removeEventListener("pointerleave", leave);
			el.removeEventListener("pointercancel", leave);
		};
	});

	function flip() {
		flipped = !flipped;
		if (!reducedMotion) home();
	}

	function onKey(e: KeyboardEvent) {
		const k = e.key;
		if (k === "Enter" || k === " ") {
			e.preventDefault();
			flip();
			return;
		}
		if (k === "Escape" || k === "0") {
			e.preventDefault();
			home();
			return;
		}
		const dir: Record<string, [number, number]> = {
			ArrowLeft: [-1, 0],
			ArrowRight: [1, 0],
			ArrowUp: [0, -1],
			ArrowDown: [0, 1],
		};
		const d = dir[k];
		if (!d) return;
		// Stop the lab stage from switching experiments.
		e.preventDefault();
		e.stopPropagation();
		if (reducedMotion) return;
		const px = Math.min(1, Math.max(0, target.mx / 100 + d[0] * 0.25));
		const py = Math.min(1, Math.max(0, target.my / 100 + d[1] * 0.25));
		aim(px, py);
	}

	// Native listeners on the card itself (not delegated), so stopPropagation
	// keeps the arrow keys from reaching the lab stage's window handler.
	$effect(() => {
		const el = card;
		if (!el) return;
		el.addEventListener("keydown", onKey);
		el.addEventListener("click", onClick);
		return () => {
			el.removeEventListener("keydown", onKey);
			el.removeEventListener("click", onClick);
		};
	});

	let downAt: [number, number] | null = null;
	function onClick(e: MouseEvent) {
		// A tap flips; the click that ends a drag (touch tilting) does not.
		const d = downAt;
		downAt = null;
		if (d && e.detail > 0 && Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 10) return;
		flip();
	}
</script>

<div
	class="root"
	data-foil={foil}
	data-still={reducedMotion}
	style:--sheen={sheen}
	style:--glare={glare}
	style:--mask-front={maskFront}
	style:--mask-back={maskBack}
>
	<div class="wrap" bind:this={wrap}>
		<div class="floor" aria-hidden="true"></div>
		<div
			class="card"
			bind:this={card}
			role="button"
			tabindex="0"
			aria-pressed={flipped}
			aria-label={flipped
				? "Member card, back side. Press Enter to show the front."
				: "Member card, front side. Arrow keys tilt it, Enter flips it."}
			onblur={home}
		>
			<div class="side front">
				<div class="l base"></div>
				<div class="l iris"></div>
				<div class="l band"></div>
				<div class="l etch etch-lo"></div>
				<div class="l etch etch-hi"></div>
				<div class="l etch etch-ink"></div>
				<div class="l grain"></div>
				<div class="l shade"></div>
				<div class="face">
					<div class="top">
						<span class="kind">Member</span>
						<svg class="star" viewBox="0 0 24 24" aria-hidden="true">
							<path
								d="M12 1.5l2.6 7.1 7.4.3-5.8 4.7 2 7.3L12 16.7l-6.2 4.2 2-7.3L2 8.9l7.4-.3z"
								fill="currentColor"
							/>
						</svg>
					</div>
					<div class="chip-gold" aria-hidden="true"></div>
					<div class="num">0427&nbsp;1189&nbsp;3302&nbsp;7716</div>
					<div class="bottom">
						<span class="name">Holder Name</span>
						<span class="since">since 2026</span>
					</div>
				</div>
				<div class="l glare"></div>
				<div class="l halo"></div>
				<div class="l spot"></div>
				<div class="l rim"></div>
			</div>
			<div class="side back">
				<div class="l base"></div>
				<div class="l iris"></div>
				<div class="l band"></div>
				<div class="l etch etch-lo back-etch"></div>
				<div class="l etch etch-hi back-etch"></div>
				<div class="l etch etch-ink back-etch"></div>
				<div class="l shade"></div>
				<div class="face back-face">
					<div class="strip"></div>
					<div class="sign"><span>Signature</span></div>
					<p class="fine">Not transferable. Valid only with the holder's signature.</p>
				</div>
				<div class="l glare"></div>
				<div class="l halo"></div>
				<div class="l spot"></div>
				<div class="l rim"></div>
			</div>
		</div>
	</div>
	<button
		class="mode"
		type="button"
		aria-label="Foil: {foil === 'holo' ? 'holographic' : 'brushed silver'}. Switch foil."
		onclick={() => (foil = foil === "holo" ? "silver" : "holo")}
	>
		<span class="dot" class:on={foil === "holo"}></span>Holo
		<span class="dot silver" class:on={foil === "silver"}></span>Brushed silver
	</button>
</div>

<style>
	.root {
		--sheen: 0.75;
		--glare: 0.7;
		--mask-front: none;
		--mask-back: none;
		--ink: #3b3350;
		--ink-soft: #6d6487;
		--stage-a: #f4f1f7;
		--stage-b: #dcd7e4;
		/* Pastel spectrum, chosen to sit on a pearl base. */
		--c1: #ffb5e2;
		--c2: #d6b8ff;
		--c3: #a9d8ff;
		--c4: #b2f3dc;
		--c5: #fff0a6;
		--c6: #ffc9b3;
		--base: linear-gradient(145deg, #fdfbff 0%, #f6f0fb 45%, #eef1fb 100%);
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		align-content: center;
		gap: clamp(14px, 5cqmin, 40px);
		overflow: hidden;
		background:
			radial-gradient(120% 80% at 50% 38%, var(--stage-a) 0%, var(--stage-b) 100%), var(--stage-b);
		color: var(--ink);
		font-family: ui-sans-serif, system-ui, sans-serif;
		user-select: none;
		-webkit-user-select: none;
	}
	.root[data-foil="silver"] {
		--ink: #2b2f36;
		--ink-soft: #5d636d;
		--stage-a: #eceef1;
		--stage-b: #c9cdd3;
		--base: linear-gradient(150deg, #e9ecef 0%, #c5cad1 40%, #eef0f2 62%, #b6bcc5 100%);
	}

	.wrap {
		position: relative;
		width: min(84cqw, 62cqh * 1.586, 520px);
		aspect-ratio: 1.586;
		perspective: 900px;
		touch-action: none;
	}
	/* The hit area is a little larger than the card so corners are reachable. */
	.wrap::before {
		content: "";
		position: absolute;
		inset: -6%;
	}
	.floor {
		position: absolute;
		left: 8%;
		right: 8%;
		bottom: -9%;
		height: 18%;
		border-radius: 50%;
		background: radial-gradient(closest-side, rgb(60 40 90 / 0.28), transparent);
		filter: blur(6px);
		transform: translateX(calc(var(--ry, 0deg) / 1deg * -0.6%))
			scaleX(calc(1 - var(--pd, 0) * 0.08));
	}

	.card {
		--rx: 0deg;
		--ry: 0deg;
		--mx: 50%;
		--my: 50%;
		--flip: 0deg;
		--pd: 0;
		position: absolute;
		inset: 0;
		border: 0 solid transparent;
		border-radius: clamp(10px, 3.6%, 22px) / clamp(10px, 5.7%, 22px);
		transform-style: preserve-3d;
		transform: rotateX(var(--rx)) rotateY(calc(var(--ry) + var(--flip)));
		outline: none;
		cursor: pointer;
		will-change: transform;
	}
	.card:focus-visible {
		box-shadow:
			0 0 0 3px #f6f2ff,
			0 0 0 5px #6b56c9;
	}
	.side {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		overflow: hidden;
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
		isolation: isolate;
		box-shadow:
			0 1px 1px rgb(40 30 70 / 0.08),
			0 12px 28px -8px rgb(50 30 90 / 0.28),
			0 30px 60px -20px rgb(50 30 90 / 0.25);
	}
	.back {
		transform: rotateY(180deg);
	}
	.l {
		position: absolute;
		inset: 0;
		border: 0 solid transparent;
		pointer-events: none;
	}
	.base {
		background: var(--base);
	}

	/* Broad iridescence: a soft spectrum that slides opposite to the pointer. */
	.iris {
		background: repeating-linear-gradient(
			118deg,
			var(--c1) 0%,
			var(--c2) 7%,
			var(--c3) 14%,
			var(--c4) 21%,
			var(--c5) 28%,
			var(--c6) 35%,
			var(--c1) 42%
		);
		background-size: 260% 260%;
		background-position: calc(100% - var(--mx)) calc(100% - var(--my));
		opacity: calc(var(--sheen) * 0.5);
		mix-blend-mode: multiply;
	}
	/* The rainbow band: one saturated stripe that sweeps across with the angle. */
	.band {
		background: linear-gradient(
			118deg,
			transparent 34%,
			var(--c3) 40%,
			var(--c4) 44%,
			var(--c5) 48%,
			var(--c1) 52%,
			var(--c2) 56%,
			transparent 63%
		);
		/* 200%: the band's centre maps onto the card for every pointer position. */
		background-size: 200% 200%;
		background-position: calc(100% - var(--mx)) calc(100% - var(--my));
		opacity: calc(var(--sheen) * 0.85);
		mix-blend-mode: multiply;
		filter: saturate(1.7);
	}

	/* Embossed guilloche: one mask, three offset fills = light rim, shadow, ink. */
	.etch {
		mask-image: var(--mask-front);
		-webkit-mask-image: var(--mask-front);
		mask-size: 100% 100%;
		-webkit-mask-size: 100% 100%;
		mask-repeat: no-repeat;
		-webkit-mask-repeat: no-repeat;
	}
	.back-etch {
		mask-image: var(--mask-back);
		-webkit-mask-image: var(--mask-back);
	}
	.etch-lo {
		background: rgb(70 40 110 / 0.35);
		translate: calc(var(--ry) / 1deg * -0.03px + 0.4px) calc(var(--rx) / 1deg * 0.03px + 0.6px);
	}
	.etch-hi {
		background: #fff;
		opacity: 0.9;
		translate: calc(var(--ry) / 1deg * 0.03px - 0.4px) calc(var(--rx) / 1deg * -0.03px - 0.5px);
	}
	/* The engraved lines carry the full spectrum, so they shimmer as you tilt. */
	.etch-ink {
		background: repeating-linear-gradient(
			62deg,
			#ff7fca 0%,
			#a98bff 6%,
			#5fc2ff 12%,
			#57e3b0 18%,
			#ffd84f 24%,
			#ff9a7a 30%,
			#ff7fca 36%
		);
		background-size: 240% 240%;
		background-position: var(--mx) var(--my);
		opacity: calc(0.35 + var(--sheen) * 0.6);
	}
	.grain {
		background:
			repeating-linear-gradient(0deg, rgb(255 255 255 / 0.05) 0 1px, transparent 1px 3px),
			conic-gradient(
				from calc(var(--ry) * 4 + 20deg) at var(--mx) var(--my),
				var(--c1),
				var(--c3),
				var(--c5),
				var(--c2),
				var(--c4),
				var(--c1)
			);
		opacity: calc(var(--sheen) * 0.28 * (0.4 + var(--pd)));
		mix-blend-mode: color-dodge;
	}

	/* Light falls off away from the pointer, so the glare has something to beat. */
	.shade {
		background: radial-gradient(
			farthest-corner circle at var(--mx) var(--my),
			rgb(255 255 255 / 0) 18%,
			rgb(70 50 120 / 0.34) 100%
		);
		opacity: calc(var(--glare) * (0.35 + var(--pd) * 0.9));
		mix-blend-mode: multiply;
	}
	.glare {
		background:
			radial-gradient(
				circle at var(--mx) var(--my),
				rgb(255 255 255 / 0.95) 0%,
				rgb(255 255 255 / 0.5) 9%,
				rgb(255 255 255 / 0) 34%
			),
			radial-gradient(
				farthest-corner circle at var(--mx) var(--my),
				rgb(255 255 255 / 0.15) 10%,
				rgb(30 10 60 / 0.18) 120%
			);
		opacity: calc(var(--glare) * (0.45 + var(--pd) * 0.55));
		mix-blend-mode: soft-light;
	}
	.spot {
		position: absolute;
		inset: 0;
		background: radial-gradient(
			circle at var(--mx) var(--my),
			rgb(255 255 255 / 0.95) 0%,
			rgb(255 250 240 / 0.6) 7%,
			rgb(255 255 255 / 0) 26%
		);
		mix-blend-mode: normal;
		opacity: calc(0.3 + var(--pd) * 0.7);
	}
	/* A faint spectral halo around the hotspot, so it reads on a pale foil. */
	.halo {
		position: absolute;
		inset: 0;
		background: radial-gradient(
			circle at var(--mx) var(--my),
			transparent 0 9%,
			rgb(255 160 220 / 0.5) 13%,
			rgb(170 200 255 / 0.45) 18%,
			rgb(180 250 220 / 0.3) 23%,
			transparent 30%
		);
		mix-blend-mode: multiply;
		opacity: calc(var(--sheen) * (0.2 + var(--pd) * 0.8));
	}
	.root[data-foil="silver"] .halo {
		filter: grayscale(1);
	}
	.rim {
		border-radius: inherit;
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.7),
			inset 0 -1px 0 1px rgb(80 60 120 / 0.08);
	}

	/* Card face type. */
	.face {
		position: absolute;
		inset: 0;
		padding: 6.5% 7%;
		display: grid;
		grid-template-rows: auto 1fr auto auto;
		font-size: clamp(9px, calc(min(84cqw, 62cqh * 1.586, 520px) * 0.032), 17px);
		color: var(--ink);
		pointer-events: none;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.kind {
		font-size: 0.82em;
		font-weight: 650;
		letter-spacing: 0.34em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.star {
		width: 1.9em;
		height: 1.9em;
		color: var(--ink);
		opacity: 0.85;
		filter: drop-shadow(0 1px 0 rgb(255 255 255 / 0.9)) drop-shadow(0 -0.5px 0 rgb(40 20 80 / 0.3));
	}
	.chip-gold {
		align-self: center;
		width: 13%;
		aspect-ratio: 1.3;
		border-radius: 18%;
		background:
			linear-gradient(
				90deg,
				transparent 30%,
				rgb(120 90 40 / 0.35) 31% 33%,
				transparent 34% 66%,
				rgb(120 90 40 / 0.35) 67% 69%,
				transparent 70%
			),
			linear-gradient(0deg, transparent 47%, rgb(120 90 40 / 0.35) 48% 52%, transparent 53%),
			linear-gradient(135deg, #f8e4b0, #d9b46a 50%, #f5dc9e);
		box-shadow:
			inset 0 0 0 1px rgb(140 100 40 / 0.4),
			0 1px 0 rgb(255 255 255 / 0.8);
	}
	.root[data-foil="silver"] .chip-gold {
		filter: saturate(0.2) brightness(1.02);
	}
	.num {
		font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
		font-size: 1.42em;
		letter-spacing: 0.12em;
		font-weight: 500;
		color: rgb(255 255 255 / 0.65);
		text-shadow:
			-0.5px -0.5px 0 rgb(255 255 255 / 0.95),
			0.6px 0.8px 0 rgb(40 20 80 / 0.45),
			1px 1.4px 1.5px rgb(40 20 80 / 0.2);
		margin-bottom: 0.7em;
		white-space: nowrap;
	}
	.bottom {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	.name {
		font-size: 1em;
		font-weight: 600;
		letter-spacing: 0.16em;
		text-transform: uppercase;
	}
	.since {
		font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
		font-size: 0.72em;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}

	.back-face {
		grid-template-rows: auto auto 1fr;
		padding: 0 0 7%;
		gap: 7%;
	}
	.strip {
		margin-top: 9%;
		height: 2.6em;
		background: linear-gradient(180deg, #2a2438, #17131f 60%, #2d2640);
	}
	.sign {
		margin: 0 7%;
		height: 2.2em;
		width: 62%;
		border-radius: 3px;
		background: repeating-linear-gradient(-45deg, #fbf8ff 0 3px, #ece4f8 3px 6px);
		box-shadow: inset 0 0 0 1px rgb(80 60 120 / 0.2);
		display: flex;
		align-items: center;
		padding: 0 0.7em;
	}
	.sign span {
		font-size: 0.62em;
		letter-spacing: 0.2em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.fine {
		margin: 0 7%;
		align-self: end;
		font-size: 0.62em;
		line-height: 1.5;
		letter-spacing: 0.04em;
		color: var(--ink-soft);
		max-width: 70%;
	}

	/* ---- Brushed silver: grey anisotropic streaks instead of the spectrum ---- */
	.root[data-foil="silver"] .iris {
		background:
			repeating-linear-gradient(
				90deg,
				rgb(255 255 255 / 0.55) 0 1px,
				rgb(90 96 106 / 0.18) 1px 2px,
				rgb(255 255 255 / 0.2) 2px 3.5px,
				rgb(60 66 76 / 0.12) 3.5px 5px
			),
			repeating-linear-gradient(
				90deg,
				transparent 0 11px,
				rgb(255 255 255 / 0.35) 11px 12px,
				transparent 12px 23px,
				rgb(40 44 52 / 0.12) 23px 24px
			);
		background-size: auto;
		background-position: 0 0;
		opacity: 0.9;
		mix-blend-mode: overlay;
	}
	.root[data-foil="silver"] .band {
		/* A vertical anisotropic highlight: brushed metal stretches light across the grain. */
		background: linear-gradient(
			90deg,
			transparent 30%,
			rgb(255 255 255 / 0.15) 40%,
			rgb(255 255 255 / 0.85) 48%,
			rgb(255 255 255 / 0.95) 50%,
			rgb(255 255 255 / 0.85) 52%,
			rgb(255 255 255 / 0.15) 60%,
			transparent 70%
		);
		background-size: 300% 100%;
		background-position: calc(100% - var(--mx) * 1.3 + 15%) 0;
		mix-blend-mode: soft-light;
		filter: none;
		opacity: calc(0.5 + var(--sheen) * 0.5);
	}
	.root[data-foil="silver"] .band::after {
		content: "";
		position: absolute;
		inset: 0;
		background: linear-gradient(
			90deg,
			transparent 42%,
			rgb(255 255 255 / 0.55) 50%,
			transparent 58%
		);
		background-size: 300% 100%;
		background-position: inherit;
		mix-blend-mode: overlay;
	}
	.root[data-foil="silver"] .etch-ink {
		background: linear-gradient(
			90deg,
			#6c727c 0%,
			#f4f6f8 30%,
			#8d939c 50%,
			#ffffff 70%,
			#6c727c 100%
		);
		background-size: 260% 100%;
		background-position: var(--mx) 0;
		opacity: 0.8;
	}
	.root[data-foil="silver"] .etch-lo {
		background: rgb(30 34 40 / 0.4);
	}
	.root[data-foil="silver"] .grain {
		background: repeating-linear-gradient(90deg, rgb(255 255 255 / 0.4) 0 1px, transparent 1px 2px);
		opacity: calc(var(--sheen) * 0.25);
		mix-blend-mode: overlay;
	}
	.root[data-foil="silver"] .num {
		text-shadow:
			-0.5px -0.5px 0 rgb(255 255 255 / 0.95),
			0.6px 0.8px 0 rgb(20 24 30 / 0.5),
			1px 1.4px 1.5px rgb(20 24 30 / 0.2);
	}
	.root[data-foil="silver"] .floor {
		background: radial-gradient(closest-side, rgb(20 24 30 / 0.3), transparent);
	}

	/* ---- Foil switch chip ---- */
	.mode {
		display: inline-flex;
		align-items: center;
		gap: 0.5em;
		padding: 0.55em 1.05em;
		border: 1px solid rgb(80 60 120 / 0.18);
		border-radius: 999px;
		background: rgb(255 255 255 / 0.6);
		color: var(--ink);
		font:
			600 clamp(11px, 1.6cqmin, 13px) / 1 ui-sans-serif,
			system-ui,
			sans-serif;
		letter-spacing: 0.06em;
		cursor: pointer;
		box-shadow:
			0 1px 0 rgb(255 255 255 / 0.9) inset,
			0 4px 14px -6px rgb(50 30 90 / 0.3);
		transition:
			transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1),
			background-color 0.2s;
	}
	.mode:hover {
		background: rgb(255 255 255 / 0.85);
	}
	.mode:active {
		transform: scale(0.96);
	}
	.mode:focus-visible {
		outline: 2px solid #6b56c9;
		outline-offset: 2px;
	}
	.dot {
		width: 0.85em;
		height: 0.85em;
		border-radius: 50%;
		border: 1px solid rgb(80 60 120 / 0.25);
		background: conic-gradient(var(--c1), var(--c3), var(--c5), var(--c2), var(--c1));
		opacity: 0.35;
		transition: opacity 0.2s;
		margin-left: 0.3em;
	}
	.dot.silver {
		background: linear-gradient(90deg, #8d939c, #f4f6f8, #8d939c);
	}
	.dot.on {
		opacity: 1;
	}

	/* Reduced motion: no transitions on the chip either. */
	.root[data-still="true"] .mode {
		transition: none;
	}
</style>
