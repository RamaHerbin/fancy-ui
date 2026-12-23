/**
 * Molten engine: one WebGL2 context per document draws every molten control
 * on the page (button, switch, slider), all in one liquid-chrome material.
 *
 * Model
 * - A *view* is one host element plus the `<canvas>` the wrapper renders inside
 *   it. The wrapper describes the control with a plain-data *scene*
 *   ({@link MoltenSceneSpec}): which control, where its thumb is heading, how
 *   much it is hovered, pressed or dragged, its hue and theme. The scene holds
 *   targets; every motion (springs, ribbon phase, droplet flight) lives here,
 *   so the three framework wrappers behave identically.
 * - Every view is raymarched into a slot of one shared, off-DOM WebGL2 canvas,
 *   then copied into the view's own canvas with `drawImage`, with an optional
 *   faint blurred reflection painted under it in 2D.
 * - The loop runs only while a spring moves, ribbons orbit or a droplet flies:
 *   zero requestAnimationFrame callbacks at rest.
 *
 * Lifecycle rules
 * - Nothing runs at import time. The context is created inside the first
 *   `attachMolten` and kept for the life of the document, so attach → detach →
 *   attach (React Strict Mode, HMR) is cheap and safe.
 * - Document listeners (visibility, device pixel ratio) are installed on the
 *   first attach and removed on the last detach. Each view owns a
 *   ResizeObserver and an IntersectionObserver; a view off screen or a hidden
 *   tab draws nothing and its motion settles.
 * - A lost context, or a program that fails to build, drops every host back to
 *   the CSS fallback; a failed build is remembered per document.
 * - The engine never writes style on the host. It sizes and places the canvas
 *   it was given (the canvas overflows the host, so ribbons and glow have
 *   room), writes `--molten-thumb-x` (CSS px from the host's left edge) on the
 *   optional `inner` element so DOM content can ride on the thumb, and sets
 *   `data-molten="on"` on the host after its first good frame: that is what the
 *   wrapper's CSS fallback keys on.
 * - Without WebGL2, during SSR, or under forced colours, `attachMolten`
 *   returns null and the wrapper keeps its CSS fallback.
 *
 * Framework-free; safe to import during SSR.
 */

import {
	MOLTEN_KINDS,
	MOLTEN_MAX_DROPS,
	MOLTEN_UNIFORMS,
	MOLTEN_VERTEX_SOURCE,
	moltenFragmentSource,
	type MoltenUniform,
} from "./molten-shader.js";
import {
	createSpring,
	snapSpring,
	springAtRest,
	stepSpring,
	type MoltenSpring,
} from "./molten-spring.js";

// ---- public types -------------------------------------------------------------

export type MoltenKind = keyof typeof MOLTEN_KINDS;

export type MoltenTheme = "dark" | "light";

/**
 * One control, as plain data. Every number is a *target*: the engine springs
 * toward it. Updates are partial and diffed.
 */
export interface MoltenSceneSpec {
	/** Which control. Default `"button"`. */
	kind?: MoltenKind;
	/** Switch / slider thumb position, 0 (left) … 1 (right). Default 0. */
	thumb?: number;
	/** Button: ribbons erupting from the body, 0 … 1 (hover / focus-visible). Default 0. */
	ribbons?: number;
	/** Press depth, 0 … 1. Default 0. */
	press?: number;
	/** Slider: the thumb is held, 0 … 1. Default 0. */
	drag?: number;
	/** Switch: a toggle sheds droplets from the trailing end. Default true. */
	droplets?: boolean;
	/** Liquid hue in degrees. Default: MOLTEN_HUE_DARK or MOLTEN_HUE_LIGHT by theme. */
	hue?: number | null;
	/** Paint the bar with the full hue wheel, left 0° … right 360°. Default false. */
	huePaint?: boolean;
	/** A faint blurred reflection under the control. Default false. */
	reflection?: boolean;
	/** The page the control sits on. Default `"dark"`. */
	theme?: MoltenTheme;
	/** Springs snap, no ribbons, no droplets: each change draws one static frame. */
	reducedMotion?: boolean;
}

export interface MoltenAttachOptions {
	host: HTMLElement;
	/**
	 * The canvas the wrapper rendered inside `host`, `position: absolute`,
	 * behind the content, `pointer-events: none`, `aria-hidden`. The engine sets
	 * its size and its left / top.
	 */
	canvas: HTMLCanvasElement;
	/** Receives `--molten-thumb-x` (CSS px from the host's left edge). */
	inner?: HTMLElement | null;
	/** The first scene, applied before the first frame. */
	scene?: MoltenSceneSpec;
}

