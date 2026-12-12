/**
 * Smoked-glass engine: one WebGL2 context per document draws every glass
 * surface on the page.
 *
 * Model
 * - A *view* is one host element plus the `<canvas>` the wrapper renders inside
 *   it. A view owns up to GLASS_MAX_SHAPES *shapes*: rounded boxes merged into
 *   one slab (`kind: "body"`) or raised lenses sitting on it (`kind: "lens"`).
 *   A lone button is one view with one shape; a group is one view whose
 *   members register shapes, so there is never a seam between canvases.
 * - Every view is rendered into a slot of one shared, off-DOM WebGL2 canvas,
 *   then copied into the view's own canvas with `drawImage` (measured in
 *   phase 0: ~0.1 ms of main thread for 12 views, no readback).
 * - The backdrop is painted once per change into a small Canvas2D surface,
 *   blurred by halving, and uploaded as a texture. Sources: `"none"` (flat
 *   smoke), an `<img>`/`<canvas>` element on the page (sampled where it sits),
 *   a detached image/canvas/bitmap (stretched to cover the view), `"page"`
 *   (the live page under the glass, painted by `glass-capture.ts`), or any
 *   {@link GlassBackdropProvider}.
 * - The loop runs only while a spring moves or a view is dirty: zero
 *   requestAnimationFrame callbacks at rest.
 *
 * Lifecycle rules
 * - Nothing runs at import time. The context is created inside the first
 *   `attachGlass` and kept for the life of the document (never deliberately
 *   lost), so an attach → detach → attach sequence (React Strict Mode, Svelte
 *   HMR) is cheap and safe.
 * - Document listeners (visibility, font loading, device pixel ratio) are
 *   installed on the first attach and removed on the last detach. Each view
 *   owns a ResizeObserver, an IntersectionObserver and a MutationObserver on
 *   its content (text that changes moves the contrast box).
 * - A context that is lost, or programs that fail to build, drop every host
 *   back to the CSS fallback; a failed build is remembered per document.
 * - The engine never writes style on the host. Motion (swell, pull) goes to
 *   the optional `inner` element; the host only receives `data-glass="on"`
 *   after its first good frame, which is what the wrapper's CSS fallback keys on.
 * - Layout is read on attach, on resize, on a pixel-ratio change and on
 *   `refresh()`, never per frame. A resize redraws in the same callback, so
 *   the cleared canvas is never painted blank.
 *
 * Framework-free; safe to import during SSR.
 */

import {
	GLASS_MAX_SHAPES,
	GLASS_PAD,
	GLASS_UNIFORMS,
	GLASS_VERTEX_SOURCE,
	glassFragmentSource,
	type GlassUniform,
} from "./glass-shader.js";
import { pageBackdrop, type GlassPageProvider, type GlassRefresh } from "./glass-capture.js";
import {
	createSpring,
	snapSpring,
	springAtRest,
	stepSpring,
	type GlassSpring,
} from "./glass-spring.js";

// ---- public types -------------------------------------------------------------

export interface GlassRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export type GlassImageSource = HTMLImageElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas;

/**
 * Supplies a backdrop the engine cannot read by itself (the page capture).
 * `paint` draws what lies under `rect` (document CSS px) into `target`, sized
 * by the engine to `rect × scale`, and returns false to fall back to flat smoke.
 * `view` names the glass being painted, so a provider that rasterises the page
 * can leave its host (and every other `[data-glass-host]`) out of the capture
 * and key a per-view cache on it.
 */
export interface GlassBackdropView {
	host: HTMLElement;
	canvas: HTMLCanvasElement;
}

export interface GlassBackdropProvider {
	paint(
		target: HTMLCanvasElement,
		rect: GlassRect,
		scale: number,
		view: GlassBackdropView
	): boolean;
	/** The provider calls `invalidate` when what it paints has changed. */
	subscribe?(invalidate: () => void): () => void;
}

export type { GlassRefresh } from "./glass-capture.js";

/**
 * - `"none"`: flat smoke, nothing behind the glass is read.
 * - `"page"`: the live page under the glass (one shared capture per document).
 * - an `<img>` or `<canvas>` connected to the document: sampled where it sits
 *   on the page, so the glass shows the part of it that is really behind.
 * - a detached image/canvas, an `ImageBitmap` or an `OffscreenCanvas`:
 *   stretched to cover the view.
 * - a provider: see {@link GlassBackdropProvider}.
 * Any other element, or a source that cannot be read (cross-origin without
 * CORS), falls back to flat smoke without throwing.
 */
export type GlassBackdrop = "none" | "page" | Element | GlassImageSource | GlassBackdropProvider;

export interface GlassViewOptions {
	backdrop?: GlassBackdrop;
	/** Base smoke, 0..1. Never below the floor; under text the contrast cap wins. */
	smoke?: number;
	/** Frost (blur) of the backdrop, 0..1. 0 keeps it close to sharp. */
	frost?: number;
	/** Springs snap and every change draws exactly one frame. */
	reducedMotion?: boolean;
	/**
	 * Smooth-union radius between body shapes, CSS px (default GLASS_UNION_RADIUS).
	 * A smooth union swells where two edges line up; 0 is a hard union, for bodies
	 * that already overlap past their corners (a joined button group).
	 */
	union?: number;
	/**
	 * Strength of the drop shadow under the glass, 0..1 (default 1). Small pieces
	 * (a badge in running text) read lighter with less.
	 */
	shadow?: number;
	/**
	 * With `backdrop: "page"`: repaint once the page settles (default), follow it
	 * live (at most 8 times a second), or only on `refresh()`.
	 */
	refresh?: GlassRefresh;
}

export interface GlassAttachOptions extends GlassViewOptions {
	host: HTMLElement;
	/** The canvas the wrapper rendered inside `host` (absolute, behind content). */
	canvas: HTMLCanvasElement;
	/** Receives the swell/pull transform of the view's first shape. */
	inner?: HTMLElement | null;
}

