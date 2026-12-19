<!--
	Liquid OTP caret. A real hidden input drives six slots. The liquid (caret,
	filled slots, red droplets, success pill) is a set of plain SVG shapes
	behind one goo filter: blur, alpha threshold, then the sharp source
	composited atop so edges stay clean. Every shape is moved by springs in a
	frame loop that writes attributes directly. Digits and the label are HTML
	above the filter so they stay crisp. Under reduced motion the SVG is not
	rendered at all and the same state is shown with borders and fills.
-->
<script lang="ts">
	import { frameLoop } from "../../loop.js";
	import type { ExperimentProps } from "../../types.js";
	import { clamp01, mixHex, smoothstep, spring, stepSpring } from "./physics.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	const CODE = "418207";
	const N = 6;
	const SLOTS = Array.from({ length: N }, (_, i) => i);
	const DROP = "#e05a4c";
	const INK = "#17181c";

	// Error timeline (ms after the check fails).
	const HANG_UNTIL = 1250;
	const CLEAR_AT = 1650;

	const uid = $props.id();
	const filterId = `lab-otp-goo-${uid}`;
	const hintId = `lab-otp-hint-${uid}`;

	const goo = $derived(Number(controls.goo ?? 1));
	const lag = $derived(Number(controls.lag ?? 0.6));
	const drip = $derived(Number(controls.drip ?? 0.85));
	const pace = $derived(Number(controls.paste ?? 80));
	const ivory = $derived(String(controls.ivory ?? "#efe6d2"));
	const tint = $derived(String(controls.tint ?? "#a3dcb0"));

	type Phase = "idle" | "checking" | "error" | "success";

	let digits = $state<string[]>(Array(N).fill(""));
	let caret = $state(0);
	let phase = $state<Phase>("idle");
	let phaseAt = 0;
	let focused = $state(false);
	let ringOn = $state(false);
	let verified = $state(false);
	let showAgain = $state(false);
	let message = $state("");
	let announce = $state("");
	let box = $state({ w: 0, h: 0 });

	let root: HTMLDivElement | undefined = $state();
	let input: HTMLInputElement | undefined = $state();
	let svg: SVGSVGElement | undefined = $state();

	// ── layout (px, from the host box) ───────────────────────────────────
	const L = $derived.by(() => {
		const { w, h } = box;
		const G = 0.16;
		const S = Math.max(26, Math.min((w * 0.86) / (N + (N - 1) * G), h * 0.15, 76));
		const g = S * G;
		const sh = S * 1.3;
		const fw = N * S + (N - 1) * g;
		const fx = (w - fw) / 2;
		const fy = h * 0.5 - sh * 0.5;
		const pad = S * 0.8;
		const padB = S * 2.1;
		const pillW = Math.min(fw * 0.64, S * 3.9);
		const pillH = sh * 0.72;
		return {
			S,
			g,
			sh,
			fw,
			fx,
			fy,
			pad,
			padB,
			pillW,
			pillH,
			svgW: fw + pad * 2,
			svgH: sh + pad + padB,
		};
	});

	// Slot centre in SVG space.
	const sx = (i: number) => L.pad + i * (L.S + L.g) + L.S / 2;
	const sy = () => L.pad + L.sh / 2;

	// ── timers (sequences), all cancelled on reset and teardown ──────────
	const timers = new Set<ReturnType<typeof setTimeout>>();
	function later(ms: number, fn: () => void) {
		const t = setTimeout(() => {
			timers.delete(t);
			fn();
		}, ms);
		timers.add(t);
	}
	function cancelTimers() {
		for (const t of timers) clearTimeout(t);
		timers.clear();
	}
	$effect(() => () => cancelTimers());

	function setPhase(p: Phase) {
		phase = p;
		phaseAt = performance.now();
	}

	function reset(refocus = true) {
		cancelTimers();
		digits = Array(N).fill("");
		caret = 0;
		verified = false;
		showAgain = false;
		message = "";
		setPhase("idle");
		if (refocus) input?.focus();
	}

	function maybeCheck() {
		if (digits.some((d) => d === "")) return;
		setPhase("checking");
		later(reducedMotion ? 0 : 320, () => {
			if (digits.join("") === CODE) {
				setPhase("success");
				message = "";
				announce = "Code verified.";
				later(reducedMotion ? 0 : 460, () => (verified = true));
				later(reducedMotion ? 300 : 1100, () => (showAgain = true));
			} else {
				setPhase("error");
				message = "Those digits don't match. Try again.";
				announce = "Those digits don't match. Try again.";
				const clearAt = reducedMotion ? 1400 : CLEAR_AT;
				for (let k = 0; k < N; k++) {
					later(clearAt + k * (reducedMotion ? 0 : 55), () => {
						digits[N - 1 - k] = "";
						caret = 0;
						if (k === N - 1) setPhase("idle");
					});
				}
				later(clearAt + 2200, () => (message = ""));
			}
		});
	}

	function put(d: string) {
		if (phase === "checking" || phase === "success") return;
		if (phase === "error") reset(false);
		message = "";
		digits[caret] = d;
		if (caret < N - 1) caret += 1;
		maybeCheck();
	}

	function pasteDigits(raw: string) {
		const ds = raw.replace(/\D/g, "").slice(0, N).split("");
		if (!ds.length || phase === "checking" || phase === "success") return;
		if (phase === "error" || ds.length === N) reset(false);
		const start = ds.length === N ? 0 : caret;
		const step = reducedMotion ? 0 : pace;
		ds.forEach((d, k) => {
			if (start + k >= N) return;
			const fill = () => {
				digits[start + k] = d;
				caret = Math.min(start + k + 1, N - 1);
				if (k === ds.length - 1 || start + k === N - 1) maybeCheck();
			};
			if (step === 0) fill();
			else later(k * step, fill);
		});
	}

	function onkeydown(e: KeyboardEvent) {
		if (phase === "success") {
			if (e.key === "Escape" || e.key === "Enter") {
				e.preventDefault();
				reset();
			}
			return;
		}
		if (phase === "checking") return;
		const k = e.key;
		if (k === "Backspace") {
			e.preventDefault();
			if (phase === "error") return reset(false);
			if (digits[caret] !== "") digits[caret] = "";
			else if (caret > 0) {
				caret -= 1;
				digits[caret] = "";
			}
		} else if (k === "Delete") {
			e.preventDefault();
			digits[caret] = "";
		} else if (k === "ArrowLeft" || k === "ArrowRight") {
			e.preventDefault();
			caret = Math.max(0, Math.min(N - 1, caret + (k === "ArrowLeft" ? -1 : 1)));
		} else if (k === "Home" || k === "End") {
			e.preventDefault();
			caret = k === "Home" ? 0 : N - 1;
		}
	}

	function oninput() {
		if (!input) return;
		const v = input.value.replace(/\D/g, "");
		input.value = "";
		if (v.length === 1) put(v);
		else if (v.length > 1) pasteDigits(v);
	}

	function onpaste(e: ClipboardEvent) {
		e.preventDefault();
		pasteDigits(e.clipboardData?.getData("text") ?? "");
	}

	function onpointerdown(e: PointerEvent) {
		if (document.activeElement !== input) pointerFocus = true;
		if (phase !== "idle" || !input) return;
		const r = input.getBoundingClientRect();
		const x = e.clientX - r.left;
		caret = Math.max(0, Math.min(N - 1, Math.floor((x + L.g / 2) / (L.S + L.g))));
	}

	// ── box size ─────────────────────────────────────────────────────────
	$effect(() => {
		if (!root) return;
		const ro = new ResizeObserver(([r]) => {
			box = { w: r.contentRect.width, h: r.contentRect.height };
		});
		ro.observe(root);
		return () => ro.disconnect();
	});

	// ── liquid simulation ────────────────────────────────────────────────
	const head = { x: spring(), y: spring(), r: spring() };
	const tail = { x: spring(), y: spring(), r: spring() };
	const blobs = SLOTS.map(() => ({ cx: spring(), cy: spring(), w: spring(), h: spring() }));
	const drops = SLOTS.map(() => ({ y: spring(), r: spring() }));
	const mix = spring();
	const wells = spring(1);
	let seeded = false;
	// Forces one write after a control or layout change while at rest.
	let dirty = true;

	function seed() {
		const c = caret;
		head.x.x = tail.x.x = sx(c);
		head.y.x = tail.y.x = sy();
		head.r.x = tail.r.x = L.S * 0.14;
		SLOTS.forEach((i) => {
			const b = blobs[i];
			const f = digits[i] !== "";
			b.cx.x = sx(i);
			b.cy.x = sy();
			b.w.x = f ? L.S : 0;
			b.h.x = f ? L.sh : 0;
			drops[i].y.x = L.pad + L.sh - L.S * 0.2;
		});
		seeded = true;
	}

	function tick(now: number, dtMs: number) {
		if (!svg || box.w === 0) return;
		if (!seeded) seed();
		const dt = Math.min(dtMs, 50) / 1000;
		const e = now - phaseAt;
		const { S, sh, pad, pillW, pillH, fw } = L;
		const cxF = pad + fw / 2;
		const cyF = sy();
		const slotBottom = pad + sh;
		let energy = 0;

		// Caret target.
		const onFilled = digits[caret] !== "";
		let tx = sx(caret);
		const ty = cyF;
		let tr = focused ? S * 0.2 : S * 0.14;
		if (onFilled) tr = S * 0.16;
		if (phase === "checking") tr = 0;
		if (phase === "error" && e < CLEAR_AT) tr = 0;
		if (phase === "success") {
			tx = cxF;
			tr = 0;
		}
		if (focused && phase === "idle" && !onFilled) tr *= 1 + 0.07 * Math.sin(now * 0.0026);
		const kHead = 260;
		const kTail = kHead * (1 - 0.85 * lag);
		energy += stepSpring(head.x, tx, kHead, 1, dt);
		energy += stepSpring(head.y, ty, kHead, 1, dt);
		energy += stepSpring(head.r, tr, 260, 1, dt);
		energy += stepSpring(tail.x, tx, kTail, 1, dt);
		energy += stepSpring(tail.y, ty, kTail, 1, dt);
		energy += stepSpring(tail.r, tr * 0.86, kTail, 1, dt);

		// Slot blobs.
		const succ = phase === "success";
		for (const i of SLOTS) {
			const b = blobs[i];
			const filled = digits[i] !== "";
			let cx = sx(i);
			let w = filled ? S : 0;
			let h = filled ? sh : 0;
			let k = 300;
			if (filled && i === caret && focused && phase === "idle") {
				w *= 1.06;
				h *= 1.04;
			}
			if (succ) {
				const order = Math.abs(i - (N - 1) / 2) * 70;
				k = 120;
				if (e < 150 + order) {
					cx = sx(i) + (cxF - sx(i)) * 0.32;
					w = S * 1.18;
					h = sh * 0.94;
				} else {
					cx = cxF;
					w = pillW;
					h = pillH;
				}
			}
			energy += stepSpring(b.cx, cx, k, 1, dt);
			energy += stepSpring(b.cy, cyF, k, 1, dt);
			energy += stepSpring(b.w, w, k, 1, dt);
			energy += stepSpring(b.h, h, k, 1, dt);

			// Red droplet: forms at the slot foot, falls on a heavy wobbly spring, is pulled back.
			const d = drops[i];
			const foot = slotBottom - S * 0.2;
			let dy = foot;
			let dr = 0;
			let kd = 70;
			let zd = 0.42;
			if (phase === "error" && filled) {
				const at = i * 70;
				if (e >= at && e < HANG_UNTIL + i * 25) {
					dy = slotBottom + drip * S * 0.85;
					dr = S * 0.13;
				} else if (e >= HANG_UNTIL) {
					kd = 160;
					zd = 0.9;
				}
			}
			energy += stepSpring(d.y, dy, kd, zd, dt);
			energy += stepSpring(d.r, dr, dr > 0 ? 220 : 120, 0.75, dt);
		}
		energy += stepSpring(mix, succ && e > 200 ? 1 : 0, 60, 1, dt);
		energy += stepSpring(wells, succ ? 0 : 1, 140, 1, dt);

		// Everything at rest and nothing breathing: skip the DOM writes (the filter
		// then has nothing to re-rasterise). The loop itself is ~free.
		const breathing = focused && phase === "idle" && !onFilled;
		if (energy < 0.02 && !breathing && !dirty && (phase === "idle" || e > 1200)) return;
		dirty = false;
		write(e, slotBottom);
	}

	// ── DOM writes (no Svelte reactivity per frame) ──────────────────────
	function write(e: number, slotBottom: number) {
		if (!svg || !root) return;
		const { S } = L;
		const rects = svg.querySelectorAll<SVGRectElement>("rect.blob");
		const drA = svg.querySelectorAll<SVGCircleElement>("circle.foot");
		const drB = svg.querySelectorAll<SVGCircleElement>("circle.drop");
		const strands = svg.querySelectorAll<SVGPolygonElement>("polygon.strand");
		const cc = svg.querySelectorAll<SVGCircleElement>("circle.caret");
		const glyphs = root.querySelectorAll<HTMLElement>(".digit");
		const dashes = root.querySelectorAll<HTMLElement>(".dash");
		const wellEls = root.querySelectorAll<HTMLElement>(".well");
		const fill = mixHex(ivory, tint, mix.x);
		const succ = phase === "success";

		for (const i of SLOTS) {
			const b = blobs[i];
			const w = Math.max(0, b.w.x);
			const h = Math.max(0, b.h.x);
			const rx = Math.min(w, h) * (0.27 + 0.23 * mix.x);
			const el = rects[i];
			el.setAttribute("x", String(b.cx.x - w / 2));
			el.setAttribute("y", String(b.cy.x - h / 2));
			el.setAttribute("width", String(w));
			el.setAttribute("height", String(h));
			el.setAttribute("rx", String(rx));
			el.setAttribute("fill", fill);

			const d = drops[i];
			const r = Math.max(0, d.r.x);
			// Foot bead on the slot rim, a thinning strand, and the heavy drop.
			const footY = slotBottom - S * 0.02;
			const len = Math.max(0, d.y.x - footY);
			// The strand is a tapered quad: wide at the rim, a neck just above the drop.
			const top = r * 0.95;
			const neckW = r * Math.max(0.58, 0.85 - len / (S * 2.4));
			const x0 = sx(i);
			const y1 = d.y.x - r * 0.4;
			strands[i].setAttribute(
				"points",
				r < 0.5
					? "0,0"
					: `${x0 - top},${footY} ${x0 + top},${footY} ${x0 + neckW},${y1} ${x0 - neckW},${y1}`
			);
			drA[i].setAttribute("cx", String(x0));
			drA[i].setAttribute("cy", String(footY));
			drA[i].setAttribute("r", String(r * 0.7));
			drB[i].setAttribute("cx", String(sx(i)));
			drB[i].setAttribute("cy", String(d.y.x));
			drB[i].setAttribute("r", String(r));

			// Digits ride their blob: scale with it, converge and fade on success.
			const g = glyphs[i];
			const s = clamp01(Math.min(w / S, h / L.sh));
			const fade = succ ? 1 - smoothstep(60, 320, e) : 1;
			g.style.transform = `translate(${b.cx.x - sx(i)}px, 0) scale(${0.55 + 0.45 * s})`;
			g.style.opacity = String(s * fade);

			// The resting dash melts away as the caret head passes over its slot.
			const near = Math.abs(head.x.x - sx(i)) / (S * 0.9);
			dashes[i].style.opacity = String(0.7 * clamp01(near - 0.15) * wells.x);
			wellEls[i].style.opacity = String(wells.x);
		}

		// Caret: head, two bridge beads that thin as it stretches, tail.
		const dx = head.x.x - tail.x.x;
		const dy = head.y.x - tail.y.x;
		const dist = Math.hypot(dx, dy);
		const rMin = Math.max(0, Math.min(head.r.x, tail.r.x));
		const neck = Math.max(0.34, Math.min(0.9, 1 - dist / (S * 1.5)));
		const parts: [number, number, number][] = [
			[tail.x.x, tail.y.x, Math.max(0, tail.r.x)],
			[tail.x.x + dx / 3, tail.y.x + dy / 3, rMin * neck],
			[tail.x.x + (dx * 2) / 3, tail.y.x + (dy * 2) / 3, rMin * neck],
			[head.x.x, head.y.x, Math.max(0, head.r.x)],
		];
		parts.forEach(([x, y, r], j) => {
			cc[j].setAttribute("cx", String(x));
			cc[j].setAttribute("cy", String(y));
			cc[j].setAttribute("r", String(r));
			cc[j].setAttribute("fill", ivory);
		});
	}

	$effect(() => {
		if (!active || reducedMotion || box.w === 0) return;
		return frameLoop(tick);
	});

	// Layout changes re-seed the liquid so nothing flies in from stale coordinates.
	$effect(() => {
		void L;
		seeded = false;
		dirty = true;
	});
	$effect(() => {
		void [ivory, tint, goo];
		dirty = true;
	});

	// Leaving motion mode: drop the per-frame inline styles.
	$effect(() => {
		if (!reducedMotion || !root) return;
		root.querySelectorAll<HTMLElement>(".digit, .dash, .well").forEach((el) => {
			el.style.transform = "";
			el.style.opacity = "";
		});
	});

	// Text inputs always match :focus-visible, so the ring is shown only when focus
	// did not come from a pointer.
	let pointerFocus = false;
	function onfocus() {
		focused = true;
		ringOn = !pointerFocus;
		pointerFocus = false;
	}
	function onblur() {
		focused = false;
		ringOn = false;
	}