export interface MoltenView {
	/** Diffed, partial: an update that changes nothing does nothing. */
	setScene(spec: MoltenSceneSpec): void;
	/**
	 * The pointer, in client px. Ribbons lean toward it while `inside`; leaving
	 * eases them back. Cheap: call it from every pointermove.
	 */
	pointer(clientX: number, clientY: number, inside: boolean): void;
	/** Re-read layout (after a change the ResizeObserver cannot see). */
	refresh(): void;
	detach(): void;
}

// ---- constants ------------------------------------------------------------------

export const MAX_PIXEL_RATIO = 2;
/** Default hue on a dark page, degrees: magenta. */
export const MOLTEN_HUE_DARK = 324;
/** Default hue on a light page, degrees: yellow. */
export const MOLTEN_HUE_LIGHT = 56;

/**
 * Canvas bleed around the host per kind, [x, y] in scene units (half the host
 * height): room for the ribbons, the droplets and the glow.
 */
export const MOLTEN_PAD: Readonly<Record<MoltenKind, readonly [number, number]>> = Object.freeze({
	button: [1.25, 2.0],
	switch: [0.95, 1.5],
	slider: [0.55, 0.55],
});

/** Reflection: opacity, blur (CSS px), gap under the control (share of its height). */
export const MOLTEN_REFLECTION = Object.freeze({ alpha: 0.3, blur: 3, gap: 0.18 });

/** Springs, as (frequency Hz, damping ratio). */
export const MOLTEN_SPRINGS = Object.freeze({
	hover: [2.1, 0.42], // ribbons erupt
	melt: [1.7, 0.82], // ribbons fall back into the capsule
	press: [6.5, 0.5],
	switchThumb: [3.2, 0.55],
	sliderThumb: [7.0, 0.8],
	drag: [3.5, 0.6],
	tone: [2.4, 0.9], // switch colour
	lean: [2.4, 0.7], // ribbons toward the pointer
} as const);

/** Droplets shed by a switch toggle, from the trailing end (scene units, seconds). */
const DROPS = [
	{ delay: 0.08, back: 0.6, y: 0.7, vx: 0.3, vy: 3.3, r: 0.15 },
	{ delay: 0.2, back: 0.25, y: 0.75, vx: 0.1, vy: 2.4, r: 0.09 },
] as const;
const DROP_GRAVITY = 9.5;
const DROP_Z = 0.05;
/** A droplet is gone once it falls back under this height. */
const DROP_LAND = 0.55;
/** Ribbon phase a hover starts from, seconds: the loops open already crossed. */
const RIBBON_START = 1.7;
/** Ribbon amount above 1 the shader accepts (the erupt overshoot). */
const RIBBON_MAX = 1.06;

// ---- internal state ---------------------------------------------------------------

interface Scene {
	kind: MoltenKind;
	thumb: number;
	ribbons: number;
	press: number;
	drag: number;
	droplets: boolean;
	hue: number | null;
	huePaint: boolean;
	reflection: boolean;
	theme: MoltenTheme;
	reducedMotion: boolean;
}

interface Drop {
	t: number;
	x: number;
	y: number;
	vx: number;
	vy: number;
	r: number;
}

interface Program {
	program: WebGLProgram;
	loc: Record<MoltenUniform, WebGLUniformLocation | null>;
	drops: Float32Array;
}

interface View {
	host: HTMLElement;
	canvas: HTMLCanvasElement;
	inner: HTMLElement | null;
	ctx: CanvasRenderingContext2D;
	scene: Scene;
	hover: MoltenSpring;
	press: MoltenSpring;
	thumb: MoltenSpring;
	on: MoltenSpring;
	drag: MoltenSpring;
	leanX: MoltenSpring;
	leanY: MoltenSpring;
	/** The seven springs, built once so the loop never allocates the list. */
	springs: MoltenSpring[];
	drops: Drop[];
	/** Animation clock, seconds; advances only while the view moves. */
	time: number;
	hostW: number;
	hostH: number;
	/** CSS px per scene unit. */
	unit: number;
	/** Half length of the capsule's straight part, scene units. */
	L: number;
	padX: number;
	padY: number;
	cssW: number;
	mainCssH: number;
	reflCssH: number;
	dpr: number;
	/** Device px, written by measureView: width, main height, height with the reflection. */
	pw: number;
	mainH: number;
	ph: number;
	slotY: number;
	/** Which pass of the shared buffer the view is drawn in this frame. */
	batch: number;
	dirty: boolean;
	visible: boolean;
	firstFrame: boolean;
	thumbCss: string;
	pointerRect: DOMRect | null;
	resize: ResizeObserver | null;
	intersect: IntersectionObserver | null;
}