export interface GlassShapeSpec {
	/** `"body"` merges with the other bodies; `"lens"` sits on top, clamped inside them. */
	kind?: "body" | "lens";
	/** Corner radius, CSS px. */
	radius?: number;
	/** Press-light colour: a house hue name (see GLASS_HUES) or `#rgb` / `#rrggbb`. */
	glow?: string;
	/** Grow slightly while hovered. Default true. */
	swell?: boolean;
	/** Lean toward the pointer. Default false. */
	pull?: boolean;
	/**
	 * Light up from the press point (pointer) or the centre (Space/Enter while the
	 * shape's element itself has focus). Default true.
	 */
	press?: boolean;
	/** Shape box in host-local CSS px. Without it, the box of the shape's element. */
	rect?: GlassRect;
	/** Layout spring for rect changes: frequency (Hz) and damping ratio. */
	layoutFrequency?: number;
	layoutDamping?: number;
	/**
	 * A held band of light in the glow hue, 0..1 (default 0: none): a soft,
	 * slightly slanted vertical band in the thickness behind the content, under
	 * the same contrast cap as a press.
	 */
	band?: number;
	/**
	 * Band travel, sweeps per second (default 0: still). The band glides across
	 * the shape and back. It rests at GLASS_BAND_REST when still or under reduced
	 * motion, and keeps the loop awake only while its view is on screen.
	 */
	drift?: number;
	/**
	 * A held soft light in the glow hue at the shape's centre, 0..1 (default 0:
	 * none). It follows the shape as it moves (a menu's active-row lens) and sits
	 * under the same contrast cap as a press; a press outshines it, then hands
	 * the light back to the centre as it fades.
	 */
	light?: number;
}

export interface GlassShape {
	/** Diffed: an update that changes nothing does nothing. */
	update(spec: Partial<GlassShapeSpec>): void;
	remove(): void;
	/** Light the shape from a client-space point, or from its centre. */
	press(clientX?: number, clientY?: number): void;
	release(): void;
	hover(on: boolean): void;
}

export interface GlassView {
	addShape(el: HTMLElement | null, spec?: GlassShapeSpec): GlassShape;
	/** Diffed view options. */
	update(options: GlassViewOptions): void;
	/** Re-read layout and repaint the backdrop (after the page moved under the glass). */
	refresh(): void;
	detach(): void;
}

// ---- constants ------------------------------------------------------------------

export const MAX_PIXEL_RATIO = 2;
/** Backdrop painted beyond the canvas so refraction and blur have content. */
export const GLASS_SLACK = 24;
/** Backdrop resolution, texels per CSS px, before the blur halvings. */
export const GLASS_BACKDROP_SCALE = 0.25;
export const GLASS_DEFAULT_SMOKE = 0.62;
export const GLASS_DEFAULT_FROST = 0.5;
/** Smooth-union radius between body shapes, CSS px. */
export const GLASS_UNION_RADIUS = 22;
/** Margin kept between a lens and the end of its body, CSS px. */
export const GLASS_LENS_INSET = 4;
/** Where a still band rests, as a phase of its sweep: left of centre. */
export const GLASS_BAND_REST = 0.62;
/** How far the band travels from the centre, as a share of the half-width. */
const BAND_REACH = 0.82;
/** Spaces out the sweeps of shapes added one after another (golden ratio). */
let bandSeed = 0;
/** The flat colour behind an empty backdrop, matching the shader's smoke. */
const BACKDROP_FILL = "#101014";

/** The house glow hues (the `--g-*` tokens of the site). */
export const GLASS_HUES: Readonly<Record<string, string>> = Object.freeze({
	cyan: "#22d3ee",
	blue: "#3b6bff",
	violet: "#8b5cf6",
	magenta: "#e040fb",
	green: "#34d399",
	amber: "#f5b544",
});

// Motion, all as (frequency Hz, damping ratio).
const SWELL = [3.2, 0.62] as const;
const PULL = [2.6, 0.7] as const;
const LAYOUT = [3.4, 0.72] as const;
const ENERGY_ON = [6, 1] as const;
const ENERGY_OFF = [0.9, 1] as const;
/** Seconds the press light takes to reach full spread. */
const SPREAD_SECONDS = 0.55;
const PULL_GAIN = 0.07;
const PULL_MAX = 5;
const SWELL_SCALE = 0.015;

/** The layout spring of a spec, with non-finite values replaced by the defaults. */
function layoutSpring(spec: GlassShapeSpec): [number, number] {
	const f = spec.layoutFrequency;
	const z = spec.layoutDamping;
	return [
		typeof f === "number" && Number.isFinite(f) ? f : LAYOUT[0],
		typeof z === "number" && Number.isFinite(z) ? z : LAYOUT[1],
	];
}

/** Band level and drift of a spec, clamped, non-finite values read as 0. */
function bandOf(spec: GlassShapeSpec): [number, number] {
	const b = spec.band;
	const d = spec.drift;
	return [
		typeof b === "number" && Number.isFinite(b) ? Math.min(Math.max(b, 0), 1) : 0,
		typeof d === "number" && Number.isFinite(d) ? Math.max(d, 0) : 0,
	];
}

/** Held light level of a spec, clamped to 0..1, non-finite read as 0. */
function lightOf(spec: GlassShapeSpec): number {
	const l = spec.light;
	return typeof l === "number" && Number.isFinite(l) ? Math.min(Math.max(l, 0), 1) : 0;
}

/** Handed out by a detached view: every call is a no-op. */
const INERT_SHAPE: GlassShape = Object.freeze({
	update() {},
	remove() {},
	press() {},
	release() {},
	hover() {},
});

/** `"violet"` / `"#abc"` / `"#aabbcc"` → linear 0..1 triple; anything else → violet. */
export function resolveGlassHue(input: string | undefined): [number, number, number] {
	const hex = (input && GLASS_HUES[input]) || input || GLASS_HUES.violet!;
	const m = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(hex.trim());
	if (!m) return resolveGlassHue(GLASS_HUES.violet);
	const h = m[1]!;
	const full = h.length === 3 ? h.replace(/./g, (c) => c + c) : h;
	return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255) as [number, number, number];
}

/** Frost 0..1 → number of halvings applied to the quarter-resolution backdrop. */
export function frostLevels(frost: number): number {
	const f = Math.min(Math.max(Number.isFinite(frost) ? frost : GLASS_DEFAULT_FROST, 0), 1);
	return f <= 0 ? 0 : 1 + Math.round(f * 2);
}

// ---- internal state ---------------------------------------------------------------

