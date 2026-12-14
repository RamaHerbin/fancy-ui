/**
 * smokedSweep: a page-turn transition. A band of smoked glass with a lit
 * leading edge sweeps across the viewport; while it covers the screen the
 * caller swaps the page (`onCovered`), then the band leaves the same way and
 * reveals the new page.
 *
 * Tone. `"night"` is smoked glass with an ivory rim; `"day"` the same slab
 * in daylight: pale frost, a dark hairline with a bright inner edge, the
 * colours laid in as tinted light. `"auto"` (default) picks from the page
 * background (`<body>`, then `<html>`), else the computed colour scheme.
 *
 * Rendering. A fixed, full-viewport canvas is appended to `document.body` for
 * the length of one sweep only (aria-hidden, no pointer events) and removed
 * afterwards. It draws through a small WebGL2 program of its own; the context
 * is created when the sweep starts and released when it ends (the canvas is
 * dropped and the context explicitly lost), so a page never holds a second
 * long-lived WebGL context next to the glass engine's. Without WebGL2, or
 * when its program fails to build, the same band is painted with Canvas 2D
 * (on a fresh canvas); without either, the timeline still
 * runs and `onCovered` is still called.
 *
 * Sweeps queue: a second call waits for the first to finish. An aborted
 * `signal` rejects with its reason (an `AbortError` by default) and removes
 * the band at once, or, for a queued sweep, rejects without waiting its turn;
 * `onCovered` is not called if the page was never covered. An abort does not
 * stop an `onCovered` already running: it should check the signal itself.
 *
 * Framework-free and SSR-safe: on the server it only awaits `onCovered`.
 */

import {
	SWEEP_BOW,
	SWEEP_FADE,
	SWEEP_HOLD,
	SWEEP_MARGIN,
	SWEEP_MAX_LAYERS,
	SWEEP_TILT,
	edgeAt,
	parseSweepColor,
	sweepColors,
	sweepDirection,
	sweepEdges,
	sweepPoint,
	sweepTiming,
	type SweepDirection,
	type SweepEdges,
	type SweepPhase,
} from "./smoked-sweep-core.js";

export interface SmokedSweepOptions {
	/** Which way the band travels. Default `"right"`. */
	direction?: SweepDirection;
	/**
	 * Up to four colours for the sheets of light that run ahead of the glass:
	 * house hue names (`cyan`, `blue`, `violet`, `magenta`, `green`, `amber`) or
	 * CSS colours. The first one also lights the leading edge. Default violet, blue.
	 */
	colors?: string[];
	/** Cover plus reveal, ms (240–8000). Default 1200. */
	duration?: number;
	/** Called once the page is hidden; swap the page here. A returned promise is awaited. */
	onCovered?: () => void | Promise<void>;
	/** Called on every phase change: covering, covered, revealing, idle. */
	onPhase?: (phase: SweepPhase) => void;
	/**
	 * Cancels the sweep: the band is removed and the promise rejects with the
	 * reason. A running `onCovered` is not stopped; check the signal in it.
	 */
	signal?: AbortSignal;
	/** Stacking order of the band. Default 2147483000. */
	zIndex?: number;
	/** Night glass, day glass, or picked from the page background. Default `"auto"`. */
	tone?: SweepTone;
}

/** Night glass, day glass, or picked from the page background. */
export type SweepTone = "auto" | "night" | "day";

/** The colours a sweep paints with, resolved to linear triples. */
type Rgb = [number, number, number];

interface Renderer {
	kind: "webgl2" | "2d";
	resize(width: number, height: number, dpr: number): void;
	draw(edges: SweepEdges, fade: number, time: number): void;
	dispose(): void;
}

interface Scene {
	direction: SweepDirection;
	colors: Rgb[];
	day: boolean;
}