</script>

<div
	bind:this={root}
	class="lab-liquid-otp-caret"
	data-rm={reducedMotion}
	data-phase={phase}
	data-paused={!active}
	style:--ivory={ivory}
	style:--tint={tint}
	style:--drop={DROP}
	style:--ink={INK}
	style:--S="{L.S}px"
	style:--g="{L.g}px"
	style:--sh="{L.sh}px"
>
	<header class="head" style:top="{L.fy - L.S * 1.45}px">
		<p class="title">Confirm it's you</p>
		<p class="sub">Six digits, sent a moment ago.</p>
	</header>

	<div
		class="field"
		style:left="{L.fx}px"
		style:top="{L.fy}px"
		style:width="{L.fw}px"
		style:height="{L.sh}px"
	>
		<div class="halo" data-on={ringOn}></div>

		{#each SLOTS as i (i)}
			<div
				class="well"
				data-filled={digits[i] !== ""}
				data-caret={i === caret && phase === "idle"}
				data-focused={focused}
				style:left="{i * (L.S + L.g)}px"
			>
				<span class="dash"></span>
			</div>
		{/each}

		{#if !reducedMotion}
			<svg
				bind:this={svg}
				class="goo"
				aria-hidden="true"
				width={L.svgW}
				height={L.svgH}
				style:left="{-L.pad}px"
				style:top="{-L.pad}px"
			>
				<defs>
					<filter
						id={filterId}
						filterUnits="userSpaceOnUse"
						x="0"
						y="0"
						width={L.svgW}
						height={L.svgH}
						color-interpolation-filters="sRGB"
					>
						<feGaussianBlur in="SourceGraphic" stdDeviation={L.S * 0.11 * goo} result="blur" />
						<feColorMatrix
							in="blur"
							mode="matrix"
							values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 38 -16"
							result="goo"
						/>
						<feComposite in="SourceGraphic" in2="goo" operator="atop" />
					</filter>
				</defs>
				<g filter="url(#{filterId})">
					{#each SLOTS as i (i)}
						<rect class="blob" width="0" height="0" />
					{/each}
					{#each SLOTS as i (i)}
						<circle class="foot" r="0" fill={DROP} />
						<polygon class="strand" points="0,0" fill={DROP} fill-opacity="0.85" />
						<circle class="drop" r="0" fill={DROP} />
					{/each}
					{#each { length: 4 }, j (j)}
						<circle class="caret" r="0" />
					{/each}
				</g>
			</svg>
		{/if}

		{#each SLOTS as i (i)}
			<span
				class="digit"
				aria-hidden="true"
				data-caret={i === caret && focused && phase === "idle"}
				style:left="{i * (L.S + L.g)}px"
			>
				{digits[i]}
			</span>
		{/each}

		<div class="pill" data-on={verified} aria-hidden="true">
			<svg class="check" viewBox="0 0 20 20" aria-hidden="true">
				<path d="M4.5 10.6 8.2 14.1 15.6 6.2" />
			</svg>
			<span>Verified</span>
		</div>

		<input
			bind:this={input}
			class="input"
			type="text"
			inputmode="numeric"
			autocomplete="one-time-code"
			aria-label="Verification code, six digits"
			aria-describedby={hintId}
			disabled={phase === "success"}
			{onkeydown}
			{oninput}
			{onpaste}
			{onpointerdown}
			{onfocus}
			{onblur}
		/>
	</div>

	<div class="below" style:top="{L.fy + L.sh + L.S * 0.55 + drip * L.S * 0.6}px">
		<p class="msg" data-on={message !== ""} aria-hidden="true">{message || "\u00a0"}</p>
		<p class="hint" id={hintId}>try 418 207</p>
		{#if showAgain}
			<button type="button" class="again" onclick={() => reset()}>Start over</button>
		{/if}
	</div>

	<p class="sr" aria-live="polite">{announce}</p>
</div>

<style>
	.lab-liquid-otp-caret {
		--ivory: #efe6d2;
		--tint: #a3dcb0;
		--drop: #e05a4c;
		--ink: #17181c;
		--graphite: #1f2024;
		--S: 60px;
		--g: 10px;
		--sh: 78px;
		position: absolute;
		inset: 0;
		overflow: hidden;
		color: #d9d3c6;
		background: radial-gradient(120% 80% at 50% 42%, #1c1d21 0%, #131417 55%, #0d0e10 100%);
		font-family:
			ui-sans-serif,
			system-ui,
			-apple-system,
			"Segoe UI",
			sans-serif;
	}
	.head {
		position: absolute;
		left: 0;
		right: 0;
		transform: translateY(-100%);
		text-align: center;
		margin: 0;
		padding: 0 16px;
	}
	.title {
		margin: 0;
		font-size: clamp(15px, calc(var(--S) * 0.3), 20px);
		font-weight: 600;
		letter-spacing: -0.01em;
		color: #ece6d8;
	}
	.sub {
		margin: 0.4em 0 0;
		font-size: clamp(12px, calc(var(--S) * 0.2), 14px);
		color: #8d897f;
	}
	.field {
		position: absolute;
	}
	.halo {
		position: absolute;
		inset: calc(var(--g) * -0.9);
		border: 1.5px solid transparent;
		border-radius: calc(var(--S) * 0.38);
		pointer-events: none;
		transition: border-color 180ms cubic-bezier(0.2, 0.7, 0.2, 1);
	}
	[data-phase="success"] .halo {
		opacity: 0;
	}
	.halo[data-on="true"] {
		border-color: color-mix(in oklab, var(--ivory) 38%, transparent);
	}
	.well {
		position: absolute;
		top: 0;
		width: var(--S);
		height: var(--sh);
		border-radius: calc(var(--S) * 0.27);
		background: var(--graphite);
		border: 1px solid rgb(239 230 210 / 0.06);
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.03),
			inset 0 -10px 18px rgb(0 0 0 / 0.25);
		transition: border-color 160ms ease-out;
	}
	.dash {
		position: absolute;
		left: 50%;
		bottom: 17%;
		width: 34%;
		height: max(3px, calc(var(--S) * 0.06));
		border-radius: 99px;
		transform: translateX(-50%);
		background: var(--ivory);
		opacity: 0.7;
	}
	.goo {
		position: absolute;
		pointer-events: none;
		overflow: visible;
	}
	.digit {
		position: absolute;
		top: 0;
		width: var(--S);
		height: var(--sh);
		display: grid;
		place-items: center;
		font-size: calc(var(--S) * 0.46);
		font-weight: 560;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
		pointer-events: none;
		will-change: transform, opacity;
	}
	.digit::after {
		content: "";
		position: absolute;
		left: 38%;
		right: 38%;
		bottom: 18%;
		height: 2px;
		border-radius: 2px;
		background: var(--ink);
		opacity: 0;
		transition: opacity 140ms ease-out;
	}
	.digit[data-caret="true"]::after {
		opacity: 0.55;
	}
	.pill {
		position: absolute;
		left: 50%;
		top: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45em;
		transform: translate(-50%, -50%) scale(0.92);
		font-size: calc(var(--S) * 0.32);
		font-weight: 620;
		letter-spacing: -0.005em;
		color: color-mix(in oklab, var(--tint) 14%, #0c1a10);
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 260ms cubic-bezier(0.2, 0.7, 0.2, 1),
			transform 420ms cubic-bezier(0.3, 1.4, 0.5, 1);
		white-space: nowrap;
	}
	.pill[data-on="true"] {
		opacity: 1;
		transform: translate(-50%, -50%) scale(1);
	}
	.check {
		width: 1.05em;
		height: 1.05em;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		outline: none;
		background: transparent;
		color: transparent;
		caret-color: transparent;
		font-size: 16px;
		opacity: 0;
		cursor: text;
	}
	.below {
		position: absolute;
		left: 0;
		right: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		text-align: center;
		padding: 0 16px;
	}
	.msg {
		margin: 0;
		font-size: 13px;
		color: #ef7a6d;
		opacity: 0;
		transform: translateY(-4px);
		transition:
			opacity 200ms ease-out,
			transform 320ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.msg[data-on="true"] {
		opacity: 1;
		transform: none;
	}
	.hint {
		margin: 0;
		font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
		font-size: 12px;
		letter-spacing: 0.04em;
		color: #6f6c65;
	}
	.again {
		margin-top: 4px;
		padding: 6px 14px;
		font: inherit;
		font-size: 12px;
		color: #cfc8b9;
		background: transparent;
		border: 1px solid rgb(239 230 210 / 0.16);
		border-radius: 99px;
		cursor: pointer;
	}
	.again:hover {
		border-color: rgb(239 230 210 / 0.32);
	}
	.again:focus-visible {
		outline: 2px solid var(--ivory);
		outline-offset: 2px;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
		margin: -1px;
	}

	/* Error: a brief red rim on the wells while the droplets hang. */
	[data-phase="error"] .well[data-filled="true"] {
		border-color: rgb(224 90 76 / 0.35);
	}

	/* ── Reduced motion: no filter, no springs. Same states as borders and fills. ── */
	[data-rm="true"] .well {
		transition:
			opacity 300ms ease-out,
			border-color 160ms ease-out,
			background-color 160ms ease-out;
	}
	[data-rm="true"] .well[data-filled="true"] {
		background: var(--ivory);
	}
	[data-rm="true"] .well[data-filled="true"] .dash {
		opacity: 0;
	}
	[data-rm="true"] .well[data-caret="true"] {
		border: 2px solid var(--ivory);
	}
	[data-rm="true"] .well[data-caret="true"][data-filled="true"] {
		border-color: color-mix(in oklab, var(--ivory) 50%, #000);
	}
	[data-rm="true"][data-phase="error"] .well {
		border: 2px solid var(--drop);
	}
	[data-rm="true"] .digit {
		transition: opacity 300ms ease-out;
	}
	[data-rm="true"][data-phase="success"] .well,
	[data-rm="true"][data-phase="success"] .digit {
		opacity: 0;
	}
	[data-rm="true"] .pill {
		width: min(100%, calc(var(--S) * 3.9));
		height: calc(var(--sh) * 0.72);
		border-radius: 999px;
		background: var(--tint);
		transform: translate(-50%, -50%);
		transition: opacity 300ms ease-out;
	}
	[data-rm="true"] .pill[data-on="true"] {
		transform: translate(-50%, -50%);
	}
	[data-rm="true"] .msg {
		transform: none;
	}
</style>
