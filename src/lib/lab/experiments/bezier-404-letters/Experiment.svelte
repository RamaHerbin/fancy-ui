<!--
	Bezier 404 Letters: a not-found page whose "404" is live vector outlines.
	Every glyph is cubic segments over an anchor/handle array; dragging writes
	displacements, the `d` strings are rebuilt from them, and released points
	spring back toward rest (or a plastic fraction of where they were left).
	The rAF loop only runs while something is moving and stops when inactive.
-->
<script lang="ts">
	import type { ExperimentProps } from "../../types.js";
	import {
		BASELINE,
		CAP,
		GLYPHS,
		VIEW_TIGHT,
		VIEW_WIDE,
		XHEIGHT,
		buildModel,
		glyphD,
		segmentD,
	} from "./glyphs.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	const uid = $props.id();

	const accent = $derived(String(controls.accent ?? "#ff4d1a"));
	const stiffness = $derived(Number(controls.stiffness ?? 220));
	const bounce = $derived(Number(controls.bounce ?? 0.35));
	const memory = $derived(Number(controls.memory ?? 0));
	const guides = $derived(controls.guides !== false);

	let filled = $state(false);
	$effect(() => {
		filled = controls.fill === true;
	});

	// ---- model + simulation state (plain typed arrays; `ver` drives renders)
	const model = buildModel();
	const N = model.count;
	const { rx, ry, parent } = model;
	const dx = new Float64Array(N);
	const dy = new Float64Array(N);
	const vx = new Float64Array(N);
	const vy = new Float64Array(N);
	const tx = new Float64Array(N);
	const ty = new Float64Array(N);
	const fx = new Float64Array(N);
	const fy = new Float64Array(N);
	const t0 = new Float64Array(N).fill(-1);
	const held = new Uint8Array(N);

	let ver = $state(0);
	let displaced = $state(false);

	function positions() {
		const X = new Float64Array(N);
		const Y = new Float64Array(N);
		for (let i = 0; i < N; i++) {
			const p = parent[i]!;
			X[i] = rx[i]! + dx[i]! + (p >= 0 ? dx[p]! : 0);
			Y[i] = ry[i]! + dy[i]! + (p >= 0 ? dy[p]! : 0);
		}
		return { X, Y };
	}

	const rest = (() => {
		const X = Float64Array.from(rx);
		const Y = Float64Array.from(ry);
		return GLYPHS.map((_, g) => glyphD(model, g, X, Y)).join("");
	})();

	const view = $derived.by(() => {
		void ver;
		const { X, Y } = positions();
		return {
			X,
			Y,
			glyphs: GLYPHS.map((_, g) => glyphD(model, g, X, Y)),
			segs: model.segments.map((s) => segmentD(model, s, X, Y)),
		};
	});

	// ---- sizing: keep anchors and labels a constant screen size
	let boxW = $state(0);
	let boxH = $state(0);
	const tight = $derived(boxW > 0 && boxW < boxH * 1.25);
	const VIEW = $derived(tight ? VIEW_TIGHT : VIEW_WIDE);
	const upp = $derived(boxW > 0 && boxH > 0 ? Math.max(VIEW[2] / boxW, VIEW[3] / boxH) : 2);
	/** screen px for points: a little smaller on narrow boxes so they don't crowd */
	const pointPx = $derived(boxW > 0 && boxW < 560 ? 0.78 : 1);

	// ---- physics
	const TWEEN_MS = 150;
	const EPS_D = 0.05;
	const EPS_V = 0.5;

	function integrate(now: number, dtMs: number): boolean {
		let moving = false;
		let any = false;
		if (reducedMotion) {
			for (let i = 0; i < N; i++) {
				vx[i] = 0;
				vy[i] = 0;
				if (held[i]) {
					any ||= dx[i] !== 0 || dy[i] !== 0;
					continue;
				}
				if (t0[i]! < 0 && (dx[i] !== tx[i] || dy[i] !== ty[i])) {
					fx[i] = dx[i]!;
					fy[i] = dy[i]!;
					t0[i] = now;
				}
				if (t0[i]! >= 0) {
					const p = Math.min(1, Math.max(0, (now - t0[i]!) / TWEEN_MS));
					const e = 1 - (1 - p) ** 3;
					dx[i] = fx[i]! + (tx[i]! - fx[i]!) * e;
					dy[i] = fy[i]! + (ty[i]! - fy[i]!) * e;
					if (p >= 1) t0[i] = -1;
					else moving = true;
				}
				any ||= dx[i] !== 0 || dy[i] !== 0;
			}
			displaced = any;
			return moving;
		}
		const k = stiffness;
		const c = 2 * (1 - bounce) * Math.sqrt(k);
		const h = 1 / 240;
		const steps = Math.min(16, Math.max(1, Math.ceil(dtMs / 1000 / h)));
		for (let i = 0; i < N; i++) {
			t0[i] = -1;
			if (held[i]) {
				any ||= dx[i] !== 0 || dy[i] !== 0;
				continue;
			}
			let x = dx[i]!;
			let y = dy[i]!;
			let u = vx[i]!;
			let w = vy[i]!;
			const gx = tx[i]!;
			const gy = ty[i]!;
			for (let s = 0; s < steps; s++) {
				u += (-k * (x - gx) - c * u) * h;
				w += (-k * (y - gy) - c * w) * h;
				x += u * h;
				y += w * h;
			}
			if (
				Math.abs(x - gx) < EPS_D &&
				Math.abs(y - gy) < EPS_D &&
				Math.abs(u) < EPS_V &&
				Math.abs(w) < EPS_V
			) {
				x = gx;
				y = gy;
				u = 0;
				w = 0;
			} else moving = true;
			dx[i] = x;
			dy[i] = y;
			vx[i] = u;
			vy[i] = w;
			any ||= x !== 0 || y !== 0;
		}
		displaced = any;
		return moving;
	}

	let raf = 0;
	let last = -1;
	let running = false;

	function frame(now: number) {
		raf = 0;
		const dt = last < 0 ? 16 : Math.min(now - last, 50);
		last = now;
		const moving = integrate(now, dt);
		ver++;
		if (moving && running) raf = requestAnimationFrame(frame);
		else last = -1;
	}

	function wake() {
		if (!raf && running) raf = requestAnimationFrame(frame);
	}

	$effect(() => {
		if (!active) return;
		running = true;
		wake();
		return () => {
			running = false;
			cancelAnimationFrame(raf);
			raf = 0;
			last = -1;
		};
	});

	const MAX_FLING = 4000;
	const clampV = (v: number) => Math.max(-MAX_FLING, Math.min(MAX_FLING, v));

	function release(i: number, flingX = 0, flingY = 0) {
		held[i] = 0;
		tx[i] = dx[i]! * memory;
		ty[i] = dy[i]! * memory;
		vx[i] = reducedMotion ? 0 : clampV(flingX);
		vy[i] = reducedMotion ? 0 : clampV(flingY);
		t0[i] = -1;
	}

	function reset() {
		for (let i = 0; i < N; i++) {
			held[i] = 0;
			tx[i] = 0;
			ty[i] = 0;
			t0[i] = -1;
		}
		kbHeld = -1;
		wake();
	}

	// ---- pointer interaction
	let svg: SVGSVGElement | undefined = $state();
	let hoverPt = $state(-1);
	let hoverSeg = $state(-1);
	let dragPt = $state(-1);
	let dragSeg = $state(-1);
	let focusPt = $state(-1);
	let kbHeld = $state(-1);

	type Drag =
		| {
				id: number;
				kind: "pt";
				i: number;
				ox: number;
				oy: number;
				mirror: number;
				mirrorLen: number;
		  }
		| {
				id: number;
				kind: "seg";
				px: number;
				py: number;
				pts: number[];
				sx: number[];
				sy: number[];
				scale: number;
		  };
	let drag: Drag | null = null;
	let lastX = 0;
	let lastY = 0;
	let lastT = 0;
	let velX = 0;
	let velY = 0;

	function toUnits(e: PointerEvent): [number, number] {
		const m = svg?.getScreenCTM();
		if (!m) return [0, 0];
		const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
		return [p.x, p.y];
	}

	function pos(i: number): [number, number] {
		const p = parent[i]!;
		return [rx[i]! + dx[i]! + (p >= 0 ? dx[p]! : 0), ry[i]! + dy[i]! + (p >= 0 ? dy[p]! : 0)];
	}

	function oppositeHandle(i: number): number {
		const node = model.nodes[model.nodeOf[i]!]!;
		if (!node.smooth || node.hi < 0 || node.ho < 0) return -1;
		return node.hi === i ? node.ho : node.hi;
	}

	function onDown(e: PointerEvent) {
		if (e.pointerType === "mouse" && e.button !== 0) return;
		const target = (e.target as Element).closest("[data-pt],[data-seg]");
		if (!target || !svg) return;
		e.preventDefault();
		const [ux, uy] = toUnits(e);
		svg.setPointerCapture(e.pointerId);
		lastX = ux;
		lastY = uy;
		lastT = e.timeStamp;
		velX = 0;
		velY = 0;
		const pt = target.getAttribute("data-pt");
		if (pt !== null) {
			const i = Number(pt);
			const [px, py] = pos(i);
			let mirror = -1;
			let mirrorLen = 0;
			if (parent[i]! >= 0) {
				mirror = oppositeHandle(i);
				if (mirror >= 0) {
					const [ax, ay] = pos(parent[i]!);
					const [mx, my] = pos(mirror);
					mirrorLen = Math.hypot(mx - ax, my - ay);
					held[mirror] = 1;
				}
			}
			held[i] = 1;
			drag = { id: e.pointerId, kind: "pt", i, ox: ux - px, oy: uy - py, mirror, mirrorLen };
			dragPt = i;
			if (parent[i]! < 0) (target as SVGElement).focus({ preventScroll: true });
		} else {
			const s = Number(target.getAttribute("data-seg"));
			const seg = model.segments[s]!;
			const a = model.nodes[seg.from]!;
			const b = model.nodes[seg.to]!;
			const bend = a.ho >= 0 && b.hi >= 0;
			const pts = bend ? [a.ho, b.hi] : [a.a, b.a];
			for (const p of pts) held[p] = 1;
			drag = {
				id: e.pointerId,
				kind: "seg",
				px: ux,
				py: uy,
				pts,
				sx: pts.map((p) => dx[p]!),
				sy: pts.map((p) => dy[p]!),
				// moving both controls by D moves the curve midpoint by 0.75 D
				scale: bend ? 4 / 3 : 1,
			};
			dragSeg = s;
		}
		ver++;
	}

	function onMove(e: PointerEvent) {
		if (!drag) {
			const t = (e.target as Element).closest?.("[data-pt],[data-seg]");
			const pt = t?.getAttribute("data-pt");
			const sg = t?.getAttribute("data-seg");
			hoverPt = pt != null ? Number(pt) : -1;
			hoverSeg = sg != null ? Number(sg) : -1;
			return;
		}
		if (e.pointerId !== drag.id) return;
		const [ux, uy] = toUnits(e);
		const dt = Math.max(1, e.timeStamp - lastT);
		velX = velX * 0.55 + ((ux - lastX) / dt) * 1000 * 0.45;
		velY = velY * 0.55 + ((uy - lastY) / dt) * 1000 * 0.45;
		lastX = ux;
		lastY = uy;
		lastT = e.timeStamp;
		if (drag.kind === "pt") {
			const { i, ox, oy, mirror, mirrorLen } = drag;
			const gx = ux - ox;
			const gy = uy - oy;
			const p = parent[i]!;
			if (p < 0) {
				dx[i] = gx - rx[i]!;
				dy[i] = gy - ry[i]!;
			} else {
				dx[i] = gx - rx[i]! - dx[p]!;
				dy[i] = gy - ry[i]! - dy[p]!;
				if (mirror >= 0 && !e.altKey) {
					const [ax, ay] = pos(p);
					const len = Math.hypot(gx - ax, gy - ay);
					if (len > 0.5) {
						const mx = ax - ((gx - ax) / len) * mirrorLen;
						const my = ay - ((gy - ay) / len) * mirrorLen;
						dx[mirror] = mx - rx[mirror]! - dx[p]!;
						dy[mirror] = my - ry[mirror]! - dy[p]!;
					}
				}
			}
		} else {
			const { pts, sx, sy, scale } = drag;
			const ddx = (ux - drag.px) * scale;
			const ddy = (uy - drag.py) * scale;
			pts.forEach((p, k) => {
				dx[p] = sx[k]! + ddx;
				dy[p] = sy[k]! + ddy;
			});
		}
		displaced = true;
		ver++;
	}

	function onUp(e: PointerEvent) {
		if (!drag || e.pointerId !== drag.id) return;
		// a stale velocity (pointer resting before release) should not fling
		const stale = e.timeStamp - lastT > 80;
		const fx0 = stale ? 0 : velX;
		const fy0 = stale ? 0 : velY;
		if (drag.kind === "pt") {
			release(drag.i, fx0, fy0);
			if (drag.mirror >= 0) release(drag.mirror, -fx0, -fy0);
		} else {
			for (const p of drag.pts) release(p, fx0 * drag.scale, fy0 * drag.scale);
		}
		if (svg?.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId);
		if (drag.kind === "pt" && drag.i === kbHeld) kbHeld = -1;
		drag = null;
		dragPt = -1;
		dragSeg = -1;
		wake();
	}

	function onLeave() {
		if (drag) return;
		hoverPt = -1;
		hoverSeg = -1;
	}

	// ---- keyboard: Tab through anchors, arrows nudge, Escape lets go
	function onKey(e: KeyboardEvent, i: number) {
		const step = e.shiftKey ? 40 : 10;
		let mx = 0;
		let my = 0;
		if (e.key === "ArrowLeft") mx = -step;
		else if (e.key === "ArrowRight") mx = step;
		else if (e.key === "ArrowUp") my = -step;
		else if (e.key === "ArrowDown") my = step;
		else if (e.key === "Escape") {
			if (held[i]) {
				e.preventDefault();
				e.stopPropagation();
				release(i);
				kbHeld = -1;
				wake();
			}
			return;
		} else return;
		e.preventDefault();
		e.stopPropagation();
		held[i] = 1;
		vx[i] = 0;
		vy[i] = 0;
		t0[i] = -1;
		dx[i] = dx[i]! + mx;
		dy[i] = dy[i]! + my;
		kbHeld = i;
		displaced = true;
		ver++;
	}

	function onBlur(i: number) {
		focusPt = -1;
		if (kbHeld === i && dragPt !== i) {
			release(i);
			kbHeld = -1;
			wake();
		}
	}

	// ---- derived decoration
	const segsOfPoint = (i: number): number[] => {
		const node = model.nodes[model.nodeOf[i]!]!;
		if (parent[i]! < 0) return [node.segIn, node.segOut];
		return [node.hi === i ? node.segIn : node.segOut];
	};

	const lit = $derived.by(() => {
		const out = new Set<number>();
		if (dragSeg >= 0) out.add(dragSeg);
		else if (dragPt >= 0) segsOfPoint(dragPt).forEach((s) => out.add(s));
		else if (hoverSeg >= 0) out.add(hoverSeg);
		else if (hoverPt >= 0) segsOfPoint(hoverPt).forEach((s) => out.add(s));
		else if (focusPt >= 0) segsOfPoint(focusPt).forEach((s) => out.add(s));
		return [...out];
	});
	const litD = $derived(lit.map((s) => view.segs[s]).join(""));

	const readoutPt = $derived(dragPt >= 0 ? dragPt : kbHeld);
	const readout = $derived.by(() => {
		if (readoutPt < 0) return null;
		void ver;
		const [x, y] = pos(readoutPt);
		const g = GLYPHS[model.glyphOf[readoutPt]!]!;
		return {
			x,
			y,
			text: `x ${Math.round(x - g.x)}  y ${Math.round(BASELINE - y)}`,
		};
	});

	const guideLines = [
		{ y: CAP, label: "cap 600" },
		{ y: XHEIGHT, label: "x-height 360" },
		{ y: BASELINE, label: "baseline 0" },
	];
	const anchorCount = model.anchors.length;
	const sizeAnchor = $derived(8 * pointPx * upp);
	const sizeHandle = $derived(3.6 * pointPx * upp);
	const hitR = $derived(13 * upp);