interface Shared {
	doc: Document;
	canvas: HTMLCanvasElement;
	gl: WebGL2RenderingContext;
	prog: Program | null;
	vao: WebGLVertexArrayObject | null;
	views: Set<View>;
	raf: number;
	last: number;
	lost: boolean;
	listening: boolean;
	onVisibility: () => void;
	/** A scroll moves every host: forget the cached pointer rectangles. */
	onScroll: () => void;
	/** Views drawn this frame; reused so the loop never allocates. */
	ready: View[];
	/** The views changed: the buffer may shrink to what they all need. */
	reshape: boolean;
	dprQuery: { mq: MediaQueryList; fn: () => void } | null;
	maxWidth: number;
	maxHeight: number;
}

const contexts = new WeakMap<Document, Shared>();

// ---- pure helpers -----------------------------------------------------------------

function clamp01(x: number): number {
	return Math.min(Math.max(x, 0), 1);
}

/** `value` clamped to 0..1 when finite, otherwise `fallback`. */
function unit01(value: number | undefined, fallback: number): number {
	return typeof value === "number" && Number.isFinite(value) ? clamp01(value) : fallback;
}

/** Degrees wrapped to [0, 360); null for "use the theme's default". */
export function normaliseHue(value: number | null | undefined): number | null {
	if (typeof value !== "number" || !Number.isFinite(value)) return null;
	return ((value % 360) + 360) % 360;
}

/** The hue a scene paints, in turns (0..1). */
export function sceneHueTurns(hue: number | null, theme: MoltenTheme): number {
	return (hue ?? (theme === "light" ? MOLTEN_HUE_LIGHT : MOLTEN_HUE_DARK)) / 360;
}

function normalise(o: MoltenSceneSpec, prev?: Scene): Scene {
	const kind: MoltenKind =
		o.kind === "button" || o.kind === "switch" || o.kind === "slider"
			? o.kind
			: (prev?.kind ?? "button");
	return {
		kind,
		thumb: unit01(o.thumb, prev?.thumb ?? 0),
		ribbons: unit01(o.ribbons, prev?.ribbons ?? 0),
		press: unit01(o.press, prev?.press ?? 0),
		drag: unit01(o.drag, prev?.drag ?? 0),
		droplets: typeof o.droplets === "boolean" ? o.droplets : (prev?.droplets ?? true),
		hue: "hue" in o ? normaliseHue(o.hue) : (prev?.hue ?? null),
		huePaint: typeof o.huePaint === "boolean" ? o.huePaint : (prev?.huePaint ?? false),
		reflection: typeof o.reflection === "boolean" ? o.reflection : (prev?.reflection ?? false),
		theme: o.theme === "light" || o.theme === "dark" ? o.theme : (prev?.theme ?? "dark"),
		reducedMotion:
			typeof o.reducedMotion === "boolean" ? o.reducedMotion : (prev?.reducedMotion ?? false),
	};
}

function sameScene(a: Scene, b: Scene): boolean {
	for (const k of Object.keys(a) as (keyof Scene)[]) if (!Object.is(a[k], b[k])) return false;
	return true;
}

// ---- GL setup ----------------------------------------------------------------------

function compile(gl: WebGL2RenderingContext): Program {
	const shader = (type: number, source: string) => {
		const s = gl.createShader(type)!;
		gl.shaderSource(s, source);
		gl.compileShader(s);
		if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
			const log = gl.getShaderInfoLog(s);
			gl.deleteShader(s);
			throw new Error(`molten: shader failed to compile: ${log ?? ""}`);
		}
		return s;
	};
	const vs = shader(gl.VERTEX_SHADER, MOLTEN_VERTEX_SOURCE);
	const fs = shader(gl.FRAGMENT_SHADER, moltenFragmentSource());
	const program = gl.createProgram()!;
	gl.attachShader(program, vs);
	gl.attachShader(program, fs);
	gl.linkProgram(program);
	gl.deleteShader(vs);
	gl.deleteShader(fs);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		throw new Error(`molten: program failed to link: ${gl.getProgramInfoLog(program) ?? ""}`);
	}
	const loc = {} as Program["loc"];
	for (const name of MOLTEN_UNIFORMS) {
		loc[name] =
			gl.getUniformLocation(program, name) ?? gl.getUniformLocation(program, `${name}[0]`);
	}
	return { program, loc, drops: new Float32Array(MOLTEN_MAX_DROPS * 4) };
}