const IVORY: Rgb = [0.949, 0.945, 0.925];
const SMOKE: Rgb = [0.063, 0.063, 0.078];
/** Day: pale cool frost, the dark outer hairline. */
const FROST: Rgb = [0.957, 0.959, 0.966];
const HAIR: Rgb = [0.075, 0.08, 0.105];
/** Highest device-pixel ratio drawn at. */
const MAX_DPR = 2;
const VIOLET: Rgb = parseSweepColor("violet")!;

// ---- colours ------------------------------------------------------------------------

/** House hues and hex/rgb() directly; other CSS colours through a 2D canvas, else violet. */
function resolveColor(doc: Document, c: string): Rgb {
	const direct = parseSweepColor(c);
	if (direct) return direct;
	try {
		const x = doc.createElement("canvas").getContext("2d");
		if (x) {
			x.fillStyle = "#000";
			x.fillStyle = c;
			const parsed = parseSweepColor(String(x.fillStyle));
			if (parsed) return parsed;
		}
	} catch {
		/* fall through */
	}
	return VIOLET;
}

/** A CSS colour in any syntax as sRGB 0..1, read back from a 1 px canvas. */
function pixelOf(doc: Document, c: string): Rgb | null {
	const direct = parseSweepColor(c);
	if (direct) return direct;
	try {
		const x = doc.createElement("canvas").getContext("2d", { willReadFrequently: true });
		if (!x) return null;
		x.fillStyle = c;
		x.fillRect(0, 0, 1, 1);
		const d = x.getImageData(0, 0, 1, 1).data;
		return [d[0]! / 255, d[1]! / 255, d[2]! / 255];
	} catch {
		return null;
	}
}

/** Day or night for the page under the sweep: its background, else its colour scheme. */
function pageIsLight(doc: Document, win: Window): boolean {
	for (const el of [doc.body, doc.documentElement]) {
		if (!el) continue;
		const bg = win.getComputedStyle(el).backgroundColor;
		const alpha = /^rgba\(.*[,/]\s*([\d.]+)\s*\)$/.exec(bg);
		if (!bg || bg === "transparent" || (alpha && Number(alpha[1]) < 0.5)) continue;
		const c = pixelOf(doc, bg);
		if (!c) continue;
		const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
		return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]) >= 0.26;
	}
	const scheme = win.getComputedStyle(doc.documentElement).getPropertyValue("color-scheme");
	if (/\bdark\b/.test(scheme) && !/\blight\b/.test(scheme)) return false;
	if (/\blight\b/.test(scheme) && !/\bdark\b/.test(scheme)) return true;
	try {
		return !win.matchMedia?.("(prefers-color-scheme: dark)").matches;
	} catch {
		return true;
	}
}

// ---- WebGL2 ------------------------------------------------------------------------

const VERTEX = /* glsl */ `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`;

const LAYERS = SWEEP_MAX_LAYERS + 1;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
#define L ${LAYERS}
uniform vec2 uRes;          // device px
uniform float uDpr;
uniform int uDir;           // 0 right, 1 left, 2 down, 3 up
uniform int uCount;         // light layers + the slab
uniform float uLead[L];
uniform float uTrail[L];
uniform vec3 uCol[L];
uniform float uFade;
uniform float uTime;
uniform float uDay;          // 1: day glass
out vec4 frag;

const float PI = 3.14159265;
const float TILT = ${SWEEP_TILT.toFixed(4)};
const float BOW = ${SWEEP_BOW.toFixed(4)};
const vec3 SMOKE = vec3(${SMOKE.join(", ")});
const vec3 IVORY = vec3(${IVORY.join(", ")});
const vec3 FROST = vec3(${FROST.join(", ")});
const vec3 HAIR = vec3(${HAIR.join(", ")});
const float RIM_W = 1.25;     // ivory edge line, css px
const float BEVEL = 30.0;     // thinner glass near an edge, css px
const float GLOW_NEAR = 42.0; // light trapped behind the edge, css px
const float GLOW_FAR = 220.0;