interface Program {
	program: WebGLProgram;
	loc: Record<GlassUniform, WebGLUniformLocation | null>;
	n: number;
	rect: Float32Array;
	param: Float32Array;
	press: Float32Array;
	band: Float32Array;
	hue: Float32Array;
	kind: Float32Array;
}

interface Shape {
	el: HTMLElement | null;
	spec: GlassShapeSpec;
	cx: GlassSpring;
	cy: GlassSpring;
	hw: GlassSpring;
	hh: GlassSpring;
	swell: GlassSpring;
	px: GlassSpring;
	py: GlassSpring;
	energy: GlassSpring;
	spread: number;
	pressX: number;
	pressY: number;
	hue: [number, number, number];
	/** Phase of the band's sweep, 0..1. */
	band: number;
	target: HTMLElement;
	listeners: [string, EventListener][];
	hostRect: DOMRect | null;
}

interface View {
	host: HTMLElement;
	canvas: HTMLCanvasElement;
	inner: HTMLElement | null;
	ctx: CanvasRenderingContext2D;
	shapes: Shape[];
	options: Required<Omit<GlassViewOptions, "backdrop">> & { backdrop: GlassBackdrop };
	texture: WebGLTexture | null;
	backRect: [number, number, number, number];
	backTexel: [number, number];
	hasBack: boolean;
	textRect: [number, number, number, number];
	dirty: boolean;
	visible: boolean;
	cssW: number;
	cssH: number;
	dpr: number;
	slotY: number;
	firstFrame: boolean;
	innerTransform: string;
	paint: HTMLCanvasElement | null;
	pool: HTMLCanvasElement[];
	resize: ResizeObserver | null;
	intersect: IntersectionObserver | null;
	mutate: MutationObserver | null;
	unsubscribe: (() => void) | null;
	/** The page provider while `backdrop` is `"page"`. */
	page: GlassPageProvider | null;
	pendingImage: { img: HTMLImageElement; fn: () => void } | null;
}

interface Shared {
	doc: Document;
	canvas: HTMLCanvasElement;
	gl: WebGL2RenderingContext;
	single: Program | null;
	multi: Program | null;
	vao: WebGLVertexArrayObject | null;
	views: Set<View>;
	raf: number;
	last: number;
	lost: boolean;
	listening: boolean;
	onVisibility: () => void;
	/** Re-measures every view's text once web fonts finish loading. */
	onFonts: () => void;
	/** Watches the device pixel ratio while views are attached. */
	dprQuery: { mq: MediaQueryList; fn: () => void } | null;
	/** Largest slot side (device px) the drawing buffer can hold. */
	maxWidth: number;
	maxHeight: number;
}

const contexts = new WeakMap<Document, Shared>();
const taint = new WeakMap<object, boolean>();
const urlTaint = new Map<string, boolean>();

// ---- GL setup ----------------------------------------------------------------------

function compile(gl: WebGL2RenderingContext, n: number): Program {
	const shader = (type: number, source: string) => {
		const s = gl.createShader(type)!;
		gl.shaderSource(s, source);
		gl.compileShader(s);
		if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
			const log = gl.getShaderInfoLog(s);
			gl.deleteShader(s);
			throw new Error(`smoked glass: shader failed to compile: ${log ?? ""}`);
		}
		return s;
	};
	const vs = shader(gl.VERTEX_SHADER, GLASS_VERTEX_SOURCE);
	const fs = shader(gl.FRAGMENT_SHADER, glassFragmentSource(n));
	const program = gl.createProgram()!;
	gl.attachShader(program, vs);
	gl.attachShader(program, fs);
	gl.linkProgram(program);
	gl.deleteShader(vs);
	gl.deleteShader(fs);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		throw new Error(`smoked glass: program failed to link: ${gl.getProgramInfoLog(program) ?? ""}`);
	}
	const loc = {} as Program["loc"];
	for (const name of GLASS_UNIFORMS) {
		loc[name] =
			gl.getUniformLocation(program, name) ?? gl.getUniformLocation(program, `${name}[0]`);
	}
	return {
		program,
		loc,
		n,
		rect: new Float32Array(n * 4),
		param: new Float32Array(n * 4),
		press: new Float32Array(n * 2),
		band: new Float32Array(n * 2),
		hue: new Float32Array(n * 3),
		kind: new Float32Array(n),
	};
}

function buildResources(s: Shared): boolean {
	const gl = s.gl;
	try {
		s.single = compile(gl, 1);
		s.multi = compile(gl, GLASS_MAX_SHAPES);
	} catch {
		s.single = s.multi = null;
		return false;
	}
	s.vao = gl.createVertexArray();
	gl.disable(gl.BLEND);
	gl.disable(gl.DEPTH_TEST);
	// The drawing buffer is clamped by the texture, renderbuffer and viewport
	// limits; a slot must fit all three or the copy reads the wrong rows.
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
		v.host.removeAttribute("data-glass");
	}
}