function buildResources(s: Shared): boolean {
	const gl = s.gl;
	try {
		s.prog = compile(gl);
	} catch {
		s.prog = null;
		return false;
	}
	s.vao = gl.createVertexArray();
	gl.disable(gl.BLEND);
	gl.disable(gl.DEPTH_TEST);
	const limit = (value: unknown) => Number(value) || 4096;
	const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as ArrayLike<number> | null;
	const max = Math.min(
		limit(gl.getParameter(gl.MAX_TEXTURE_SIZE)),
		limit(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)),
		8192
	);
	s.maxWidth = Math.min(max, limit(dims?.[0]));
	s.maxHeight = Math.min(max, limit(dims?.[1]));
	return true;
}

/** Drop back to the CSS fallback on every host until the next good frame. */
function fallBack(s: Shared): void {
	for (const v of s.views) {
		v.firstFrame = false;
		v.host.removeAttribute("data-molten");
	}
}

function getShared(doc: Document): Shared | null {
	const existing = contexts.get(doc);
	if (existing) return existing.prog ? existing : null;
	const canvas = doc.createElement("canvas");
	canvas.width = canvas.height = 1;
	let gl: WebGL2RenderingContext | null = null;
	try {
		gl = canvas.getContext("webgl2", {
			alpha: true,
			premultipliedAlpha: true,
			antialias: false,
			depth: false,
			stencil: false,
			preserveDrawingBuffer: false,
		}) as WebGL2RenderingContext | null;
	} catch {
		gl = null;
	}
	if (!gl) return null;
	const s: Shared = {
		doc,
		canvas,
		gl,
		prog: null,
		vao: null,
		views: new Set(),
		raf: 0,
		last: 0,
		lost: false,
		listening: false,
		onVisibility: () => {
			if (doc.hidden) stop(s);
			else {
				for (const v of s.views) v.dirty = true;
				kick(s);
			}
		},
		onScroll: () => {
			for (const v of s.views) v.pointerRect = null;
		},
		ready: [],
		reshape: true,
		dprQuery: null,
		maxWidth: 4096,
		maxHeight: 4096,
	};
	if (!buildResources(s)) {
		// Remember the failure and give the context back.
		gl.getExtension("WEBGL_lose_context")?.loseContext();
		canvas.width = canvas.height = 0;
		contexts.set(doc, s);
		return null;
	}
	canvas.addEventListener("webglcontextlost", (event) => {
		event.preventDefault();
		s.lost = true;
		stop(s);
		fallBack(s);
	});
	canvas.addEventListener("webglcontextrestored", () => {
		s.lost = false;
		if (!buildResources(s)) {
			fallBack(s);
			return;
		}
		for (const v of s.views) v.dirty = true;
		kick(s);
	});
	contexts.set(doc, s);
	return s;
}

// ---- loop -------------------------------------------------------------------------------

function win(s: Shared): Window & typeof globalThis {
	return s.doc.defaultView as Window & typeof globalThis;
}

function kick(s: Shared): void {
	if (s.raf || s.lost || s.doc.hidden || s.views.size === 0) return;
	s.raf = win(s).requestAnimationFrame((t) => tick(s, t));
}

function stop(s: Shared): void {
	if (s.raf) win(s).cancelAnimationFrame(s.raf);
	s.raf = 0;
	s.last = 0;
}

/** Snap every spring and drop the droplets. Returns true when something changed. */
function settle(v: View): boolean {
	let changed = v.drops.length > 0;
	for (const sp of v.springs) {
		if (!springAtRest(sp) || sp.value !== sp.target) changed = true;
		snapSpring(sp);
	}
	v.drops.length = 0;
	return changed;
}

/** True while the view keeps animating without any spring moving. */
function continuous(v: View): boolean {
	return v.scene.kind === "button" && v.scene.ribbons > 0;
}

/** stepView flags: a draw is due / the loop must stay awake. */
const CHANGED = 1;
const MOVING = 2;

/** Advance one view by `dt`. Returns CHANGED | MOVING bits; no allocation. */
function stepView(v: View, dt: number): number {
	if (v.scene.reducedMotion || !v.visible) return settle(v) ? CHANGED : 0;
	let changed = false;
	let moving = false;
	for (const sp of v.springs) {
		if (!springAtRest(sp) || sp.value !== sp.target) changed = true;
		if (stepSpring(sp, dt)) moving = true;
	}
	if (v.drops.length) {
		const t = Math.min(dt, 1 / 20);
		for (const d of v.drops) {
			d.t += t;
			if (d.t < 0) continue;
			d.vy -= DROP_GRAVITY * t;
			d.x += d.vx * t;
			d.y += d.vy * t;
		}
		// Drop the ones that fell back in, compacting in place.
		let kept = 0;
		for (const d of v.drops) {
			if (!(d.t > 0.15 && d.vy < 0 && d.y < DROP_LAND)) v.drops[kept++] = d;
		}
		v.drops.length = kept;
		changed = moving = true;
	}
	if (continuous(v)) changed = moving = true;
	if (moving) v.time += Math.min(dt, 1 / 20);
	return (changed ? CHANGED : 0) | (moving ? MOVING : 0);
}