</script>

<div
	class="root"
	data-filled={filled}
	data-rm={reducedMotion}
	data-dragging={dragPt >= 0 || dragSeg >= 0}
	data-displaced={displaced}
	style:--accent={accent}
>
	<div class="board" bind:clientWidth={boxW} bind:clientHeight={boxH}>
		<svg
			bind:this={svg}
			viewBox={VIEW.join(" ")}
			preserveAspectRatio="xMidYMid meet"
			role="group"
			aria-label="Editable outlines of the digits 4, 0, 4"
			onpointerdown={onDown}
			onpointermove={onMove}
			onpointerup={onUp}
			onpointercancel={onUp}
			onpointerleave={onLeave}
		>
			<defs>
				<pattern id="{uid}-minor" width="20" height="20" patternUnits="userSpaceOnUse">
					<path d="M20 0H0V20" class="grid-minor" />
				</pattern>
				<pattern id="{uid}-major" width="100" height="100" patternUnits="userSpaceOnUse">
					<rect width="100" height="100" fill="url(#{uid}-minor)" />
					<path d="M100 0H0V100" class="grid-major" />
				</pattern>
				<radialGradient
					id="{uid}-fall"
					gradientUnits="userSpaceOnUse"
					cx="700"
					cy="420"
					r="1050"
					gradientTransform="translate(700 420) scale(1 0.62) translate(-700 -420)"
				>
					<stop offset="0.45" stop-color="#fff" />
					<stop offset="1" stop-color="#000" />
				</radialGradient>
				<mask
					id="{uid}-fade"
					maskUnits="userSpaceOnUse"
					x="-3000"
					y="-2000"
					width="8000"
					height="5000"
				>
					<rect x="-3000" y="-2000" width="8000" height="5000" fill="url(#{uid}-fall)" />
				</mask>
			</defs>

			{#if guides}
				<g class="guides" aria-hidden="true">
					<g mask="url(#{uid}-fade)">
						<rect x="-3000" y="-2000" width="8000" height="5000" fill="url(#{uid}-major)" />
						{#each guideLines as gl (gl.y)}
							<line class="guide" x1="-3000" x2="5000" y1={gl.y} y2={gl.y} />
						{/each}
					</g>
					{#each model.construction as e, k (k)}
						<ellipse class="construct" cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} />
					{/each}
					{#each guideLines as gl (gl.y)}
						<text
							class="label"
							display={(tight || pointPx < 1) && gl.y !== BASELINE ? "none" : undefined}
							x={VIEW[0] + 14 * upp}
							y={tight || pointPx < 1 ? gl.y + 16 * upp : gl.y - 6 * upp}
							style:font-size="{10.5 * upp}px">{gl.label}</text
						>
					{/each}
				</g>
			{/if}

			<path class="ghost" d={rest} fill-rule="evenodd" aria-hidden="true" />

			{#each view.glyphs as d, g (g)}
				<path class="glyph" {d} fill-rule="evenodd" aria-hidden="true" />
			{/each}

			<g class="hits" aria-hidden="true">
				{#each view.segs as d, s (s)}
					<path class="hit" {d} data-seg={s} style:stroke-width="{16 * upp}px" />
				{/each}
			</g>

			{#if litD}
				<path class="lit" d={litD} aria-hidden="true" />
			{/if}

			<g class="handles" aria-hidden="true">
				{#each model.handles as h (h)}
					{@const p = parent[h]!}
					<line class="arm" x1={view.X[p]} y1={view.Y[p]} x2={view.X[h]} y2={view.Y[h]} />
				{/each}
				{#each model.handles as h (h)}
					<g data-pt={h} class="pt" class:on={h === dragPt || h === hoverPt}>
						<circle class="hit-pt" cx={view.X[h]} cy={view.Y[h]} r={hitR} />
						<circle class="handle" cx={view.X[h]} cy={view.Y[h]} r={sizeHandle} />
					</g>
				{/each}
			</g>

			{#each model.anchors as a (a)}
				{@const ax = view.X[a]!}
				{@const ay = view.Y[a]!}
				<g data-pt={a} class="pt" class:on={a === dragPt || a === hoverPt || a === kbHeld}>
					<circle class="hit-pt" cx={ax} cy={ay} r={hitR} aria-hidden="true" />
					{#if a === focusPt}
						<rect
							class="ring"
							x={ax - sizeAnchor}
							y={ay - sizeAnchor}
							width={sizeAnchor * 2}
							height={sizeAnchor * 2}
							aria-hidden="true"
						/>
					{/if}
					<rect
						class="anchor"
						x={ax - sizeAnchor / 2}
						y={ay - sizeAnchor / 2}
						width={sizeAnchor}
						height={sizeAnchor}
						role="button"
						tabindex="0"
						aria-label={model.labels.get(a)}
						aria-describedby="{uid}-keys"
						onfocus={() => (focusPt = a)}
						onblur={() => onBlur(a)}
						onkeydown={(e) => onKey(e, a)}
					/>
				</g>
			{/each}

			{#if readout}
				<g class="readout" aria-hidden="true">
					<rect
						x={readout.x + 12 * upp}
						y={readout.y - 26 * upp}
						width={readout.text.length * 6.4 * upp + 12 * upp}
						height={17 * upp}
						rx={3 * upp}
					/>
					<text x={readout.x + 18 * upp} y={readout.y - 14 * upp} style:font-size="{10.5 * upp}px"
						>{readout.text}</text
					>
				</g>
			{/if}
		</svg>
	</div>

	<div class="copy">
		<p class="meta" aria-hidden="true">outline view · 3 glyphs · {anchorCount} anchors</p>
		<h1 class="title"><span class="sr">404, </span>Page not found</h1>
		<p class="lede">
			The points on this page came loose. Pull any anchor or handle to bend the letters; let go and
			they find their way home.
		</p>
		<div class="actions">
			<button type="button" class="btn" aria-pressed={filled} onclick={() => (filled = !filled)}>
				<span class="swatch" aria-hidden="true"></span>Fill
			</button>
			<button type="button" class="btn" onclick={reset}>Reset</button>
		</div>
		<p class="hint" id="{uid}-keys">
			Drag points or curves. Tab to an anchor, arrows nudge it (Shift for more), Escape lets go.
		</p>
	</div>
</div>

<style>
	.root {
		--paper: #0f1013;
		--ink: #ece7dc;
		--muted: #8b8f98;
		--grid-minor: rgba(120, 160, 210, 0.07);
		--grid-major: rgba(120, 160, 210, 0.16);
		--construct: rgba(150, 175, 210, 0.28);
		--guide: rgba(150, 175, 210, 0.42);
		--accent: #ff4d1a;
		--btn: rgba(236, 231, 220, 0.08);
		--btn-line: rgba(236, 231, 220, 0.22);
		--ease-fill: cubic-bezier(0.2, 0.8, 0.2, 1);
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		justify-content: center;
		background: var(--paper);
		color: var(--ink);
		font-family:
			ui-sans-serif,
			system-ui,
			-apple-system,
			"Segoe UI",
			sans-serif;
		overflow: hidden;
		user-select: none;
		-webkit-user-select: none;
	}
	:global([data-lab-stage="light"]) .root {
		--paper: #f2efe7;
		--ink: #17150f;
		--muted: #6f6a60;
		--grid-minor: rgba(40, 90, 150, 0.07);
		--grid-major: rgba(40, 90, 150, 0.15);
		--construct: rgba(40, 90, 150, 0.26);
		--guide: rgba(40, 90, 150, 0.45);
		--btn: rgba(23, 21, 15, 0.05);
		--btn-line: rgba(23, 21, 15, 0.2);
	}

	.board {
		position: relative;
		flex: 1 1 auto;
		min-height: 0;
		/* portrait: don't let the board swallow the screen and strand the copy */
		max-height: calc(75cqw + 140px);
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		display: block;
	}

	.grid-minor,
	.grid-major {
		fill: none;
		stroke-width: 1px;
		vector-effect: non-scaling-stroke;
	}
	.grid-minor {
		stroke: var(--grid-minor);
	}
	.grid-major {
		stroke: var(--grid-major);
	}
	.guides {
		pointer-events: none;
	}
	.construct {
		fill: none;
		stroke: var(--construct);
		stroke-width: 1px;
		stroke-dasharray: 2 5;
		vector-effect: non-scaling-stroke;
	}
	.guide {
		stroke: var(--guide);
		stroke-width: 1px;
		vector-effect: non-scaling-stroke;
	}
	.label {
		fill: var(--guide);
		font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
		letter-spacing: 0.04em;
	}

	.ghost {
		fill: none;
		stroke: var(--accent);
		stroke-width: 1px;
		stroke-dasharray: 4 4;
		vector-effect: non-scaling-stroke;
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.35s var(--ease-fill);
	}
	.root[data-displaced="true"] .ghost {
		opacity: 0.45;
	}

	.glyph {
		fill: var(--ink);
		fill-opacity: 0.05;
		stroke: var(--ink);
		stroke-width: 1.25px;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
		transition: fill-opacity 0.32s var(--ease-fill);
	}
	.root[data-filled="true"] .glyph {
		fill-opacity: 1;
	}

	.hit {
		fill: none;
		stroke: transparent;
		vector-effect: non-scaling-stroke;
		pointer-events: stroke;
		cursor: grab;
		touch-action: none;
	}
	.lit {
		fill: none;
		stroke: var(--accent);
		stroke-width: 2.5px;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}

	.arm {
		stroke: var(--accent);
		stroke-opacity: 0.6;
		stroke-width: 1px;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}
	.pt {
		cursor: grab;
		touch-action: none;
	}
	.hit-pt {
		fill: transparent;
		stroke: none;
	}
	.handle {
		fill: var(--paper);
		stroke: var(--accent);
		stroke-width: 1.25px;
		vector-effect: non-scaling-stroke;
		transition: fill 0.12s;
	}
	.anchor {
		fill: var(--paper);
		stroke: var(--ink);
		stroke-width: 1.25px;
		vector-effect: non-scaling-stroke;
		outline: none;
		transition: fill 0.12s;
	}
	.pt.on .handle,
	.pt.on .anchor {
		fill: var(--accent);
		stroke: var(--accent);
	}
	.ring {
		fill: none;
		stroke: var(--accent);
		stroke-width: 1.5px;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}
	.root[data-dragging="true"],
	.root[data-dragging="true"] .pt,
	.root[data-dragging="true"] .hit {
		cursor: grabbing;
	}

	.readout {
		pointer-events: none;
	}
	.readout rect {
		fill: var(--ink);
	}
	.readout text {
		fill: var(--paper);
		font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
		white-space: pre;
	}

	.copy {
		flex: 0 0 auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.6rem;
		padding: 0 6cqw clamp(16px, 7cqh, 72px);
	}
	.meta {
		margin: 0;
		font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
		font-size: 11px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.title {
		margin: 0;
		font-size: clamp(20px, 3.2cqmin, 30px);
		font-weight: 600;
		letter-spacing: -0.015em;
		line-height: 1.15;
	}
	.lede {
		margin: 0;
		max-width: 44ch;
		font-size: 15px;
		line-height: 1.5;
		color: var(--muted);
		text-wrap: pretty;
	}
	.actions {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.35rem;
	}
	.btn {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 36px;
		padding: 0 1rem;
		border: 1px solid var(--btn-line);
		border-radius: 999px;
		background: var(--btn);
		color: var(--ink);
		font: inherit;
		font-size: 14px;
		font-weight: 500;
		cursor: pointer;
		transition:
			background-color 0.15s,
			border-color 0.15s,
			transform 0.18s var(--ease-fill);
	}
	.btn:hover {
		border-color: var(--ink);
	}
	.btn:active {
		transform: scale(0.97);
	}
	.btn:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.btn[aria-pressed="true"] {
		background: var(--ink);
		border-color: var(--ink);
		color: var(--paper);
	}
	.swatch {
		width: 10px;
		height: 10px;
		border: 1.25px solid currentColor;
		border-radius: 1px;
	}
	.btn[aria-pressed="true"] .swatch {
		background: currentColor;
	}
	.hint {
		margin: 0;
		font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
		font-size: 11px;
		color: var(--muted);
		max-width: 60ch;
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

	.root[data-rm="true"] .glyph,
	.root[data-rm="true"] .ghost,
	.root[data-rm="true"] .btn {
		transition: none;
	}

	@container (max-height: 420px) {
		.lede,
		.hint,
		.meta {
			display: none;
		}
		.copy {
			gap: 0.4rem;
			padding-bottom: 12px;
		}
		.title {
			font-size: 15px;
		}
		.btn {
			min-height: 28px;
			font-size: 12px;
			padding: 0 0.75rem;
		}
	}
</style>