function getShared(doc: Document): Shared | null {
	const existing = contexts.get(doc);
	if (existing) return existing.single ? existing : null;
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
		single: null,
		multi: null,
		vao: null,
		views: new Set(),
		raf: 0,
		last: 0,
		lost: false,
		listening: false,
		onVisibility: () => {
			if (doc.hidden) stop(s);
			else kick(s);
		},
		onFonts: () => {
			for (const v of s.views) {
				measureText(s, v);
				v.dirty = true;
			}
			kick(s);
		},
		dprQuery: null,
		maxWidth: 4096,
		maxHeight: 4096,
	};
	if (!buildResources(s)) {
		// Remember the failure (every later attach keeps its CSS fallback) and
		// give the context back, so failed attaches never pile up live contexts.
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
		for (const v of s.views) {
			v.texture = null;
			paintBackdrop(s, v);
			v.dirty = true;
		}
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

function shapeSprings(sh: Shape): GlassSpring[] {
	return [sh.cx, sh.cy, sh.hw, sh.hh, sh.swell, sh.px, sh.py, sh.energy];
}

function settle(sh: Shape): void {
	for (const sp of shapeSprings(sh)) snapSpring(sp);
	sh.spread = 1;
}

function tick(s: Shared, now: number): void {
	s.raf = 0;
	const dt = s.last ? (now - s.last) / 1000 : 1 / 60;
	s.last = now;
	let moving = false;
	for (const v of s.views) {
		let changed = false;
		for (const sh of v.shapes) {
			if (v.options.reducedMotion || !v.visible) {
				const was = shapeSprings(sh).some((sp) => !springAtRest(sp)) || sh.spread < 1;
				settle(sh);
				if (was) changed = true;
				continue;
			}
			for (const sp of shapeSprings(sh)) if (stepSpring(sp, dt)) changed = true;
			const [level, drift] = bandOf(sh.spec);
			if (level > 0 && drift > 0) {
				sh.band = (sh.band + dt * drift) % 1;
				changed = true;
			}
			if (sh.energy.value > 1e-3 && sh.spread < 1) {
				sh.spread = Math.min(1, sh.spread + dt / SPREAD_SECONDS);
				changed = true;
			}
		}
		if (changed) {
			v.dirty = true;
			if (!v.options.reducedMotion && v.visible) moving = true;
		}
		writeInner(v);
	}
	render(s, now);
	if (moving) kick(s);
	else s.last = 0;
}

function writeInner(v: View): void {
	if (!v.inner) return;
	const sh = v.shapes[0];
	let t = "";
	if (sh && (sh.spec.pull || sh.spec.swell !== false)) {
		const x = sh.px.value;
		const y = sh.py.value;
		const k = 1 + SWELL_SCALE * sh.swell.value;
		if (Math.abs(x) > 0.01 || Math.abs(y) > 0.01 || Math.abs(k - 1) > 1e-4) {
			t = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${k.toFixed(4)})`;
		}
	}
	if (t !== v.innerTransform) {
		v.innerTransform = t;
		v.inner.style.transform = t;
	}
}

function deviceSize(v: View): [number, number] {
	return [Math.ceil(v.cssW * v.dpr), Math.ceil(v.cssH * v.dpr)];
}

function render(s: Shared, now: number): void {
	if (s.lost || !s.single || !s.multi) return;
	const ready = [...s.views].filter((v) => v.dirty && v.visible && v.cssW > 0 && v.cssH > 0);
	// Batches of slots stacked vertically in the shared buffer, each batch
	// no taller than the buffer limit. measureView keeps every slot within
	// maxWidth × maxHeight, so a lone view always fits a batch of its own.
	const batches: View[][] = [];
	let batch: View[] = [];
	let height = 0;
	let needW = 0;
	let needH = 0;
	for (const v of ready) {
		const [pw, ph] = deviceSize(v);
		if (batch.length && height + ph > s.maxHeight) {
			batches.push(batch);
			batch = [];
			height = 0;
		}
		v.slotY = height;
		height += ph;
		needW = Math.max(needW, pw);
		needH = Math.max(needH, height);
		batch.push(v);
	}
	if (batch.length) batches.push(batch);
	if (!batches.length) return;
	// Grow on demand; shrink once the need falls under half, so one tall view
	// that went away does not pin a large buffer.
	const c = s.canvas;
	if (c.width < needW || c.width > 2 * needW) c.width = needW;
	if (c.height < needH || c.height > 2 * needH) c.height = needH;
	for (const group of batches) {
		for (const v of group) {
			const [, ph] = deviceSize(v);
			drawView(s, v, c.height - v.slotY - ph, now);
		}
		if (s.gl.isContextLost()) return;
		for (const v of group) {
			const [pw, ph] = deviceSize(v);
			v.ctx.globalCompositeOperation = "copy";
			v.ctx.drawImage(c, 0, v.slotY, pw, ph, 0, 0, pw, ph);
			v.dirty = false;
			if (!v.firstFrame) {
				v.firstFrame = true;
				v.host.setAttribute("data-glass", "on");
			}
		}
	}
}

function drawView(s: Shared, v: View, vy: number, now: number): void {
	const gl = s.gl;
	const P = v.shapes.length > 1 ? s.multi! : s.single!;
	const [pw, ph] = deviceSize(v);
	gl.useProgram(P.program);
	gl.bindVertexArray(s.vao);
	gl.viewport(0, vy, pw, ph);
	const L = P.loc;
	gl.uniform4f(L.uViewport, 0, vy, pw, ph);
	gl.uniform1f(L.uDpr, v.dpr);
	const n = Math.min(v.shapes.length, P.n);
	gl.uniform1i(L.uCount, n);

	// Lenses stay inside their body: an overshoot past an end squashes them.
	let left = Infinity;
	let right = -Infinity;
	for (const sh of v.shapes) {
		if (sh.spec.kind === "lens") continue;
		left = Math.min(left, sh.cx.value - sh.hw.value);
		right = Math.max(right, sh.cx.value + sh.hw.value);
	}
	for (let i = 0; i < n; i++) {
		const sh = v.shapes[i]!;
		let cx = sh.cx.value + sh.px.value;
		let hw = sh.hw.value;
		if (sh.spec.kind === "lens" && left < right) {
			const l = Math.max(cx - hw, left + GLASS_LENS_INSET);
			const r = Math.min(cx + hw, right - GLASS_LENS_INSET);
			cx = (l + r) / 2;
			hw = Math.max((r - l) / 2, 2);
		}
		const cy = sh.cy.value + sh.py.value;
		P.rect.set([cx, cy, hw, sh.hh.value], i * 4);
		// A held light is a fully spread press at the centre; a stronger press
		// takes over, and as it fades its point slides back to the centre.
		const energy = Math.max(0, sh.energy.value);
		const light = lightOf(sh.spec);
		const t = light > 0 ? Math.min(energy / light, 1) : 1;
		P.param.set(
			[sh.spec.radius ?? 16, sh.swell.value, Math.max(energy, light), 1 + (sh.spread - 1) * t],
			i * 4
		);
		if (t === 1) P.press.set([sh.pressX, sh.pressY], i * 2);
		else P.press.set([cx + (sh.pressX - cx) * t, cy + (sh.pressY - cy) * t], i * 2);
		const [level, drift] = bandOf(sh.spec);
		const phase = drift > 0 && !v.options.reducedMotion ? sh.band : GLASS_BAND_REST;
		P.band.set([cx + hw * BAND_REACH * Math.sin(2 * Math.PI * phase), level], i * 2);
		P.hue.set(sh.hue, i * 3);
		P.kind[i] = sh.spec.kind === "lens" ? 1 : 0;
	}
	gl.uniform4fv(L.uRect, P.rect);
	gl.uniform4fv(L.uParam, P.param);
	gl.uniform2fv(L.uPress, P.press);
	gl.uniform2fv(L.uBand, P.band);
	gl.uniform3fv(L.uHue, P.hue);
	gl.uniform1fv(L.uKind, P.kind);
	// The shader divides by the radius: a hard union is a vanishing one.
	gl.uniform1f(L.uUnionK, Math.max(v.options.union, 1e-3));
	gl.uniform1f(L.uSmoke, v.options.smoke);
	gl.uniform1f(L.uShadow, v.options.shadow);
	gl.uniform1f(L.uTime, (now % 1000) * 0.013);
	gl.uniform4f(L.uTextRect, ...v.textRect);
	gl.activeTexture(gl.TEXTURE0);
	gl.bindTexture(gl.TEXTURE_2D, v.texture);
	gl.uniform1i(L.uBack, 0);
	gl.uniform4f(L.uBackRect, ...v.backRect);
	gl.uniform2f(L.uBackTexel, ...v.backTexel);
	gl.uniform1f(L.uHasBack, v.hasBack && v.texture ? 1 : 0);
	gl.drawArrays(gl.TRIANGLES, 0, 3);
}

// ---- backdrop ---------------------------------------------------------------------------

function isProvider(b: GlassBackdrop): b is GlassBackdropProvider {
	return (
		typeof b === "object" && b !== null && typeof (b as GlassBackdropProvider).paint === "function"
	);
}

/** Can this source be drawn into a canvas that is later uploaded to WebGL? */
function readable(s: Shared, source: CanvasImageSource): boolean {
	const w = win(s);
	if (typeof w.HTMLImageElement !== "undefined" && source instanceof w.HTMLImageElement) {
		const url = source.currentSrc || source.src;
		if (!url || !source.complete || !source.naturalWidth) return false;
		const known = urlTaint.get(url);
		if (known !== undefined) return known;
		// Decided without a probe when the URL proves it: a cross-origin image
		// fetched without CORS mode always taints. (WebKit logs a console error
		// for a caught probe failure, so the probe is the last resort.)
		try {
			const u = new URL(url, s.doc.baseURI);
			const same =
				u.origin === w.location.origin || u.protocol === "data:" || u.protocol === "blob:";
			if (!same && source.crossOrigin === null) {
				urlTaint.set(url, false);
				return false;
			}
		} catch {
			/* fall through to the probe */
		}
		const ok = probe(s, source);
		urlTaint.set(url, ok);
		return ok;
	}
	const known = taint.get(source as object);
	if (known !== undefined) return known;
	const ok = probe(s, source);
	taint.set(source as object, ok);
	return ok;
}

function probe(s: Shared, source: CanvasImageSource): boolean {
	try {
		const c = s.doc.createElement("canvas");
		c.width = c.height = 1;
		const x = c.getContext("2d", { willReadFrequently: true });
		if (!x) return false;
		x.drawImage(source, 0, 0, 1, 1);
		x.getImageData(0, 0, 1, 1);
		return true;
	} catch {
		return false;
	}
}

function sourceSize(source: GlassImageSource): [number, number] {
	if ("naturalWidth" in source) return [source.naturalWidth, source.naturalHeight];
	return [source.width, source.height];
}

function drawCover(
	x: CanvasRenderingContext2D,
	source: GlassImageSource,
	dx: number,
	dy: number,
	dw: number,
	dh: number,
	fit: string
): void {
	const [iw, ih] = sourceSize(source);
	if (!iw || !ih) return;
	if (fit === "cover" || fit === "contain") {
		const k = fit === "cover" ? Math.max(dw / iw, dh / ih) : Math.min(dw / iw, dh / ih);
		const w = iw * k;
		const h = ih * k;
		x.drawImage(source, dx + (dw - w) / 2, dy + (dh - h) / 2, w, h);
	} else x.drawImage(source, dx, dy, dw, dh);
}

function halve(
	src: HTMLCanvasElement,
	levels: number,
	pool: HTMLCanvasElement[],
	doc: Document
): HTMLCanvasElement {
	let cur = src;
	for (let i = 0; i < levels; i++) {
		const w = Math.max(1, Math.ceil(cur.width / 2));
		const h = Math.max(1, Math.ceil(cur.height / 2));
		const c = pool[i] ?? (pool[i] = doc.createElement("canvas"));
		if (c.width !== w) c.width = w;
		if (c.height !== h) c.height = h;
		const x = c.getContext("2d");
		if (!x) return cur;
		x.imageSmoothingEnabled = true;
		x.clearRect(0, 0, w, h);
		x.drawImage(cur, 0, 0, w, h);
		cur = c;
	}
	return cur;
}

/** Paint, blur and upload the view's backdrop. Event-driven, never per frame. */
function paintBackdrop(s: Shared, v: View): void {
	const b = v.options.backdrop === "page" ? v.page : v.options.backdrop;
	v.hasBack = false;
	v.dirty = true;
	if (v.pendingImage) {
		v.pendingImage.img.removeEventListener("load", v.pendingImage.fn);
		v.pendingImage = null;
	}
	if (b === "none" || !b) return;
	const w = win(s);
	const scale = GLASS_BACKDROP_SCALE;
	const viewRect = v.canvas.getBoundingClientRect();
	const rect: GlassRect = {
		x: viewRect.left + w.scrollX - GLASS_SLACK,
		y: viewRect.top + w.scrollY - GLASS_SLACK,
		width: v.cssW + 2 * GLASS_SLACK,
		height: v.cssH + 2 * GLASS_SLACK,
	};
	const paint = v.paint ?? (v.paint = s.doc.createElement("canvas"));
	const pw = Math.max(1, Math.ceil(rect.width * scale));
	const ph = Math.max(1, Math.ceil(rect.height * scale));
	if (paint.width !== pw) paint.width = pw;
	if (paint.height !== ph) paint.height = ph;
	const x = paint.getContext("2d");
	if (!x) return;
	x.setTransform(1, 0, 0, 1, 0, 0);
	x.globalAlpha = 1;
	x.fillStyle = BACKDROP_FILL;
	x.fillRect(0, 0, pw, ph);

	let ok = false;
	if (isProvider(b)) {
		try {
			ok = b.paint(paint, rect, scale, { host: v.host, canvas: v.canvas });
		} catch {
			ok = false;
		}
	} else {
		const isElement = typeof w.Element !== "undefined" && b instanceof w.Element;
		const drawable =
			(typeof w.HTMLImageElement !== "undefined" && b instanceof w.HTMLImageElement) ||
			(typeof w.HTMLCanvasElement !== "undefined" && b instanceof w.HTMLCanvasElement) ||
			(typeof w.ImageBitmap !== "undefined" && b instanceof w.ImageBitmap) ||
			(typeof w.OffscreenCanvas !== "undefined" && b instanceof w.OffscreenCanvas);
		if (drawable) {
			const source = b as GlassImageSource;
			if (
				typeof w.HTMLImageElement !== "undefined" &&
				source instanceof w.HTMLImageElement &&
				(!source.complete || !source.naturalWidth)
			) {
				const fn = () => {
					v.pendingImage = null;
					paintBackdrop(s, v);
					kick(s);
				};
				source.addEventListener("load", fn, { once: true });
				v.pendingImage = { img: source, fn };
			} else if (readable(s, source as CanvasImageSource)) {
				x.setTransform(scale, 0, 0, scale, -rect.x * scale, -rect.y * scale);
				if (isElement && (b as Element).isConnected) {
					// Sampled where it sits on the page.
					const r = (b as Element).getBoundingClientRect();
					const fit = w.getComputedStyle(b as Element).objectFit || "fill";
					drawCover(x, source, r.left + w.scrollX, r.top + w.scrollY, r.width, r.height, fit);
				} else {
					drawCover(x, source, rect.x, rect.y, rect.width, rect.height, "cover");
				}
				ok = true;
			}
		}
	}
	if (!ok) return;
	const small = halve(paint, frostLevels(v.options.frost), v.pool, s.doc);
	const gl = s.gl;
	if (!v.texture) {
		v.texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, v.texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	} else gl.bindTexture(gl.TEXTURE_2D, v.texture);
	try {
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, small);
	} catch {
		return; // a source that tainted after its verdict: flat smoke, no throw
	}
	const texelsPerPx = scale / 2 ** frostLevels(v.options.frost);
	v.backRect = [-GLASS_SLACK, -GLASS_SLACK, small.width / texelsPerPx, small.height / texelsPerPx];
	v.backTexel = [1 / small.width, 1 / small.height];
	v.hasBack = true;
}

// ---- layout -------------------------------------------------------------------------------

/** Returns true when the view canvas was resized (which clears its bitmap). */
function measureView(s: Shared, v: View): boolean {
	const w = v.host.offsetWidth + 2 * GLASS_PAD;
	const h = v.host.offsetHeight + 2 * GLASS_PAD;
	v.cssW = w;
	v.cssH = h;
	// A view larger than the drawing buffer allows renders at a lower ratio
	// and is scaled up by its canvas, instead of overflowing its slot.
	v.dpr = Math.min(
		win(s).devicePixelRatio || 1,
		MAX_PIXEL_RATIO,
		(s.maxWidth - 1) / w,
		(s.maxHeight - 1) / h
	);
	const [pw, ph] = deviceSize(v);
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

/** Bounding box of the view's text, view-local CSS px: where the contrast floor holds. */
function measureText(s: Shared, v: View): void {
	const root = v.inner ?? v.host;
	const hr = v.host.getBoundingClientRect();
	const walker = s.doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
	const range = s.doc.createRange();
	let l = Infinity;
	let t = Infinity;
	let r = -Infinity;
	let b = -Infinity;
	for (let n = walker.nextNode(); n; n = walker.nextNode()) {
		if (!n.nodeValue?.trim()) continue;
		range.selectNodeContents(n);
		const rects = range.getClientRects?.() ?? [];
		for (let i = 0; i < rects.length; i++) {
			const q = rects[i]!;
			if (q.width < 1) continue;
			l = Math.min(l, q.left);
			t = Math.min(t, q.top);
			r = Math.max(r, q.right);
			b = Math.max(b, q.bottom);
		}
	}
	v.textRect =
		l < r ? [l - hr.left + GLASS_PAD, t - hr.top + GLASS_PAD, r - l, b - t] : [0, 0, 0, 0];
}

function shapeBox(v: View, sh: Shape): { cx: number; cy: number; hw: number; hh: number } {
	let x = 0;
	let y = 0;
	let w = v.host.offsetWidth;
	let h = v.host.offsetHeight;
	if (sh.spec.rect) ({ x, y, width: w, height: h } = sh.spec.rect);
	else if (sh.el && sh.el !== v.host) {
		const hr = v.host.getBoundingClientRect();
		const r = sh.el.getBoundingClientRect();
		x = r.left - hr.left;
		y = r.top - hr.top;
		w = r.width;
		h = r.height;
	}
	return { cx: x + w / 2 + GLASS_PAD, cy: y + h / 2 + GLASS_PAD, hw: w / 2, hh: h / 2 };
}

function layoutShape(v: View, sh: Shape, snapNow: boolean): void {
	const box = shapeBox(v, sh);
	sh.cx.target = box.cx;
	sh.cy.target = box.cy;
	sh.hw.target = box.hw;
	sh.hh.target = box.hh;
	if (snapNow || v.options.reducedMotion)
		for (const sp of [sh.cx, sh.cy, sh.hw, sh.hh]) snapSpring(sp);
}

function relayout(s: Shared, v: View, repaint: boolean): void {
	const resized = measureView(s, v);
	measureText(s, v);
	for (const sh of v.shapes) layoutShape(v, sh, !v.firstFrame);
	if (repaint) paintBackdrop(s, v);
	v.dirty = true;
	// Resizing cleared a canvas that was already showing glass. A resize
	// observer runs after this frame's animation callbacks and before paint,
	// so redraw now: waiting for the next frame would paint it blank.
	if (resized && v.firstFrame && v.visible) render(s, win(s).performance.now());
	kick(s);
}

// ---- attach ---------------------------------------------------------------------------------

/** `value` when it is a finite number, otherwise `fallback`. */
function finite(value: number | undefined, fallback: number): number {
	return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function normalise(o: GlassViewOptions, prev?: View["options"]): View["options"] {
	return {
		backdrop: o.backdrop ?? prev?.backdrop ?? "none",
		smoke: Math.min(Math.max(finite(o.smoke, prev?.smoke ?? GLASS_DEFAULT_SMOKE), 0), 1),
		frost: Math.min(Math.max(finite(o.frost, prev?.frost ?? GLASS_DEFAULT_FROST), 0), 1),
		reducedMotion: o.reducedMotion ?? prev?.reducedMotion ?? false,
		union: Math.max(finite(o.union, prev?.union ?? GLASS_UNION_RADIUS), 0),
		shadow: Math.min(Math.max(finite(o.shadow, prev?.shadow ?? 1), 0), 1),
		refresh: o.refresh ?? prev?.refresh ?? "settle",
	};
}

/** Watch the device pixel ratio; a change re-measures every view. */
function watchDpr(s: Shared): void {
	unwatchDpr(s);
	const w = win(s);
	if (typeof w.matchMedia !== "function") return;
	const mq = w.matchMedia(`(resolution: ${w.devicePixelRatio || 1}dppx)`);
	if (!mq || typeof mq.addEventListener !== "function") return;
	const fn = () => {
		for (const v of s.views) relayout(s, v, false);
		// The query names one ratio: ask again for the new one.
		if (s.views.size) watchDpr(s);
	};
	mq.addEventListener("change", fn);
	s.dprQuery = { mq, fn };
}

function unwatchDpr(s: Shared): void {
	s.dprQuery?.mq.removeEventListener("change", s.dprQuery.fn);
	s.dprQuery = null;
}

/**
 * Attach a glass view to `host`. Returns null during SSR, without WebGL2, or
 * when the canvas has no 2D context; the wrapper then keeps its CSS fallback.
 */
export function attachGlass(options: GlassAttachOptions): GlassView | null {
	if (typeof document === "undefined") return null;
	const { host, canvas } = options;
	const s = getShared(host.ownerDocument);
	if (!s) return null;
	const ctx = canvas.getContext("2d");
	if (!ctx) return null;
	const w = win(s);

	const v: View = {
		host,
		canvas,
		inner: options.inner ?? null,
		ctx,
		shapes: [],
		options: normalise(options),
		texture: null,
		backRect: [0, 0, 1, 1],
		backTexel: [1, 1],
		hasBack: false,
		textRect: [0, 0, 0, 0],
		dirty: true,
		visible: true,
		cssW: 0,
		cssH: 0,
		dpr: 1,
		slotY: 0,
		firstFrame: false,
		innerTransform: "",
		paint: null,
		pool: [],
		resize: null,
		intersect: null,
		mutate: null,
		unsubscribe: null,
		page: null,
		pendingImage: null,
	};

	if (!s.listening) {
		s.doc.addEventListener("visibilitychange", s.onVisibility);
		s.doc.fonts?.addEventListener?.("loadingdone", s.onFonts);
		watchDpr(s);
		s.listening = true;
	}
	s.views.add(v);

	let detached = false;

	const subscribe = () => {
		v.unsubscribe?.();
		v.unsubscribe = null;
		if (v.options.backdrop === "page") {
			v.page ??= pageBackdrop(s.doc, v.options.refresh);
			v.page.setVisible(v.visible);
		} else {
			v.page?.release();
			v.page = null;
		}
		const b = v.options.backdrop === "page" ? v.page : v.options.backdrop;
		if (b && isProvider(b) && b.subscribe) {
			v.unsubscribe = b.subscribe(() => {
				// A provider may flush invalidations queued before it was unsubscribed.
				if (detached) return;
				paintBackdrop(s, v);
				kick(s);
			});
		}
	};
	subscribe();

	if (typeof w.ResizeObserver !== "undefined") {
		v.resize = new w.ResizeObserver(() => relayout(s, v, true));
		v.resize.observe(host);
	}
	// Text that changes inside a fixed-size glass moves the contrast box
	// without resizing anything.
	if (typeof w.MutationObserver !== "undefined") {
		v.mutate = new w.MutationObserver(() => {
			measureText(s, v);
			v.dirty = true;
			kick(s);
		});
		v.mutate.observe(v.inner ?? host, { childList: true, characterData: true, subtree: true });
	}
	if (typeof w.IntersectionObserver !== "undefined") {
		v.intersect = new w.IntersectionObserver((entries) => {
			const last = entries[entries.length - 1];
			if (!last) return;
			v.visible = last.isIntersecting;
			// A page backdrop off screen neither rebuilds nor repaints.
			v.page?.setVisible(v.visible);
			if (v.visible) {
				v.dirty = true;
				kick(s);
			}
		});
		v.intersect.observe(host);
	}
	relayout(s, v, true);

	const view: GlassView = {
		addShape(el, spec = {}) {
			// A late member of a view that already detached: nothing to draw, and
			// no listener may be added that no detach would ever remove.
			if (detached) return INERT_SHAPE;
			if (v.shapes.length >= GLASS_MAX_SHAPES) {
				throw new Error(`smoked glass: a view holds at most ${GLASS_MAX_SHAPES} shapes`);
			}
			const [lf, lz] = layoutSpring(spec);
			const target = el ?? host;
			const sh: Shape = {
				el,
				spec: { ...spec },
				cx: createSpring(0, lf, lz),
				cy: createSpring(0, lf, lz),
				hw: createSpring(0, lf, lz),
				hh: createSpring(0, lf, lz),
				swell: createSpring(0, ...SWELL),
				px: createSpring(0, ...PULL),
				py: createSpring(0, ...PULL),
				energy: createSpring(0, ...ENERGY_OFF),
				spread: 1,
				pressX: 0,
				pressY: 0,
				hue: resolveGlassHue(spec.glow),
				band: (GLASS_BAND_REST + 0.618034 * bandSeed++) % 1,
				target,
				listeners: [],
				hostRect: null,
			};
			v.shapes.push(sh);
			layoutShape(v, sh, true);

			const handle: GlassShape = {
				update(next) {
					let changed = false;
					for (const key of Object.keys(next) as (keyof GlassShapeSpec)[]) {
						const a = next[key];
						const b = sh.spec[key];
						const same =
							key === "rect"
								? JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
								: Object.is(a, b);
						if (!same) {
							(sh.spec as Record<string, unknown>)[key] = a;
							changed = true;
						}
					}
					if (!changed || detached) return;
					sh.hue = resolveGlassHue(sh.spec.glow);
					const [f, z] = layoutSpring(sh.spec);
					for (const sp of [sh.cx, sh.cy, sh.hw, sh.hh]) {
						sp.frequency = f;
						sp.damping = z;
					}
					layoutShape(v, sh, false);
					v.dirty = true;
					kick(s);
				},
				remove() {
					for (const [type, fn] of sh.listeners) target.removeEventListener(type, fn);
					sh.listeners = [];
					const i = v.shapes.indexOf(sh);
					if (i >= 0) v.shapes.splice(i, 1);
					v.dirty = true;
					kick(s);
				},
				press(clientX, clientY) {
					if (sh.spec.press === false) return;
					if (clientX === undefined || clientY === undefined) {
						sh.pressX = sh.cx.value;
						sh.pressY = sh.cy.value;
					} else {
						const hr = host.getBoundingClientRect();
						sh.pressX = clientX - hr.left + GLASS_PAD;
						sh.pressY = clientY - hr.top + GLASS_PAD;
					}
					sh.spread = 0;
					sh.energy.frequency = ENERGY_ON[0];
					sh.energy.damping = ENERGY_ON[1];
					sh.energy.target = 1;
					v.dirty = true;
					kick(s);
				},
				release() {
					sh.energy.frequency = ENERGY_OFF[0];
					sh.energy.damping = ENERGY_OFF[1];
					sh.energy.target = 0;
					kick(s);
				},
				hover(on) {
					sh.swell.target = on && sh.spec.swell !== false ? 1 : 0;
					if (!on) {
						sh.px.target = 0;
						sh.py.target = 0;
					}
					kick(s);
				},
			};

			let keyPressed = false;
			const on = (type: string, fn: (event: never) => void) => {
				target.addEventListener(type, fn as EventListener);
				sh.listeners.push([type, fn as EventListener]);
			};
			on("pointerenter", () => {
				sh.hostRect = host.getBoundingClientRect();
				handle.hover(true);
			});
			on("pointerleave", () => {
				sh.hostRect = null;
				handle.hover(false);
				handle.release();
			});
			on("pointermove", (e: PointerEvent) => {
				if (!sh.spec.pull) return;
				const hr = sh.hostRect ?? (sh.hostRect = host.getBoundingClientRect());
				const dx = e.clientX - hr.left + GLASS_PAD - sh.cx.value;
				const dy = e.clientY - hr.top + GLASS_PAD - sh.cy.value;
				sh.px.target = Math.max(-PULL_MAX, Math.min(PULL_MAX, dx * PULL_GAIN));
				sh.py.target = Math.max(-PULL_MAX, Math.min(PULL_MAX, dy * PULL_GAIN));
				kick(s);
			});
			on("pointerdown", (e: PointerEvent) => handle.press(e.clientX, e.clientY));
			on("pointerup", () => handle.release());
			on("pointercancel", () => handle.release());
			// Keys count only when the target itself has focus (a focusable host
			// or member): a space typed in a field inside the glass is not a press.
			on("keydown", (e: KeyboardEvent) => {
				if (e.target !== target || (e.key !== " " && e.key !== "Enter")) return;
				// Space would also scroll the page; a native button needs it to click.
				if (e.key === " " && target.localName !== "button") e.preventDefault();
				if (e.repeat) return;
				keyPressed = true;
				handle.press();
			});
			on("keyup", (e: KeyboardEvent) => {
				if (e.target !== target || (e.key !== " " && e.key !== "Enter")) return;
				keyPressed = false;
				handle.release();
			});
			// Enter that opens a dialog moves focus before keyup: the keyup then
			// lands elsewhere and would leave the light on. Only a key press is
			// released here; a pointer press already has pointerup / pointerleave.
			on("focusout", () => {
				if (!keyPressed) return;
				keyPressed = false;
				handle.release();
			});

			v.dirty = true;
			kick(s);
			return handle;
		},

		update(next) {
			if (detached) return;
			const prev = v.options;
			const merged = normalise(next, prev);
			const backdropChanged = merged.backdrop !== prev.backdrop;
			const frostChanged = merged.frost !== prev.frost;
			const refreshChanged = merged.refresh !== prev.refresh;
			if (
				!backdropChanged &&
				!frostChanged &&
				!refreshChanged &&
				merged.smoke === prev.smoke &&
				merged.reducedMotion === prev.reducedMotion &&
				merged.union === prev.union &&
				merged.shadow === prev.shadow
			) {
				return;
			}
			v.options = merged;
			if (backdropChanged) subscribe();
			if (refreshChanged) v.page?.setRefresh(merged.refresh);
			if (backdropChanged || frostChanged) paintBackdrop(s, v);
			if (merged.reducedMotion) for (const sh of v.shapes) settle(sh);
			v.dirty = true;
			kick(s);
		},

		refresh() {
			if (detached) return;
			// A page backdrop rebuilds its display list first if the page changed.
			v.page?.refresh();
			relayout(s, v, true);
		},

		detach() {
			if (detached) return;
			detached = true;
			v.resize?.disconnect();
			v.intersect?.disconnect();
			v.mutate?.disconnect();
			v.unsubscribe?.();
			v.page?.release();
			v.page = null;
			if (v.pendingImage) v.pendingImage.img.removeEventListener("load", v.pendingImage.fn);
			for (const sh of v.shapes) {
				for (const [type, fn] of sh.listeners) sh.target.removeEventListener(type, fn);
			}
			v.shapes = [];
			if (v.texture && !s.lost) s.gl.deleteTexture(v.texture);
			v.texture = null;
			if (v.inner && v.innerTransform) v.inner.style.transform = "";
			host.removeAttribute("data-glass");
			s.views.delete(v);
			if (s.views.size === 0) {
				stop(s);
				// Give the drawing buffer back; the context itself is kept.
				s.canvas.width = s.canvas.height = 1;
				if (s.listening) {
					s.doc.removeEventListener("visibilitychange", s.onVisibility);
					s.doc.fonts?.removeEventListener?.("loadingdone", s.onFonts);
					unwatchDpr(s);
					s.listening = false;
				}
			}
		},
	};
	return view;
}