function tick(s: Shared, now: number): void {
	s.raf = 0;
	const dt = s.last ? (now - s.last) / 1000 : 1 / 60;
	s.last = now;
	let busy = false;
	for (const v of s.views) {
		const flags = stepView(v, dt);
		if (flags & CHANGED) v.dirty = true;
		if (flags & MOVING) busy = true;
		writeThumb(v);
	}
	render(s);
	if (busy) kick(s);
	else s.last = 0;
}

/** The thumb's resting place in scene units. */
function thumbUnits(v: View, f: number): number {
	return -v.L + 2 * v.L * f;
}

function writeThumb(v: View): void {
	if (!v.inner || v.scene.kind === "button") return;
	const x = (v.hostW / 2 + v.thumb.value * v.unit).toFixed(2);
	if (x === v.thumbCss) return;
	v.thumbCss = x;
	v.inner.style.setProperty("--molten-thumb-x", `${x}px`);
}

// ---- render ------------------------------------------------------------------------------

/** Device-pixel size of a view, from its measured CSS size and ratio. */
function sizeDevice(v: View): void {
	v.pw = Math.ceil(v.cssW * v.dpr);
	v.mainH = Math.ceil(v.mainCssH * v.dpr);
	v.ph = v.mainH + (v.reflCssH > 0 ? Math.ceil(v.reflCssH * v.dpr) : 0);
}

function render(s: Shared): void {
	if (s.lost || !s.prog) return;
	const ready = s.ready;
	ready.length = 0;
	for (const v of s.views) if (v.dirty && v.visible && v.cssW > 0 && v.unit > 0) ready.push(v);
	if (!ready.length) return;
	// Slots stacked vertically in the shared buffer, in passes no taller than
	// the buffer limit. measureView keeps a lone slot within the limits.
	let pass = 0;
	let height = 0;
	let needW = 0;
	let needH = 0;
	for (const v of ready) {
		if (height > 0 && height + v.mainH > s.maxHeight) {
			pass++;
			height = 0;
		}
		v.batch = pass;
		v.slotY = height;
		height += v.mainH;
		needW = Math.max(needW, v.pw);
		needH = Math.max(needH, height);
	}
	const c = s.canvas;
	// The buffer grows to any frame's need and shrinks only when the views
	// change, to what they would all need at once: a small view animating next
	// to a large one never makes it reallocate back and forth.
	if (s.reshape) {
		s.reshape = false;
		let allW = needW;
		let allH = 0;
		for (const v of s.views) {
			if (v.cssW <= 0 || v.unit <= 0) continue;
			allW = Math.max(allW, v.pw);
			allH += v.mainH;
		}
		allH = Math.max(needH, Math.min(allH, s.maxHeight));
		if (c.width > 2 * allW) c.width = allW;
		if (c.height > 2 * allH) c.height = allH;
	}
	if (c.width < needW) c.width = needW;
	if (c.height < needH) c.height = needH;
	for (let b = 0; b <= pass; b++) {
		for (const v of ready) {
			if (v.batch === b) drawView(s, v, c.height - v.slotY - v.mainH);
		}
		if (s.gl.isContextLost()) return;
		for (const v of ready) {
			if (v.batch !== b) continue;
			copyView(s, v);
			v.dirty = false;
			if (!v.firstFrame) {
				v.firstFrame = true;
				v.host.setAttribute("data-molten", "on");
			}
		}
	}
	ready.length = 0;
}