float hash(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

void main() {
	vec2 uv = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y);
	float s; float q; float span;
	if (uDir == 1) { s = 1.0 - uv.x; q = uv.y; span = uRes.x; }
	else if (uDir == 2) { s = uv.y; q = uv.x; span = uRes.y; }
	else if (uDir == 3) { s = 1.0 - uv.y; q = uv.x; span = uRes.y; }
	else { s = uv.x; q = uv.y; span = uRes.x; }
	span /= uDpr;                                  // css px per travel unit
	float off = TILT * (q - 0.5) + BOW * (sin(PI * q) - 2.0 / PI);
	float e = s - off;
	float px = 1.0 / uDpr;

	vec3 acc = vec3(0.0);
	float accA = 0.0;
	int lights = uCount - 1;
	for (int k = 0; k < L; k++) {
		if (k >= uCount) break;
		float dl = (uLead[k] - e) * span;   // css px behind the leading edge
		float dt = (e - uTrail[k]) * span;  // css px past the trailing edge
		float d = min(dl, dt);
		float a = clamp(d * uDpr + 0.5, 0.0, 1.0);
		if (a <= 0.0) continue;
		vec3 c;
		if (uDay > 0.5) {
			if (k < lights) {
				// A sheet of light, daylit: a pale tint of the hue, clearest at its edge.
				vec3 tint = mix(uCol[k], vec3(1.0), 0.3);
				c = mix(tint, vec3(1.0), 0.28 * exp(-dl / 6.0));
				c *= 0.86 + 0.14 * exp(-dl / 80.0);
			} else {
				// The slab in daylight: frost with a brighter upper side, fine grain,
				// the colours laid in as tinted light behind each edge, a bright
				// inner edge inside a dark hairline.
				c = FROST;
				c = mix(c, vec3(1.0), 0.4 * (1.0 - smoothstep(0.0, 0.42, q)));
				c += (hash(floor(gl_FragCoord.xy * 0.5) + floor(uTime)) - 0.5) * 0.012;
				vec3 front = mix(uCol[0], vec3(1.0), 0.3);
				vec3 back = mix(uCol[max(lights - 1, 0)], vec3(1.0), 0.3);
				if (lights > 0) {
					c = mix(c, front, 0.5 * exp(-dl / GLOW_NEAR) + 0.1 * exp(-dl / GLOW_FAR));
					c = mix(c, back, 0.38 * exp(-dt / GLOW_NEAR) + 0.07 * exp(-dt / GLOW_FAR));
				}
				float rim = 1.0 - smoothstep(RIM_W - px, RIM_W + px, d);
				float inner = exp(-pow((d - 2.6) / 1.1, 2.0)) * 0.8;
				c = mix(c, vec3(1.0), inner);
				c = mix(c, HAIR, rim * 0.55);
				a *= mix(0.9, 1.0, smoothstep(0.0, BEVEL, d));
			}
		} else if (k < lights) {
			// A sheet of light: brightest at its leading edge, deepening behind it.
			vec3 hue = uCol[k];
			c = hue * (0.3 + 0.7 * exp(-dl / 80.0));
			c += IVORY * 0.18 * exp(-dl / 6.0);
			c *= 0.92 + 0.08 * (1.0 - q);
		} else {
			// The slab: night glass. Smoke with a breath of white along its upper
			// side, fine grain, a bevel that lets the light beneath through, the
			// first colour trapped behind the leading edge, the last behind the
			// trailing one, and an ivory rim.
			c = SMOKE;
			c += 0.05 * (1.0 - smoothstep(0.0, 0.42, q));
			c *= 0.94 + 0.06 * smoothstep(0.0, 1.0, 1.0 - abs(q - 0.35));
			c += (hash(floor(gl_FragCoord.xy * 0.5) + floor(uTime)) - 0.5) * 0.018;
			vec3 front = uCol[0];
			vec3 back = uCol[max(lights - 1, 0)];
			if (lights > 0) {
				c += front * (0.55 * exp(-dl / GLOW_NEAR) + 0.12 * exp(-dl / GLOW_FAR));
				c += back * (0.42 * exp(-dt / GLOW_NEAR) + 0.08 * exp(-dt / GLOW_FAR));
			}
			c += IVORY * 0.09 * exp(-d / 9.0);
			float rim = 1.0 - smoothstep(RIM_W - px, RIM_W + px, d);
			float inner = exp(-pow((d - 5.0) / 1.4, 2.0)) * 0.08;
			c = mix(c, IVORY, rim * 0.9);
			c += IVORY * inner;
			a *= mix(0.84, 1.0, smoothstep(0.0, BEVEL, d));
		}
		acc = c * a + acc * (1.0 - a);
		accA = a + accA * (1.0 - a);
	}
	acc += (hash(gl_FragCoord.xy + uTime) - 0.5) * (1.5 / 255.0) * accA;
	frag = vec4(clamp(acc, 0.0, 1.0), clamp(accA, 0.0, 1.0)) * uFade;
}`;

const UNIFORMS = [
	"uRes",
	"uDpr",
	"uDir",
	"uCount",
	"uLead",
	"uTrail",
	"uCol",
	"uFade",
	"uTime",
	"uDay",
] as const;

function createGlRenderer(canvas: HTMLCanvasElement, scene: Scene): Renderer | null {
	let gl: WebGL2RenderingContext | null = null;
	try {
		gl = canvas.getContext("webgl2", {
			alpha: true,
			premultipliedAlpha: true,
			antialias: false,
			depth: false,
			stencil: false,
		}) as WebGL2RenderingContext | null;
	} catch {
		gl = null;
	}
	if (!gl) return null;
	const g = gl;
	const lose = () => g.getExtension("WEBGL_lose_context")?.loseContext();
	const shader = (type: number, source: string) => {
		const s = g.createShader(type);
		if (!s) return null;
		g.shaderSource(s, source);
		g.compileShader(s);
		if (!g.getShaderParameter(s, g.COMPILE_STATUS)) {
			g.deleteShader(s);
			return null;
		}
		return s;
	};
	const vs = shader(g.VERTEX_SHADER, VERTEX);
	const fs = shader(g.FRAGMENT_SHADER, FRAGMENT);
	const program = g.createProgram();
	if (!vs || !fs || !program) {
		lose();
		return null;
	}
	g.attachShader(program, vs);
	g.attachShader(program, fs);
	g.linkProgram(program);
	g.deleteShader(vs);
	g.deleteShader(fs);
	if (!g.getProgramParameter(program, g.LINK_STATUS)) {
		lose();
		return null;
	}
	const loc = Object.fromEntries(
		UNIFORMS.map((n) => [
			n,
			g.getUniformLocation(program, n) ?? g.getUniformLocation(program, `${n}[0]`),
		])
	) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
	const vao = g.createVertexArray();
	g.disable(g.BLEND);
	const dirIndex = { right: 0, left: 1, down: 2, up: 3 }[scene.direction];
	const lead = new Float32Array(LAYERS);
	const trail = new Float32Array(LAYERS);
	const cols = new Float32Array(LAYERS * 3);
	scene.colors.forEach((c, i) => cols.set(c, i * 3));
	let dpr = 1;

	return {
		kind: "webgl2",
		resize(width, height, ratio) {
			dpr = ratio;
			const w = Math.max(1, Math.round(width * ratio));
			const h = Math.max(1, Math.round(height * ratio));
			if (canvas.width !== w) canvas.width = w;
			if (canvas.height !== h) canvas.height = h;
		},
		draw(edges, fade, time) {
			if (g.isContextLost()) return;
			const count = Math.min(LAYERS, edges.lead.length);
			lead.fill(0);
			trail.fill(0);
			lead.set(edges.lead.slice(0, count));
			trail.set(edges.trail.slice(0, count));
			g.viewport(0, 0, canvas.width, canvas.height);
			g.useProgram(program);
			g.bindVertexArray(vao);
			g.uniform2f(loc.uRes, canvas.width, canvas.height);
			g.uniform1f(loc.uDpr, dpr);
			g.uniform1i(loc.uDir, dirIndex);
			g.uniform1i(loc.uCount, count);
			g.uniform1fv(loc.uLead, lead);
			g.uniform1fv(loc.uTrail, trail);
			g.uniform3fv(loc.uCol, cols);
			g.uniform1f(loc.uFade, fade);
			g.uniform1f(loc.uTime, time % 1000);
			g.uniform1f(loc.uDay, scene.day ? 1 : 0);
			g.drawArrays(g.TRIANGLES, 0, 3);
		},
		dispose() {
			g.deleteProgram(program);
			if (vao) g.deleteVertexArray(vao);
			lose();
			canvas.width = canvas.height = 1;
		},
	};
}

// ---- Canvas 2D fallback ----------------------------------------------------------------

const css = (c: Rgb, a = 1) =>
	`rgb(${c.map((v) => Math.round(v * 255)).join(" ")} / ${a.toFixed(3)})`;

function create2dRenderer(canvas: HTMLCanvasElement, scene: Scene): Renderer | null {
	let x: CanvasRenderingContext2D | null = null;
	try {
		x = canvas.getContext("2d");
	} catch {
		x = null;
	}
	if (!x) return null;
	const ctx = x;
	let w = 1;
	let h = 1;
	let dpr = 1;
	const dir = scene.direction;
	const pt = (s: number, q: number) => sweepPoint(dir, s, q, w, h);
	const span = () => (dir === "left" || dir === "right" ? w : h);
	/** The band between two edges, as a polygon following the slant and the bow. */
	const band = (lead: number, trail: number) => {
		ctx.beginPath();
		const steps = 12;
		for (let i = 0; i <= steps; i++) ctx.lineTo(...pt(edgeAt(lead, i / steps), i / steps));
		for (let i = steps; i >= 0; i--) ctx.lineTo(...pt(edgeAt(trail, i / steps), i / steps));
		ctx.closePath();
	};
	const edgeLine = (e: number) => {
		ctx.beginPath();
		const steps = 12;
		for (let i = 0; i <= steps; i++) ctx.lineTo(...pt(edgeAt(e, i / steps), i / steps));
	};
	/** A gradient running back from an edge into the band, along the travel axis. */
	const fromEdge = (e: number, reach: number, inward: number) => {
		const [ax, ay] = pt(e, 0.5);
		const [bx, by] = pt(e + (inward * reach) / span(), 0.5);
		return ctx.createLinearGradient(ax, ay, bx, by);
	};

	return {
		kind: "2d",
		resize(width, height, ratio) {
			w = width;
			h = height;
			dpr = ratio;
			canvas.width = Math.max(1, Math.round(width * ratio));
			canvas.height = Math.max(1, Math.round(height * ratio));
		},
		draw(edges, fade) {
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, w, h);
			ctx.globalAlpha = fade;
			const n = edges.lead.length - 1;
			for (let k = 0; k <= n; k++) {
				const lead = edges.lead[k]!;
				const trail = edges.trail[k]!;
				if (lead <= trail) continue;
				band(lead, trail);
				if (k < n) {
					const hue = scene.colors[k] ?? VIOLET;
					const g = fromEdge(lead, 140, -1);
					const tint = scene.day ? (hue.map((v) => v * 0.7 + 0.3) as Rgb) : hue;
					g.addColorStop(0, css(tint));
					g.addColorStop(1, css(tint.map((v) => v * (scene.day ? 0.86 : 0.55)) as Rgb));
					ctx.fillStyle = g;
					ctx.fill();
					continue;
				}
				ctx.fillStyle = css(scene.day ? FROST : SMOKE);
				ctx.fill();
				ctx.save();
				ctx.clip();
				if (n > 0) {
					const front = scene.colors[0] ?? VIOLET;
					const back = scene.colors[n - 1] ?? front;
					const gf = fromEdge(lead, 220, -1);
					gf.addColorStop(0, css(front, 0.6));
					gf.addColorStop(0.2, css(front, 0.16));
					gf.addColorStop(1, css(front, 0));
					ctx.fillStyle = gf;
					ctx.fillRect(0, 0, w, h);
					const gb = fromEdge(trail, 220, 1);
					gb.addColorStop(0, css(back, 0.45));
					gb.addColorStop(0.2, css(back, 0.1));
					gb.addColorStop(1, css(back, 0));
					ctx.fillStyle = gb;
					ctx.fillRect(0, 0, w, h);
				}
				ctx.restore();
				ctx.strokeStyle = scene.day ? css(HAIR, 0.55) : css(IVORY, 0.9);
				ctx.lineWidth = 1.5;
				for (const e of [lead, trail]) {
					if (e > -SWEEP_MARGIN && e < 1 + SWEEP_MARGIN) {
						edgeLine(e);
						ctx.stroke();
					}
				}
			}
			ctx.globalAlpha = 1;
		},
		dispose() {
			canvas.width = canvas.height = 1;
		},
	};
}

// ---- the sweep -----------------------------------------------------------------------------

function abortError(signal: AbortSignal): unknown {
	if (signal.reason !== undefined) return signal.reason;
	return typeof DOMException === "function"
		? new DOMException("The sweep was aborted.", "AbortError")
		: Object.assign(new Error("The sweep was aborted."), { name: "AbortError" });
}

function reducedMotion(win: Window): boolean {
	try {
		return win.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
	} catch {
		return false;
	}
}

/** One sweep at a time per document: later calls wait their turn. */
const queues = new WeakMap<Document, Promise<unknown>>();

/**
 * Sweep a band of smoked glass across the viewport. Resolves once the new
 * page is fully revealed; rejects only when `signal` aborts (or `onCovered`
 * throws, after the band has left).
 */
export function smokedSweep(options: SmokedSweepOptions = {}): Promise<void> {
	if (typeof document === "undefined") {
		return Promise.resolve().then(() => options.onCovered?.());
	}
	const doc = document;
	const before = queues.get(doc) ?? Promise.resolve();
	const signal = options.signal;
	// A queued sweep that is aborted rejects at once instead of waiting its turn.
	const turn = signal
		? new Promise<void>((resolve, reject) => {
				if (signal.aborted) return reject(abortError(signal));
				const onAbort = () => reject(abortError(signal));
				signal.addEventListener("abort", onAbort, { once: true });
				void before.then(() => {
					signal.removeEventListener("abort", onAbort);
					resolve();
				});
			})
		: before;
	const run = turn.then(() => play(doc, options));
	// The next sweep still waits for the one ahead, even when this one left early.
	queues.set(doc, Promise.all([before, run.catch(() => {})]));
	return run;
}

async function play(doc: Document, o: SmokedSweepOptions): Promise<void> {
	const signal = o.signal;
	if (signal?.aborted) throw abortError(signal);
	const win = doc.defaultView;
	if (!win || !doc.body) {
		await o.onCovered?.();
		return;
	}
	const reduced = reducedMotion(win);
	const timing = sweepTiming(o.duration);
	const colors = sweepColors(o.colors).map((c) => resolveColor(doc, c));
	const day = o.tone === "day" || (o.tone !== "night" && pageIsLight(doc, win));
	const scene: Scene = { direction: sweepDirection(o.direction), colors, day };
	const lights = colors.length;

	let canvas = doc.createElement("canvas");
	canvas.setAttribute("aria-hidden", "true");
	canvas.setAttribute("data-smoked-sweep", "");
	canvas.style.cssText = [
		"position:fixed",
		"inset:0",
		"width:100%",
		"height:100%",
		"display:block",
		"pointer-events:none",
		"contain:strict",
		`z-index:${Number.isFinite(o.zIndex) ? Math.round(o.zIndex as number) : 2147483000}`,
	].join(";");
	doc.body.appendChild(canvas);
	let renderer = createGlRenderer(canvas, scene);
	if (!renderer) {
		// A canvas that has given out a WebGL2 context (whose shaders then failed)
		// never gives a 2D one: paint the fallback on a fresh copy.
		const fresh = canvas.cloneNode(false) as HTMLCanvasElement;
		canvas.replaceWith(fresh);
		canvas = fresh;
		renderer = create2dRenderer(canvas, scene);
	}
	canvas.setAttribute("data-renderer", renderer?.kind ?? "none");

	const size = () => {
		const w = win.innerWidth || doc.documentElement.clientWidth || 1;
		const h = win.innerHeight || doc.documentElement.clientHeight || 1;
		renderer?.resize(w, h, Math.min(win.devicePixelRatio || 1, MAX_DPR));
	};
	size();
	win.addEventListener("resize", size);

	let phase: SweepPhase = "idle";
	let edges = sweepEdges("idle", 0, lights);
	let fade = reduced ? 0 : 1;
	const start = win.performance.now();
	const paint = () => renderer?.draw(edges, fade, (win.performance.now() - start) / 1000);
	const setPhase = (p: SweepPhase) => {
		phase = p;
		canvas.setAttribute("data-state", p);
		o.onPhase?.(p);
	};

	let abortReject: ((e: unknown) => void) | null = null;
	const aborted = new Promise<never>((_, reject) => {
		abortReject = reject;
	});
	aborted.catch(() => {});
	const onAbort = () => abortReject?.(abortError(signal!));
	signal?.addEventListener("abort", onAbort, { once: true });

	/** Run `update(t)` over `ms`, t from 0 to 1. A hidden tab jumps to the end. */
	const animate = (ms: number, update: (t: number) => void) =>
		new Promise<void>((resolve) => {
			let raf = 0;
			const t0 = win.performance.now();
			const finish = () => {
				win.cancelAnimationFrame(raf);
				doc.removeEventListener("visibilitychange", onHidden);
				signal?.removeEventListener("abort", finish);
				update(1);
				paint();
				resolve();
			};
			const onHidden = () => {
				if (doc.hidden) finish();
			};
			// Read the clock here: a frame's own timestamp may come from another origin.
			const tick = () => {
				const t = ms > 0 ? (win.performance.now() - t0) / ms : 1;
				if (t >= 1 || signal?.aborted) return finish();
				update(Math.max(0, t));
				paint();
				raf = win.requestAnimationFrame(tick);
			};
			if (doc.hidden || ms <= 0) return finish();
			doc.addEventListener("visibilitychange", onHidden);
			signal?.addEventListener("abort", finish, { once: true });
			update(0);
			paint();
			raf = win.requestAnimationFrame(tick);
		});

	const cleanup = () => {
		win.removeEventListener("resize", size);
		signal?.removeEventListener("abort", onAbort);
		renderer?.dispose();
		canvas.remove();
	};

	try {
		setPhase("covering");
		await Promise.race([
			reduced
				? animate(SWEEP_FADE, (t) => {
						edges = sweepEdges("covered", 1, lights);
						fade = t;
					})
				: animate(timing.cover, (t) => {
						edges = sweepEdges("covering", t, lights);
					}),
			aborted,
		]);
		if (signal?.aborted) throw abortError(signal);
		edges = sweepEdges("covered", 1, lights);
		fade = 1;
		paint();
		setPhase("covered");
		const held = new Promise((r) => win.setTimeout(r, SWEEP_HOLD));
		let swapError: unknown = null;
		try {
			await Promise.race([Promise.all([o.onCovered?.(), held]), aborted]);
		} catch (e) {
			if (signal?.aborted) throw e;
			swapError = e;
		}
		setPhase("revealing");
		await Promise.race([
			reduced
				? animate(SWEEP_FADE, (t) => {
						fade = 1 - t;
					})
				: animate(timing.reveal, (t) => {
						edges = sweepEdges("revealing", t, lights);
					}),
			aborted,
		]);
		if (signal?.aborted) throw abortError(signal);
		if (swapError) throw swapError;
	} finally {
		cleanup();
		if (phase !== "idle") setPhase("idle");
	}
}

export type { SweepDirection, SweepPhase } from "./smoked-sweep-core.js";
