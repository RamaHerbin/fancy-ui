<!--
	Peel-off sticker. A flat-fold model: the crease is the perpendicular
	bisector between the sticker's corner and the pointer. The glued face is
	clip-path'ed to one side of it; the lifted flap is a mirrored copy
	(matrix() reflection) clipped to the other side, with its own backing,
	crease highlight and drop-shadow. Past the lift-off share the flap sweeps
	to a full peel, then the loose sheet falls aside with gravity and springs.
-->
<script lang="ts">
	import type { ExperimentProps } from "../../types.js";
	import { frameLoop } from "../../loop.js";
	import { tick } from "svelte";
	import {
		fold,
		polygon,
		fullPeelOffset,
		poseFromFold,
		poseMatrix,
		gradientFrame,
		type Vec,
	} from "./geometry.js";
	import { PAPER_GRAIN } from "./grain.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	const uid = $props.id();

	const ink = $derived(String(controls.ink ?? "#e2461d"));
	const curl = $derived(Number(controls.curl ?? 0.27));
	const threshold = $derived(Number(controls.threshold ?? 0.5));
	const stiffness = $derived(Number(controls.spring ?? 260));
	const grain = $derived(Number(controls.grain ?? 0.6));
	const message = $derived(String(controls.message ?? "YOU PEEKED."));

	// ---- layout ---------------------------------------------------------
	let boxW = $state(0);
	let boxH = $state(0);
	const ASPECT = 2.4;
	const W = $derived(Math.max(1, Math.min(boxW * 0.84, boxH * 0.4 * ASPECT, 560)));
	const H = $derived(W / ASPECT);
	const frameLeft = $derived((boxW - W) / 2);
	const frameTop = $derived(boxH * 0.38 - H / 2);

	// ---- state ----------------------------------------------------------
	type Mode = "attached" | "loose" | "gone";
	type Intent = "rest" | "hold" | "full";
	let mode = $state<Mode>("attached");
	let o = $state<Vec>({ x: -18, y: -14 }); // corner offset P - C
	let dragging = $state(false);
	let hovering = $state(false);
	let running = $state(false);
	let pose = $state({ x: 0, y: 0, angle: 0, z: 0 });
	let live = $state("");

	let intent = $state<Intent>("rest");
	let hold: Vec = { x: 0, y: 0 };
	let vel: Vec = { x: 0, y: 0 };
	let peelDir: Vec = { x: -0.76, y: -0.65 };
	let looseGoal: "land" | "home" = "land";
	let goalAngle = 0;
	let landSign = 1;
	let landSignState = $state(1);
	let pv = { x: 0, y: 0, a: 0, z: 0 };
	let refocusCorner = false;

	let frameEl: HTMLDivElement | undefined = $state();
	let cornerEl: HTMLButtonElement | undefined = $state();
	let backEl: HTMLButtonElement | undefined = $state();

	const REST_DIR = { x: -0.78, y: -0.63 };
	const rest = $derived.by<Vec>(() => {
		const r = curl * H * (hovering && !dragging ? 1.55 : 1) + (hovering && !dragging ? 4 : 0);
		return { x: REST_DIR.x * r, y: REST_DIR.y * r };
	});

	// The hotspot stays put while the curl breathes on hover, so it never slides out from under the pointer.
	const anchored = $derived(intent === "rest");
	const hotspot = $derived.by<Vec>(() => {
		if (anchored && !dragging)
			return { x: W + REST_DIR.x * curl * H, y: H + REST_DIR.y * curl * H };
		return { x: W + o.x, y: H + o.y };
	});

	const f = $derived(fold(W, H, { x: W + o.x, y: H + o.y }));
	const lift = $derived(Math.min(1, f.depth / Math.max(1, H * 0.9)));

	// Landing spot below the strip, rotated, never overlapping it.
	const landing = $derived.by(() => {
		const tilt = landSignState * 0.13;
		const rotH = H * Math.cos(tilt) + W * Math.abs(Math.sin(tilt));
		const gap = Math.max(10, H * 0.12);
		let y = H + rotH / 2 + gap;
		const maxY = boxH - frameTop - rotH / 2 - Math.max(44, H * 0.3);
		if (maxY > H + (rotH / 2) * 0.6) y = Math.min(y, maxY);
		const rotW = W * Math.cos(tilt) + H * Math.abs(Math.sin(tilt));
		const room = Math.max(0, (boxW - rotW) / 2 - 10);
		return { x: W / 2 + landSignState * Math.min(W * 0.07, room), y, angle: tilt };
	});

	// ---- styles derived from the fold ------------------------------------
	const faceClip = $derived(mode === "attached" ? polygon(f.face) : "polygon(0 0, 0 0, 0 0)");
	const flapClip = $derived(mode === "attached" ? polygon(f.peeled) : "none");
	const flapTransform = $derived(
		mode === "attached"
			? f.matrix
			: poseMatrix(W, H, pose.x, pose.y, pose.angle, 1 + pose.z * 0.0016)
	);

	const flapBacking = $derived.by(() => {
		if (mode !== "attached") {
			return "linear-gradient(160deg, #fffdf6 0%, #f4eee1 55%, #e8dfcd 100%)";
		}
		const g = gradientFrame(W, H, f.n);
		const s0 = g.at(f.m);
		const s1 = g.at({ x: W, y: H });
		const mid = s0 + (s1 - s0) * 0.55;
		return `linear-gradient(${g.deg}deg, #ddd3c0 ${s0 - 1}px, #e6dccb ${s0}px, #fffdf6 ${s0 + 2 + 4 * lift}px, #f8f2e6 ${mid}px, #e3d9c6 ${s1}px)`;
	});

	const creaseShade = $derived.by(() => {
		if (mode !== "attached" || f.share <= 0) return "none";
		const back = { x: -f.n.x, y: -f.n.y };
		const g = gradientFrame(W, H, back);
		const s0 = g.at(f.m);
		const a = 0.1 + 0.2 * lift;
		return `linear-gradient(${g.deg}deg, rgba(74,46,22,0) ${s0 - 1}px, rgba(74,46,22,${a.toFixed(3)}) ${s0}px, rgba(74,46,22,${(a * 0.35).toFixed(3)}) ${s0 + 5 + 14 * lift}px, rgba(74,46,22,0) ${s0 + 24 + 70 * lift}px)`;
	});

	const flapShadow = $derived.by(() => {
		if (mode === "attached") {
			const dx = 1 + 5 * lift;
			const dy = 2 + 9 * lift;
			const blur = 2 + 9 * lift;
			return `drop-shadow(0 0.5px 0.6px rgba(60,38,18,0.35)) drop-shadow(${dx}px ${dy}px ${blur}px rgba(70,44,20,${(0.18 + 0.12 * lift).toFixed(3)}))`;
		}
		const z = pose.z;
		return `drop-shadow(0 0.5px 0.6px rgba(60,38,18,${(0.32 - Math.min(z, 80) * 0.003).toFixed(3)})) drop-shadow(${(2 + z * 0.3).toFixed(1)}px ${(3 + z * 0.45).toFixed(1)}px ${(3 + z * 0.4).toFixed(1)}px rgba(70,44,20,${(0.22 - Math.min(z, 80) * 0.0012).toFixed(3)}))`;
	});

	const sharePct = $derived(mode === "attached" ? Math.round(f.share * 100) : 100);

	// ---- physics ----------------------------------------------------------
	const wrapPi = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

	function attachedTarget(): Vec {
		if (intent === "rest") return rest;
		if (intent === "hold") return hold;
		return fullPeelOffset(W, H, peelDir);
	}

	function detachFromFold() {
		const cur = fold(W, H, { x: W + o.x, y: H + o.y });
		const p = poseFromFold(W, H, cur);
		pose = { x: p.x, y: p.y, angle: p.angle, z: 0 };
		pv = { x: vel.x * 0.15, y: vel.y * 0.15, a: 0, z: 420 };
		landSign = -landSign;
		landSignState = landSign;
		goalAngle = p.angle + wrapPi(landSign * 0.13 - p.angle);
		looseGoal = "land";
		mode = "loose";
		live = `Sticker peeled off. Underneath it says: ${message}`;
		if (document.activeElement === cornerEl) void tick().then(() => backEl?.focus());
	}

	function step(_t: number, dtMs: number) {
		const dt = dtMs / 1000;
		if (dt <= 0) return;
		const n = Math.max(1, Math.ceil(dt * 240));
		const h = dt / n;

		if (mode === "attached") {
			if (dragging) {
				running = false;
				return;
			}
			const t = attachedTarget();
			const full = intent === "full";
			const k = full ? stiffness * 1.4 : stiffness;
			const c = 2 * (full ? 0.9 : 0.62) * Math.sqrt(k);
			let { x, y } = o;
			for (let i = 0; i < n; i++) {
				vel.x += (-k * (x - t.x) - c * vel.x) * h;
				vel.y += (-k * (y - t.y) - c * vel.y) * h;
				x += vel.x * h;
				y += vel.y * h;
			}
			o = { x, y };
			if (full && fold(W, H, { x: W + x, y: H + y }).share >= 0.999) {
				detachFromFold();
				return;
			}
			if (Math.hypot(x - t.x, y - t.y) < 0.25 && Math.hypot(vel.x, vel.y) < 4) {
				o = { x: t.x, y: t.y };
				vel = { x: 0, y: 0 };
				running = false;
			}
			return;
		}

		if (mode === "loose") {
			const home = looseGoal === "home";
			let goal: { x: number; y: number };
			if (home) {
				const off = fullPeelOffset(W, H, peelDir);
				const p = poseFromFold(W, H, fold(W, H, { x: W + off.x, y: H + off.y }));
				goal = { x: p.x, y: p.y };
			} else {
				goal = landing;
			}
			const k = home ? 150 : 95;
			const c = 2 * 0.78 * Math.sqrt(k);
			const ka = home ? 130 : 70;
			const ca = 2 * 0.72 * Math.sqrt(ka);
			let { x, y, angle, z } = pose;
			for (let i = 0; i < n; i++) {
				pv.x += (-k * (x - goal.x) - c * pv.x) * h;
				pv.y += (-k * (y - goal.y) - c * pv.y) * h;
				pv.a += (-ka * (angle - goalAngle) - ca * pv.a) * h;
				pv.z -= 2600 * h;
				x += pv.x * h;
				y += pv.y * h;
				angle += pv.a * h;
				z += pv.z * h;
				if (z <= 0) {
					z = 0;
					pv.z = pv.z < -90 ? -pv.z * 0.26 : 0;
				}
			}
			pose = { x, y, angle, z };
			const settled =
				Math.hypot(x - goal.x, y - goal.y) < 0.4 &&
				Math.abs(angle - goalAngle) < 0.002 &&
				z === 0 &&
				pv.z === 0 &&
				Math.hypot(pv.x, pv.y) < 3 &&
				Math.abs(pv.a) < 0.02;
			if (settled) {
				if (home) {
					o = fullPeelOffset(W, H, peelDir);
					vel = { x: 0, y: 0 };
					intent = "rest";
					mode = "attached";
					live = "Sticker smoothed back down.";
					if (refocusCorner) void tick().then(() => cornerEl?.focus());
					refocusCorner = false;
				} else {
					pose = { x: goal.x, y: goal.y, angle: goalAngle, z: 0 };
					running = false;
				}
			}
			return;
		}
		running = false;
	}

	$effect(() => {
		if (!active || !running) return;
		return frameLoop(step);
	});

	// Follow control / size / hover changes at rest.
	$effect(() => {
		void rest;
		void landing;
		if (dragging) return;
		if (reducedMotion) {
			if (mode === "attached" && intent === "rest") o = { ...rest };
			if (mode === "loose") {
				pose = { x: landing.x, y: landing.y, angle: goalAngle, z: 0 };
			}
			return;
		}
		running = true;
	});

	// ---- actions ----------------------------------------------------------
	function peelOff(dir?: Vec) {
		if (mode !== "attached") return;
		const len = Math.hypot(o.x, o.y);
		const d = dir ?? (len > 2 ? { x: o.x / len, y: o.y / len } : REST_DIR);
		// Peeling outward (away from the sheet) makes no sense: fall back to the diagonal.
		peelDir = d.x > 0.2 || d.y > 0.2 ? REST_DIR : d;
		if (reducedMotion) {
			mode = "gone";
			live = `Sticker removed. Underneath it says: ${message}`;
			if (document.activeElement === cornerEl) void tick().then(() => backEl?.focus());
			return;
		}
		intent = "full";
		running = true;
	}

	function stickBack() {
		if (mode === "attached") return;
		const hadFocus = document.activeElement === backEl;
		if (reducedMotion || mode === "gone") {
			mode = "attached";
			intent = "rest";
			o = { ...rest };
			vel = { x: 0, y: 0 };
			live = "Sticker smoothed back down.";
			running = !reducedMotion;
		} else {
			looseGoal = "home";
			const off = fullPeelOffset(W, H, peelDir);
			const p = poseFromFold(W, H, fold(W, H, { x: W + off.x, y: H + off.y }));
			goalAngle = pose.angle + wrapPi(p.angle - pose.angle);
			pv.z = 360;
			running = true;
		}
		if (mode === "attached") {
			if (hadFocus) void tick().then(() => cornerEl?.focus());
		} else refocusCorner = hadFocus;
	}

	// ---- pointer ----------------------------------------------------------
	let grab: Vec = { x: 0, y: 0 };
	let lastMove = { x: 0, y: 0, t: 0 };
	let fling: Vec = { x: 0, y: 0 };

	function local(e: PointerEvent): Vec {
		const r = frameEl!.getBoundingClientRect();
		return { x: e.clientX - r.left, y: e.clientY - r.top };
	}

	function onDown(e: PointerEvent) {
		if (mode !== "attached" || !frameEl) return;
		e.preventDefault();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		const p = local(e);
		grab = { x: W + o.x - p.x, y: H + o.y - p.y };
		lastMove = { x: p.x, y: p.y, t: performance.now() };
		fling = { x: 0, y: 0 };
		vel = { x: 0, y: 0 };
		dragging = true;
		running = false;
	}

	function onMove(e: PointerEvent) {
		if (!dragging) return;
		const p = local(e);
		const now = performance.now();
		const dt = Math.max(1, now - lastMove.t) / 1000;
		fling = {
			x: fling.x * 0.6 + ((p.x - lastMove.x) / dt) * 0.4,
			y: fling.y * 0.6 + ((p.y - lastMove.y) / dt) * 0.4,
		};
		lastMove = { x: p.x, y: p.y, t: now };
		o = { x: p.x + grab.x - W, y: p.y + grab.y - H };
	}

	function onUp(e: PointerEvent) {
		if (!dragging) return;
		dragging = false;
		const el = e.currentTarget as HTMLElement;
		if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
		const clamp = (v: number) => Math.max(-2500, Math.min(2500, v));
		vel = { x: clamp(fling.x), y: clamp(fling.y) };
		if (f.share >= threshold) {
			peelOff();
			return;
		}
		intent = "rest";
		if (reducedMotion) {
			o = { ...rest };
			vel = { x: 0, y: 0 };
		} else running = true;
	}

	function onKey(e: KeyboardEvent) {
		if (mode !== "attached") return;
		const s = Math.max(14, H * 0.3);
		const dirs: Record<string, Vec> = {
			ArrowLeft: { x: -1, y: -0.8 },
			ArrowUp: { x: -0.8, y: -1 },
			ArrowRight: { x: 1, y: 0.8 },
			ArrowDown: { x: 0.8, y: 1 },
		};
		const d = dirs[e.key];
		if (d) {
			e.preventDefault();
			e.stopPropagation();
			const base = intent === "hold" ? hold : o;
			const next = { x: Math.min(0, base.x + d.x * s), y: Math.min(0, base.y + d.y * s) };
			const nf = fold(W, H, { x: W + next.x, y: H + next.y });
			if (nf.share >= 0.97) return;
			hold = next;
			intent = "hold";
			live = `Peeled ${Math.round(nf.share * 100)} percent.`;
			if (reducedMotion) o = { ...next };
			else running = true;
			return;
		}
		if (e.key === "Enter" || e.key === " ") {
			e.preventDefault();
			e.stopPropagation();
			peelOff(intent === "hold" && Math.hypot(hold.x, hold.y) > 2 ? undefined : REST_DIR);
			return;
		}
		if (e.key === "Escape") {
			intent = "rest";
			if (reducedMotion) o = { ...rest };
			else running = true;
		}
	}

	const msgSize = $derived(message.length > 12 ? 74 : 96);