function drawView(s: Shared, v: View, vy: number): void {
	const gl = s.gl;
	const P = s.prog!;
	const L = P.loc;
	const sc = v.scene;
	const pw = v.pw;
	const mainH = v.mainH;
	gl.useProgram(P.program);
	gl.bindVertexArray(s.vao);
	gl.viewport(0, vy, pw, mainH);
	// The body sits in the middle of the main region (the pads are symmetric).
	gl.uniform2f(L.uCenter, pw / 2, vy + mainH / 2);
	gl.uniform1f(L.uUnit, v.unit * v.dpr);
	gl.uniform1i(L.uKind, MOLTEN_KINDS[sc.kind]);
	gl.uniform1f(L.uL, v.L);
	gl.uniform1f(L.uTime, v.time);
	const hover = Math.max(0, v.hover.value);
	gl.uniform1f(L.uHover, sc.kind === "button" ? hover : 0);
	gl.uniform1f(L.uRib, sc.kind === "button" && !sc.reducedMotion ? Math.min(hover, RIBBON_MAX) : 0);
	gl.uniform1f(L.uPress, v.press.value);
	gl.uniform1f(L.uHue, sceneHueTurns(sc.hue, sc.theme));
	gl.uniform1f(L.uThumb, v.thumb.value);
	gl.uniform1f(L.uVel, sc.reducedMotion ? 0 : v.thumb.velocity);
	gl.uniform1f(L.uOn, clamp01(v.on.value));
	const drag =
		sc.kind === "slider" && !sc.reducedMotion
			? Math.max(0, v.drag.value) + Math.min(0.6, Math.abs(v.thumb.velocity) * 0.08)
			: 0;
	gl.uniform1f(L.uDrag, drag);
	gl.uniform1f(L.uHueMode, sc.huePaint ? 1 : 0);
	gl.uniform1f(L.uOffTone, sc.theme === "dark" ? 1 : 0);
	gl.uniform2f(L.uLean, v.leanX.value, v.leanY.value);
	P.drops.fill(0);
	const from = Math.max(0, v.drops.length - MOLTEN_MAX_DROPS);
	for (let i = from; i < v.drops.length; i++) {
		const d = v.drops[i]!;
		const o = (i - from) * 4;
		P.drops[o] = d.x;
		P.drops[o + 1] = d.y;
		P.drops[o + 2] = DROP_Z;
		P.drops[o + 3] = d.t < 0 ? 0 : d.r;
	}
	gl.uniform4fv(L.uDrop, P.drops);
	gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function copyView(s: Shared, v: View): void {
	const { pw, mainH, ph } = v;
	const x = v.ctx;
	const c = s.canvas;
	x.globalCompositeOperation = "source-over";
	x.globalAlpha = 1;
	x.clearRect(0, 0, pw, ph);
	x.drawImage(c, 0, v.slotY, pw, mainH, 0, 0, pw, mainH);
	if (ph <= mainH) return;
	// A faint mirror under the control, fading out downward.
	const padPx = v.padY * v.unit * v.dpr;
	const top = mainH + MOLTEN_REFLECTION.gap * v.hostH * v.dpr;
	x.save();
	x.beginPath();
	x.rect(0, mainH, pw, ph - mainH);
	x.clip();
	x.globalAlpha = MOLTEN_REFLECTION.alpha;
	x.filter = `blur(${MOLTEN_REFLECTION.blur * v.dpr}px)`;
	x.translate(0, top + mainH - padPx);
	x.scale(1, -1);
	x.drawImage(c, 0, v.slotY, pw, mainH, 0, 0, pw, mainH);
	x.restore();
	const g = x.createLinearGradient(0, mainH, 0, ph);
	if (!g) return;
	g.addColorStop(0, "rgba(0,0,0,0)");
	g.addColorStop(0.55, "rgba(0,0,0,0.85)");
	g.addColorStop(1, "rgba(0,0,0,1)");
	x.save();
	x.globalCompositeOperation = "destination-out";
	x.fillStyle = g;
	x.fillRect(0, mainH, pw, ph - mainH);
	x.restore();
}

// ---- layout -------------------------------------------------------------------------------

/** Read the host box and size the canvas. Returns true when the canvas bitmap was resized. */
function measureView(s: Shared, v: View): boolean {
	const sc = v.scene;
	v.hostW = v.host.offsetWidth;
	v.hostH = v.host.offsetHeight;
	v.unit = v.hostH / 2;
	v.L = v.unit > 0 ? Math.max(v.hostW / 2 - v.unit, 0) / v.unit : 0;
	const [px, py] = MOLTEN_PAD[sc.kind];
	v.padX = px;
	v.padY = py;
	v.cssW = v.hostW + 2 * px * v.unit;
	v.mainCssH = v.hostH + 2 * py * v.unit;
	v.reflCssH = sc.reflection ? v.hostH * (1 + MOLTEN_REFLECTION.gap) : 0;
	v.dpr =
		v.cssW > 0 && v.mainCssH > 0
			? Math.min(
					win(s).devicePixelRatio || 1,
					MAX_PIXEL_RATIO,
					(s.maxWidth - 1) / v.cssW,
					(s.maxHeight - 1) / Math.max(v.mainCssH, v.mainCssH + v.reflCssH)
				)
			: 1;
	sizeDevice(v);
	const { pw, ph } = v;
	s.reshape = true;
	const st = v.canvas.style;
	st.left = `${-px * v.unit}px`;
	st.top = `${-py * v.unit}px`;
	st.width = `${v.cssW}px`;
	st.height = `${v.mainCssH + v.reflCssH}px`;
	let resized = false;
	if (v.canvas.width !== pw) {
		v.canvas.width = pw;
		resized = true;
	}
	if (v.canvas.height !== ph) {
		v.canvas.height = ph;
		resized = true;
	}
	return resized;
}

/** Aim the thumb at the scene's position; snap before the first frame. */
function aimThumb(v: View): void {
	const sc = v.scene;
	const [f, z] = sc.kind === "slider" ? MOLTEN_SPRINGS.sliderThumb : MOLTEN_SPRINGS.switchThumb;
	v.thumb.frequency = f;
	v.thumb.damping = z;
	v.thumb.target = thumbUnits(v, sc.thumb);
	v.on.target = sc.kind === "switch" ? sc.thumb : 1;
	if (!v.firstFrame || sc.reducedMotion) {
		snapSpring(v.thumb);
		snapSpring(v.on);
	}
}

function relayout(s: Shared, v: View): void {
	const resized = measureView(s, v);
	aimThumb(v);
	v.dirty = true;
	writeThumb(v);
	// A resize cleared a canvas that was showing liquid: redraw in this
	// callback, before paint, rather than show it blank for a frame.
	if (resized && v.firstFrame && v.visible) render(s);
	kick(s);
}

/** Watch the device pixel ratio; a change re-measures every view. */
function watchDpr(s: Shared): void {
	unwatchDpr(s);
	const w = win(s);
	if (typeof w.matchMedia !== "function") return;
	const mq = w.matchMedia(`(resolution: ${w.devicePixelRatio || 1}dppx)`);
	if (!mq || typeof mq.addEventListener !== "function") return;
	const fn = () => {
		for (const v of s.views) relayout(s, v);
		if (s.views.size) watchDpr(s);
	};
	mq.addEventListener("change", fn);
	s.dprQuery = { mq, fn };
}

function unwatchDpr(s: Shared): void {
	s.dprQuery?.mq.removeEventListener("change", s.dprQuery.fn);
	s.dprQuery = null;
}

function forcedColors(doc: Document): boolean {
	const w = doc.defaultView;
	if (!w || typeof w.matchMedia !== "function") return false;
	try {
		return w.matchMedia("(forced-colors: active)")?.matches === true;
	} catch {
		return false;
	}
}

// ---- scene changes ------------------------------------------------------------------------

/** Apply a new scene to a view: retarget springs, shed droplets, relayout if needed. */
function applyScene(s: Shared, v: View, next: Scene): void {
	const prev = v.scene;
	v.scene = next;
	const layoutChanged = next.kind !== prev.kind || next.reflection !== prev.reflection;
	// Ribbons: erupt on the way in, melt on the way out.
	if (next.ribbons !== prev.ribbons) {
		const [f, z] = next.ribbons > v.hover.target ? MOLTEN_SPRINGS.hover : MOLTEN_SPRINGS.melt;
		if (next.ribbons > 0 && v.hover.value < 0.01 && v.hover.target === 0) v.time = RIBBON_START;
		v.hover.frequency = f;
		v.hover.damping = z;
		v.hover.target = next.ribbons;
	}
	v.press.target = next.press;
	v.drag.target = next.drag;
	if (next.thumb !== prev.thumb && next.kind === "switch" && prev.kind === "switch") {
		shed(v, next.thumb > prev.thumb ? 1 : -1);
	}
	if (layoutChanged) measureView(s, v);
	aimThumb(v);
	if (next.reducedMotion) settle(v);
	v.dirty = true;
	kick(s);
}

/** A switch toggle sheds droplets from the trailing end, falling back in. */
function shed(v: View, dir: number): void {
	const sc = v.scene;
	if (!sc.droplets || sc.reducedMotion || !v.firstFrame || !v.visible) return;
	for (const d of DROPS) {
		v.drops.push({
			t: -d.delay,
			x: -dir * (v.L + d.back),
			y: d.y,
			vx: -dir * d.vx,
			vy: d.vy,
			r: d.r,
		});
	}
	if (v.drops.length > MOLTEN_MAX_DROPS) v.drops = v.drops.slice(-MOLTEN_MAX_DROPS);
}

// ---- attach ---------------------------------------------------------------------------------

/**
 * Attach a molten view to `host`. Returns null during SSR, without WebGL2,
 * under forced colours, or when the canvas has no 2D context; the wrapper then
 * keeps its CSS fallback.
 */
export function attachMolten(options: MoltenAttachOptions): MoltenView | null {
	if (typeof document === "undefined") return null;
	const { host, canvas } = options;
	const doc = host.ownerDocument;
	if (forcedColors(doc)) return null;
	const s = getShared(doc);
	if (!s) return null;
	const ctx = canvas.getContext("2d");
	if (!ctx) return null;
	const w = win(s);
	const scene = normalise(options.scene ?? {});
	const [hf, hz] = MOLTEN_SPRINGS.hover;
	const [lf, lz] = MOLTEN_SPRINGS.lean;
	const v: View = {
		host,
		canvas,
		inner: options.inner ?? null,
		ctx,
		scene,
		hover: createSpring(scene.ribbons, hf, hz),
		press: createSpring(scene.press, ...MOLTEN_SPRINGS.press),
		thumb: createSpring(0, ...MOLTEN_SPRINGS.switchThumb),
		on: createSpring(1, ...MOLTEN_SPRINGS.tone),
		drag: createSpring(scene.drag, ...MOLTEN_SPRINGS.drag),
		leanX: createSpring(0, lf, lz),
		leanY: createSpring(0, lf, lz),
		springs: [],
		drops: [],
		time: scene.ribbons > 0 ? RIBBON_START : 0,
		hostW: 0,
		hostH: 0,
		unit: 0,
		L: 0,
		padX: 0,
		padY: 0,
		cssW: 0,
		mainCssH: 0,
		reflCssH: 0,
		dpr: 1,
		pw: 0,
		mainH: 0,
		ph: 0,
		slotY: 0,
		batch: 0,
		dirty: true,
		visible: true,
		firstFrame: false,
		thumbCss: "",
		pointerRect: null,
		resize: null,
		intersect: null,
	};
	v.springs = [v.hover, v.press, v.thumb, v.on, v.drag, v.leanX, v.leanY];

	if (!s.listening) {
		s.doc.addEventListener("visibilitychange", s.onVisibility);
		s.doc.addEventListener("scroll", s.onScroll, { capture: true, passive: true });
		watchDpr(s);
		s.listening = true;
	}
	s.views.add(v);
	let detached = false;

	if (typeof w.ResizeObserver !== "undefined") {
		v.resize = new w.ResizeObserver(() => relayout(s, v));
		v.resize.observe(host);
	}
	if (typeof w.IntersectionObserver !== "undefined") {
		v.intersect = new w.IntersectionObserver((entries) => {
			const last = entries[entries.length - 1];
			if (!last) return;
			v.visible = last.isIntersecting;
			if (v.visible) {
				v.dirty = true;
				kick(s);
			}
		});
		// The canvas, not the host: its box includes the pads, so ribbons, glow
		// and droplets bleeding past the host keep the view awake on screen.
		v.intersect.observe(canvas);
	}
	relayout(s, v);

	return {
		setScene(spec) {
			if (detached) return;
			const next = normalise(spec, v.scene);
			if (sameScene(next, v.scene)) return;
			applyScene(s, v, next);
		},

		pointer(clientX, clientY, inside) {
			if (detached) return;
			let tx = 0;
			let ty = 0;
			if (inside && Number.isFinite(clientX) && Number.isFinite(clientY)) {
				const r = v.pointerRect ?? (v.pointerRect = host.getBoundingClientRect());
				if (r.width > 0 && r.height > 0) {
					tx = clamp01((clientX - r.left) / r.width) * 2 - 1;
					// Screen y grows downward; scene y grows upward.
					ty = 1 - clamp01((clientY - r.top) / r.height) * 2;
				}
			} else v.pointerRect = null;
			if (tx === v.leanX.target && ty === v.leanY.target) return;
			v.leanX.target = tx;
			v.leanY.target = ty;
			if (v.scene.reducedMotion) {
				// Leaning is decoration: under reduced motion it never moves.
				v.leanX.target = v.leanY.target = 0;
				return;
			}
			kick(s);
		},

		refresh() {
			if (detached) return;
			v.pointerRect = null;
			relayout(s, v);
		},

		detach() {
			if (detached) return;
			detached = true;
			v.resize?.disconnect();
			v.intersect?.disconnect();
			host.removeAttribute("data-molten");
			v.inner?.style.removeProperty("--molten-thumb-x");
			s.views.delete(v);
			s.reshape = true;
			if (s.views.size === 0) {
				stop(s);
				// Give the drawing buffer back; the context itself is kept.
				s.canvas.width = s.canvas.height = 1;
				if (s.listening) {
					s.doc.removeEventListener("visibilitychange", s.onVisibility);
					s.doc.removeEventListener("scroll", s.onScroll, { capture: true });
					unwatchDpr(s);
					s.listening = false;
				}
			}
		},
	};
}