</script>

<div
	class="lab-peel-off-sticker"
	bind:clientWidth={boxW}
	bind:clientHeight={boxH}
	style:--ink={ink}
	style:--grain={grain}
	style:--grain-img={PAPER_GRAIN}
	data-rm={reducedMotion}
>
	<div class="desk-grain" aria-hidden="true"></div>

	<div
		class="frame"
		bind:this={frameEl}
		style:left="{frameLeft}px"
		style:top="{frameTop}px"
		style:width="{W}px"
		style:height="{H}px"
		style:--r="{(H * 0.075).toFixed(2)}px"
	>
		<!-- the strip hidden under the sticker -->
		<div class="strip" aria-hidden="true">
			<svg viewBox="0 0 960 400" preserveAspectRatio="xMidYMid slice">
				<defs>
					<radialGradient id="{uid}-glow" cx="0.5" cy="0.5" r="0.5">
						<stop offset="0" stop-color="#8c8c8c" />
						<stop offset="0.5" stop-color="#3a3a3a" />
						<stop offset="1" stop-color="#000" />
					</radialGradient>
					<linearGradient id="{uid}-band" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0" stop-color="#000" />
						<stop offset="0.5" stop-color="#2c2c2c" />
						<stop offset="1" stop-color="#000" />
					</linearGradient>
					<filter
						id="{uid}-dither"
						x="0"
						y="0"
						width="1"
						height="1"
						color-interpolation-filters="sRGB"
					>
						<feTurbulence
							type="fractalNoise"
							baseFrequency="1.7"
							numOctaves="1"
							seed="11"
							result="noise"
						/>
						<feColorMatrix in="SourceGraphic" type="luminanceToAlpha" result="lum" />
						<feComposite
							in="lum"
							in2="noise"
							operator="arithmetic"
							k1="0"
							k2="1"
							k3="2.2"
							k4="-1.08"
							result="sum"
						/>
						<feComponentTransfer in="sum" result="bits">
							<feFuncA type="discrete" tableValues="0 1" />
						</feComponentTransfer>
						<feFlood flood-color="#efe4cf" />
						<feComposite in2="bits" operator="in" />
					</filter>
				</defs>
				<rect width="960" height="400" fill="#121110" />
				<g filter="url(#{uid}-dither)">
					<rect width="960" height="400" fill="#000" />
					<rect y="120" width="960" height="160" fill="url(#{uid}-band)" />
					<ellipse cx="480" cy="200" rx="380" ry="190" fill="url(#{uid}-glow)" />
					{#each [0, 1, 2, 3, 4, 5, 6, 7] as i (i)}
						<rect x={40 + i * 112} y="30" width="2" height="340" fill="#5a5a5a" />
					{/each}
					<text
						x="480"
						y="200"
						text-anchor="middle"
						dominant-baseline="central"
						font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
						font-weight="700"
						font-size={msgSize}
						letter-spacing="6"
						fill="#dcdcdc"
						stroke="#000"
						stroke-width="10"
						paint-order="stroke">{message}</text
					>
					<text
						x="916"
						y="362"
						text-anchor="end"
						font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
						font-size="30"
						letter-spacing="4"
						fill="#c8c8c8">UNDERSIDE · 0417-B</text
					>
					<text
						x="44"
						y="62"
						font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
						font-size="30"
						letter-spacing="4"
						fill="#b0b0b0">KEEP FLAT ▲</text
					>
				</g>
			</svg>
		</div>

		<!-- glued face -->
		<div class="face-wrap" class:gone={mode === "gone"}>
			<div class="sheet face" style:clip-path={faceClip}>
				{@render print()}
				<div class="shade" style:background={creaseShade}></div>
				<div class="grain"></div>
			</div>
		</div>

		<!-- lifted flap: mirrored copy of the sheet, back side up -->
		<div class="flap-wrap" class:gone={mode === "gone"} style:filter={flapShadow}>
			<div
				class="sheet flap"
				style:clip-path={flapClip}
				style:transform={flapTransform}
				style:background={flapBacking}
			>
				<div class="ghost">{@render print()}</div>
				<div class="grain"></div>
			</div>
		</div>

		{#if mode === "attached"}
			<button
				bind:this={cornerEl}
				type="button"
				class="corner"
				class:dragging
				style:left="{hotspot.x}px"
				style:top="{hotspot.y}px"
				aria-label="Sticker corner. Drag, or use arrow keys to peel; Enter peels it off."
				onpointerdown={onDown}
				onpointermove={onMove}
				onpointerup={onUp}
				onpointercancel={onUp}
				onpointerenter={() => (hovering = true)}
				onpointerleave={() => (hovering = false)}
				onkeydown={onKey}
				onblur={() => {
					if (intent === "hold" && !dragging) {
						intent = "rest";
						if (reducedMotion) o = { ...rest };
						else running = true;
					}
				}}
			></button>
		{/if}
	</div>

	<div class="caption" aria-hidden="true">
		<span>{mode === "attached" ? "drag the corner" : "peeled"}</span>
		<span class="pct">{String(sharePct).padStart(3, "0")}%</span>
	</div>

	{#if mode !== "attached"}
		<button bind:this={backEl} type="button" class="stick-back" onclick={stickBack}>
			Stick back
		</button>
	{/if}

	<p class="sr" aria-live="polite">{live}</p>
</div>

{#snippet print()}
	<div class="print">
		<div class="rule"></div>
		<div class="title"><span>DO NOT</span><span>REMOVE</span></div>
		<div class="side">
			<span class="serial">Nº 0417-B</span>
			<span class="bars"></span>
			<span class="small">SEALED 12·26</span>
			<span class="small">HANDLE FLAT</span>
		</div>
		<div class="dot"></div>
	</div>
{/snippet}

<style>
	.lab-peel-off-sticker {
		--ink: #e2461d;
		--grain: 0.6;
		--grain-img: none;
		--desk: #ece3d1;
		--paper: #fbf6eb;
		--label: #8b7c63;
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: radial-gradient(120% 90% at 50% 38%, #f3ecdd 0%, var(--desk) 55%, #ddd2bc 100%);
		color: var(--label);
		user-select: none;
		-webkit-user-select: none;
	}
	.desk-grain,
	.grain {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background-image: var(--grain-img);
		background-size: 180px 180px;
		mix-blend-mode: multiply;
		opacity: calc(var(--grain) * 0.9);
	}
	.desk-grain {
		opacity: calc(var(--grain) * 0.7);
	}
	.frame {
		--r: 12px;
		position: absolute;
	}
	.strip {
		position: absolute;
		inset: 1px;
		border-radius: var(--r);
		overflow: hidden;
		background: #121110;
		box-shadow:
			inset 0 1px 3px rgba(0, 0, 0, 0.7),
			0 0 0 0.5px rgba(40, 28, 14, 0.4);
		border: 0 solid transparent;
	}
	.strip svg {
		display: block;
		width: 100%;
		height: 100%;
	}
	.face-wrap,
	.flap-wrap {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.face-wrap {
		filter: drop-shadow(0 0.6px 0.5px rgba(70, 46, 20, 0.32))
			drop-shadow(0 2px 5px rgba(70, 46, 20, 0.1));
	}
	.gone {
		opacity: 0;
		transition: opacity 320ms ease-out;
	}
	.sheet {
		position: absolute;
		inset: 0;
		border-radius: var(--r);
		overflow: hidden;
		container-type: size;
		border: 0 solid transparent;
	}
	.face {
		background: var(--paper);
	}
	.flap {
		transform-origin: 0 0;
	}
	.shade {
		position: absolute;
		inset: 0;
	}
	.ghost {
		position: absolute;
		inset: 0;
		opacity: 0.075;
		filter: blur(0.4px);
	}
	.print {
		position: absolute;
		inset: 0;
		color: var(--ink);
	}
	.rule {
		position: absolute;
		inset: 5.5cqh;
		border: max(1px, 1.1cqh) solid var(--ink);
		border-radius: 3.6cqh;
	}
	.title {
		position: absolute;
		left: 11cqh;
		top: 50%;
		transform: translateY(-50%);
		display: flex;
		flex-direction: column;
		font-family: "Helvetica Neue", "Arial Narrow", Arial, system-ui, sans-serif;
		font-weight: 900;
		font-stretch: condensed;
		font-size: 27cqh;
		line-height: 0.84;
		letter-spacing: -0.035em;
		mix-blend-mode: multiply;
	}
	.side {
		position: absolute;
		right: 12cqh;
		top: 50%;
		transform: translateY(-50%);
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 2.6cqh;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: clamp(7px, 6cqh, 14px);
		letter-spacing: 0.12em;
		mix-blend-mode: multiply;
	}
	.serial {
		font-weight: 700;
		font-size: clamp(8px, 8.5cqh, 19px);
		letter-spacing: 0.06em;
	}
	.bars {
		display: block;
		width: 30cqh;
		height: 9cqh;
		background: repeating-linear-gradient(
			90deg,
			var(--ink) 0 1.5px,
			transparent 1.5px 3px,
			var(--ink) 3px 3.8px,
			transparent 3.8px 6.5px,
			var(--ink) 6.5px 9px,
			transparent 9px 10.5px
		);
	}
	.small {
		opacity: 0.85;
	}
	.dot {
		position: absolute;
		right: 12cqh;
		top: 12cqh;
		width: 4.5cqh;
		height: 4.5cqh;
		border-radius: 50%;
		background: var(--ink);
	}
	.corner {
		position: absolute;
		width: 56px;
		height: 56px;
		margin: -28px 0 0 -28px;
		padding: 0;
		border: 0 solid transparent;
		border-radius: 50%;
		background: transparent;
		cursor: grab;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
	}
	.corner.dragging {
		cursor: grabbing;
	}
	.corner:focus-visible {
		outline: 2px dashed var(--ink);
		outline-offset: -10px;
	}
	.caption {
		position: absolute;
		left: 0;
		right: 0;
		bottom: max(14px, 4cqh);
		display: flex;
		justify-content: center;
		gap: 1.2em;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: clamp(10px, 1.6cqmin, 12px);
		letter-spacing: 0.18em;
		text-transform: uppercase;
		pointer-events: none;
	}
	.pct {
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	.stick-back {
		position: absolute;
		left: 50%;
		bottom: calc(max(14px, 4cqh) + 2.4em);
		transform: translateX(-50%);
		padding: 0.7em 1.3em;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: clamp(11px, 1.8cqmin, 13px);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--paper);
		background: var(--ink);
		border: 0 solid transparent;
		border-radius: 999px;
		box-shadow:
			0 1px 0 rgba(255, 255, 255, 0.35) inset,
			0 2px 0 rgba(90, 30, 10, 0.35),
			0 6px 14px rgba(90, 40, 10, 0.18);
		cursor: pointer;
		animation: rise 420ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}
	.stick-back:active {
		transform: translateX(-50%) translateY(1px);
	}
	.stick-back:focus-visible {
		outline: 2px solid #2a2118;
		outline-offset: 3px;
	}
	[data-rm="true"] .stick-back {
		animation: none;
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(8px);
		}
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: -1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
