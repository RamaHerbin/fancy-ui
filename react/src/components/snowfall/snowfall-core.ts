/**
 * Snowfall engine: falling flakes spread in depth, drawn by WebGL as point
 * sprites in a single draw call.
 *
 * Framework-free and shared byte-for-byte by the Svelte, React and Vue
 * wrappers (see shared-cores.json). Nothing here touches the DOM at import
 * time; `createSnowfall` is the only entry that needs a browser.
 *
 * Every flake is one point. Its starting place, depth and personality (sway,
 * twinkle, size) are written into one vertex buffer when the engine starts or
 * the seed changes, and never again. All motion is a closed-form function of
 * time evaluated in the vertex shader, so a frame costs the CPU a handful of
 * uniforms and one `drawArrays`.
 *
 * Depth works like a camera with a shallow focus set far away. Far flakes are
 * small, sharp, slow and dim; near flakes are large and fall fast, and being
 * out of focus they spread into soft discs whose edge is a little brighter than
 * their middle, as a real lens draws them. A disc that spreads its light over a
 * larger area is fainter per pixel, so near flakes stay quiet.
 */

export interface SnowfallElements {
	canvas: HTMLCanvasElement;
}

/**
 * How the flakes meet the page. `glow` lightens what is behind (right for pale
 * flakes on a dark page); `normal` lays the flake over it like paint (right for
 * dark flakes on a light page); `auto` picks from the brightness of `color`.
 */
export type SnowfallBlend = "auto" | "glow" | "normal";

export interface SnowfallLiveOptions {
	/** Flakes per 100 000 CSS px² of canvas. Capped at `MAX_FLAKES` in total. */
	density?: number;
	/** Time multiplier for every motion. 0 holds the flakes in place. */
	speed?: number;
	/** Horizontal drift, -1 (to the left) to 1 (to the right). */
	wind?: number;
	/** 0 puts every flake at the same distance; 1 spreads them from far to near. */
	depth?: number;
	/** Multiplier on every flake's size. */
	size?: number;
	/** Flake colour, `#rgb` or `#rrggbb`. */
	color?: string;
	/** Soft halo around the sharp flakes, 0 to 1. */
	glow?: number;
	/** How the flakes meet the page. */
	blend?: SnowfallBlend;
	/** Same seed, same flakes. */
	seed?: number;
	/** Hold time still without tearing anything down. */
	paused?: boolean;
	/** Draw one still frame and run no loop. */
	reducedMotion?: boolean;
}

export interface SnowfallInitOptions extends SnowfallLiveOptions {
	/**
	 * Lose the WebGL context on destroy. Leave on unless the same canvas element
	 * is handed to a second engine afterwards (a context cannot be un-lost).
	 */
	releaseContext?: boolean;
}

export interface SnowfallEngine {
	setOptions(options: SnowfallLiveOptions): void;
	/** Seconds of snow time elapsed, for tests and for wrappers that persist it. */
	getTime(): number;
	destroy(): void;
}

export const SNOWFALL_DEFAULTS = {
	density: 45,
	speed: 1,
	wind: 0.15,
	depth: 0.8,
	size: 1,
	color: "#f4f7ff",
	glow: 0.5,
	blend: "auto",
	seed: 1,
} as const;

/** Hard ceiling on flakes, whatever the density and the canvas size. */
export const MAX_FLAKES = 1600;
/** Device pixel ratio above this is not worth its fill cost for a soft effect. */
export const MAX_PIXEL_RATIO = 2;
/** Longest step the clock takes, so a background tab does not teleport the snow. */
export const MAX_STEP = 1 / 20;
/** Sideways speed at `wind: 1`, in CSS px per second, for a flake at middle depth. */
export const WIND_SPEED = 70;
/** Floats per flake in the vertex buffer. */
export const FLOATS_PER_FLAKE = 8;

/** Local PRNG so the same seed gives the same flakes in every framework. */
export function mulberry32(seed: number): () => number {
	let a = Math.floor(seed) >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Parse `#rgb` / `#rrggbb` to 0..1 components; anything else gives the fallback. */
export function parseHexColor(
	value: string | undefined,
	fallback: readonly [number, number, number]
): [number, number, number] {
	if (!value) return [fallback[0], fallback[1], fallback[2]];
	const hex = value.trim().replace(/^#/, "");
	const full =
		hex.length === 3
			? hex
					.split("")
					.map((c) => c + c)
					.join("")
			: hex;
	if (!/^[0-9a-fA-F]{6}$/.test(full)) return [fallback[0], fallback[1], fallback[2]];
	const n = Number.parseInt(full, 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * `glow` or `normal` for a requested blend and a flake colour. Lightening only
 * shows on something darker than the flake, so a dark flake under `auto` is
 * painted over the page instead.
 */
export function resolveBlend(
	blend: SnowfallBlend | undefined,
	rgb: readonly [number, number, number]
): "glow" | "normal" {
	if (blend === "glow" || blend === "normal") return blend;
	const luma = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
	return luma >= 0.5 ? "glow" : "normal";
}

/** Flakes to draw for a canvas of `width` × `height` CSS px. */
export function flakeCount(density: number, width: number, height: number): number {
	if (!Number.isFinite(density) || density <= 0) return 0;
	const area = Math.max(0, width) * Math.max(0, height);
	return Math.min(MAX_FLAKES, Math.round((density * area) / 100_000));
}

/**
 * The vertex buffer for `MAX_FLAKES` flakes, `FLOATS_PER_FLAKE` floats each:
 * x, y (0..1 of the wrapped field), depth (0 far, 1 near), rank, then phase,
 * sway rate, sway reach (0..1) and twinkle rate.
 *
 * Sorted far to near so `normal` blending paints near flakes over far ones.
 * `rank` is a shuffled 0..MAX_FLAKES-1: the shader keeps a flake only when its
 * rank is below the wanted count, so any count is an even sample across depth
 * and a density change never needs a new buffer.
 */
export function buildFlakes(seed: number): Float32Array {
	const random = mulberry32(seed);
	const ranks = Array.from({ length: MAX_FLAKES }, (_, i) => i);
	for (let i = ranks.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		const swap = ranks[i]!;
		ranks[i] = ranks[j]!;
		ranks[j] = swap;
	}
	const flakes: number[][] = [];
	for (let i = 0; i < MAX_FLAKES; i++) {
		// Far flakes outnumber near ones, as in a real volume seen through a lens.
		const depth = Math.pow(random(), 2.4);
		flakes.push([
			random(),
			random(),
			depth,
			ranks[i]!,
			random(),
			0.35 + random() * 0.9,
			0.3 + random() * 0.7,
			0.6 + random() * 2.2,
		]);
	}
	flakes.sort((a, b) => a[2]! - b[2]!);
	const data = new Float32Array(MAX_FLAKES * FLOATS_PER_FLAKE);
	flakes.forEach((flake, i) => data.set(flake, i * FLOATS_PER_FLAKE));
	return data;
}

/** Static CSS stand-in: a few soft dots, shown on the server and without WebGL. */
export function fallbackBackground(color: string): string {
	const dot = (x: number, y: number, r: number) =>
		`radial-gradient(circle at ${x}% ${y}%, ${color} 0, transparent ${r}px)`;
	return [
		dot(12, 18, 2),
		dot(31, 64, 3),
		dot(47, 29, 1.5),
		dot(63, 81, 2.5),
		dot(78, 42, 2),
		dot(91, 12, 1.5),
		dot(22, 88, 1.5),
		dot(55, 55, 4),
	].join(", ");
}

export const VERTEX_SHADER = `
precision highp float;

attribute vec4 aPlace;
attribute vec4 aTraits;

uniform vec2 uView;
uniform float uPixelRatio;
uniform float uMaxPoint;
uniform float uTime;
uniform float uDrift;
uniform float uGust;
uniform float uCount;
uniform float uDepth;
uniform float uSize;
uniform float uGlow;

varying float vAlpha;
varying float vBlur;
varying float vCore;

const float TAU = 6.2831853;

// Gusts as a displacement, never a speed, so the wind can never snap: three
// slow incommensurate waves, felt a moment later lower down the screen.
float gust(float t) {
	return sin(t * 0.13) * 1.3 + sin(t * 0.29 + 1.7) * 0.7 + sin(t * 0.071 + 4.1) * 1.6;
}

void main() {
	if (aPlace.w >= uCount) {
		// Not part of this density: park it outside the clip volume.
		gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
		gl_PointSize = 1.0;
		vAlpha = 0.0;
		vBlur = 0.0;
		vCore = 1.0;
		return;
	}
	float z = mix(0.42, aPlace.z, uDepth);
	float near = pow(z, 3.0);
	float phase = aTraits.x * TAU;
	float jitter = 0.7 + 0.6 * fract(aTraits.x * 7.13);

	float core = mix(1.7, 58.0, near) * uSize * jitter;
	// Out of focus from a little past the middle; the far field stays sharp.
	float blur = smoothstep(0.4, 0.92, z);
	// The halo only belongs to sharp flakes; a disc is already soft.
	float pad = 1.0 + uGlow * 4.0 * (1.0 - blur);
	float sprite = core * pad;

	// The field wraps with a margin wider than the largest sprite, so a flake
	// leaves the canvas entirely before it comes back on the other side.
	float margin = 24.0 + 44.0 * uSize;
	vec2 field = uView + 2.0 * margin;

	float fall = mix(13.0, 64.0, z) * (0.85 + 0.3 * fract(aTraits.x * 3.7));
	float y = mod(aPlace.y * field.y + uTime * fall, field.y) - margin;

	float parallax = mix(0.35, 1.35, z);
	float sway = sin(uTime * aTraits.y + phase) * mix(3.0, 26.0, near) * aTraits.z;
	float wind = (uDrift + gust(uTime - y / 500.0) * uGust) * parallax;
	float x = mod(aPlace.x * field.x + wind + sway, field.x) - margin;

	gl_Position = vec4(x / uView.x * 2.0 - 1.0, 1.0 - y / uView.y * 2.0, 0.0, 1.0);
	// The hardware caps point size; the shape is drawn in sprite units, so a
	// capped sprite only shrinks, it never clips.
	gl_PointSize = min(sprite * uPixelRatio, uMaxPoint);

	float twinkle = 1.0 + (1.0 - blur) * 0.32 * sin(uTime * aTraits.w * 2.0 + phase * 3.0);
	// Light per pixel falls as the disc spreads; the far field fades into the distance.
	float bright = mix(0.95, 0.15, blur) * mix(0.5, 1.0, smoothstep(0.0, 0.3, z));
	vAlpha = bright * twinkle;
	vBlur = blur;
	vCore = 1.0 / pad;
}
`;

export const FRAGMENT_SHADER = `
precision highp float;

uniform vec3 uColor;
uniform float uGlow;

varying float vAlpha;
varying float vBlur;
varying float vCore;

void main() {
	vec2 p = gl_PointCoord * 2.0 - 1.0;
	float r = length(p);
	if (r > 1.0) discard;
	float rc = r / vCore;

	// In focus a small bright dot; drifting out of focus it widens into a soft
	// blob before it settles into a disc.
	float sharp = exp(-rc * rc * mix(3.0, 1.4, smoothstep(0.0, 0.5, vBlur)));
	// Out of focus: a flat disc, soft at the edge, its rim a touch brighter.
	float edge = mix(0.4, 0.2, vBlur);
	float disc = 1.0 - smoothstep(1.0 - edge, 1.0, rc);
	float rim = smoothstep(0.55, 0.9, rc) * disc;
	float bokeh = disc * (0.78 + 0.32 * rim);
	float shape = mix(sharp, bokeh, smoothstep(0.35, 0.85, vBlur));

	float halo = exp(-r * r * 5.0) * (1.0 - smoothstep(0.7, 1.0, r)) * uGlow * 0.32 * (1.0 - vBlur);

	float a = clamp((shape + halo) * vAlpha, 0.0, 1.0);
	gl_FragColor = vec4(uColor * a, a);
}
`;

const UNIFORMS = [
	"uView",
	"uPixelRatio",
	"uMaxPoint",
	"uTime",
	"uDrift",
	"uGust",
	"uCount",
	"uDepth",
	"uSize",
	"uGlow",
	"uColor",
] as const;

type UniformName = (typeof UNIFORMS)[number];

interface Resources {
	program: WebGLProgram;
	buffer: WebGLBuffer | null;
	uniforms: Record<UniformName, WebGLUniformLocation | null>;
	maxPoint: number;
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
	const shader = gl.createShader(type);
	if (!shader) return null;
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		gl.deleteShader(shader);
		return null;
	}
	return shader;
}

/** Program, buffer and uniform locations; `null` if anything fails, with nothing left behind. */
function setup(gl: WebGLRenderingContext, seed: number): Resources | null {
	const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
	const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
	const program = gl.createProgram();
	if (!vertex || !fragment || !program) {
		if (vertex) gl.deleteShader(vertex);
		if (fragment) gl.deleteShader(fragment);
		if (program) gl.deleteProgram(program);
		return null;
	}
	gl.attachShader(program, vertex);
	gl.attachShader(program, fragment);
	gl.bindAttribLocation(program, 0, "aPlace");
	gl.bindAttribLocation(program, 1, "aTraits");
	gl.linkProgram(program);
	// Linked or not, the program keeps what it needs; the shader objects can go.
	gl.deleteShader(vertex);
	gl.deleteShader(fragment);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		gl.deleteProgram(program);
		return null;
	}
	gl.useProgram(program);

	const buffer = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
	gl.bufferData(gl.ARRAY_BUFFER, buildFlakes(seed), gl.STATIC_DRAW);
	const stride = FLOATS_PER_FLAKE * 4;
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 4, gl.FLOAT, false, stride, 0);
	gl.enableVertexAttribArray(1);
	gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 16);

	const uniforms = {} as Record<UniformName, WebGLUniformLocation | null>;
	for (const name of UNIFORMS) uniforms[name] = gl.getUniformLocation(program, name);

	let maxPoint = 64;
	const range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as ArrayLike<number> | null;
	if (range && typeof range[1] === "number" && range[1] >= 1) maxPoint = range[1];

	gl.disable(gl.DEPTH_TEST);
	gl.enable(gl.BLEND);
	gl.clearColor(0, 0, 0, 0);
	return { program, buffer, uniforms, maxPoint };
}

/**
 * Start the snow on `canvas`. Returns `null` when WebGL is unavailable or the
 * shaders do not compile, so a wrapper can leave its fallback showing.
 */
export function createSnowfall(
	elements: SnowfallElements,
	options: SnowfallInitOptions = {}
): SnowfallEngine | null {
	const { canvas } = elements;
	const releaseContext = options.releaseContext ?? true;

	let gl: WebGLRenderingContext | null = null;
	try {
		gl = canvas.getContext("webgl", {
			alpha: true,
			premultipliedAlpha: true,
			antialias: false,
			depth: false,
			powerPreference: "low-power",
		}) as WebGLRenderingContext | null;
	} catch {
		gl = null;
	}
	if (!gl) return null;
	const context = gl;

	const live: Required<SnowfallLiveOptions> = {
		density: options.density ?? SNOWFALL_DEFAULTS.density,
		speed: options.speed ?? SNOWFALL_DEFAULTS.speed,
		wind: options.wind ?? SNOWFALL_DEFAULTS.wind,
		depth: options.depth ?? SNOWFALL_DEFAULTS.depth,
		size: options.size ?? SNOWFALL_DEFAULTS.size,
		color: options.color ?? SNOWFALL_DEFAULTS.color,
		glow: options.glow ?? SNOWFALL_DEFAULTS.glow,
		blend: options.blend ?? SNOWFALL_DEFAULTS.blend,
		seed: options.seed ?? SNOWFALL_DEFAULTS.seed,
		paused: options.paused ?? false,
		reducedMotion: options.reducedMotion ?? false,
	};

	let gpu = setup(context, live.seed);
	if (!gpu) return null;

	let destroyed = false;
	let contextLost = false;
	let frame = 0;
	let last = 0;
	let inView = true;
	let pageVisible = typeof document === "undefined" || !document.hidden;
	// Snow time and the wind's travel are integrated here, not derived from the
	// wall clock, so changing `speed` or `wind` bends the motion instead of jumping it.
	let time = 0;
	let drift = 0;

	function resize(): void {
		const ratio = Math.min(
			(typeof window !== "undefined" && window.devicePixelRatio) || 1,
			MAX_PIXEL_RATIO
		);
		const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
		const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
		if (canvas.width === width && canvas.height === height) return;
		canvas.width = width;
		canvas.height = height;
	}

	function clamp01(value: number): number {
		return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
	}

	let pageBlend: "glow" | "normal" | null = null;

	function draw(): void {
		if (destroyed || contextLost || !gpu) return;
		resize();
		const u = gpu.uniforms;
		const cssWidth = Math.max(1, canvas.clientWidth);
		const cssHeight = Math.max(1, canvas.clientHeight);
		const rgb = parseHexColor(live.color, [0.957, 0.969, 1]);
		const wind = Math.max(-1, Math.min(1, Number.isFinite(live.wind) ? live.wind : 0));
		const mode = resolveBlend(live.blend, rgb);
		if (mode !== pageBlend) {
			// The framebuffer blend only covers flake over flake; the canvas itself
			// has to screen onto the page for `glow` to stay lightening-only there.
			pageBlend = mode;
			canvas.style.mixBlendMode = mode === "glow" ? "screen" : "";
		}
		if (mode === "glow") {
			// Screen: lightens like light does, and overlapping flakes never clip to a flat white.
			context.blendFuncSeparate(
				context.ONE,
				context.ONE_MINUS_SRC_COLOR,
				context.ONE,
				context.ONE_MINUS_SRC_ALPHA
			);
		} else {
			context.blendFunc(context.ONE, context.ONE_MINUS_SRC_ALPHA);
		}
		context.viewport(0, 0, canvas.width, canvas.height);
		context.clear(context.COLOR_BUFFER_BIT);
		context.uniform2f(u.uView, cssWidth, cssHeight);
		context.uniform1f(u.uPixelRatio, canvas.width / cssWidth);
		context.uniform1f(u.uMaxPoint, gpu.maxPoint);
		context.uniform1f(u.uTime, time);
		context.uniform1f(u.uDrift, drift);
		context.uniform1f(u.uGust, 14 + 26 * Math.abs(wind));
		context.uniform1f(u.uCount, flakeCount(live.density, cssWidth, cssHeight));
		context.uniform1f(u.uDepth, clamp01(live.depth));
		context.uniform1f(u.uSize, Math.max(0, Number.isFinite(live.size) ? live.size : 1));
		context.uniform1f(u.uGlow, clamp01(live.glow));
		context.uniform3f(u.uColor, rgb[0], rgb[1], rgb[2]);
		context.drawArrays(context.POINTS, 0, MAX_FLAKES);
	}

	function moving(): boolean {
		return !live.paused && !live.reducedMotion;
	}

	function shouldRun(): boolean {
		return !destroyed && !contextLost && inView && pageVisible && moving();
	}

	function tick(now: number): void {
		frame = 0;
		if (destroyed) return;
		const dt = last === 0 ? 0 : Math.min(Math.max((now - last) / 1000, 0), MAX_STEP);
		last = now;
		if (moving()) {
			const rate = Number.isFinite(live.speed) ? Math.max(0, live.speed) : 0;
			const wind = Math.max(-1, Math.min(1, Number.isFinite(live.wind) ? live.wind : 0));
			time += dt * rate;
			drift += dt * rate * wind * WIND_SPEED;
		}
		draw();
		if (shouldRun()) frame = requestAnimationFrame(tick);
		else last = 0;
	}

	/** Paint now, and keep the loop alive while the snow is moving. */
	function wake(): void {
		if (destroyed || frame !== 0) return;
		if (shouldRun()) {
			last = 0;
			frame = requestAnimationFrame(tick);
		} else {
			draw();
		}
	}

	function releaseGpu(): void {
		if (!gpu) return;
		context.deleteBuffer(gpu.buffer);
		context.deleteProgram(gpu.program);
		gpu = null;
	}

	function onVisibility(): void {
		pageVisible = !document.hidden;
		wake();
	}

	function onContextLost(event: Event): void {
		event.preventDefault();
		contextLost = true;
		if (frame !== 0) cancelAnimationFrame(frame);
		frame = 0;
		// The objects died with the context; forget them without deleting.
		gpu = null;
	}

	function onContextRestored(): void {
		if (destroyed) return;
		contextLost = false;
		gpu = setup(context, live.seed);
		if (gpu) wake();
	}

	canvas.addEventListener("webglcontextlost", onContextLost, false);
	canvas.addEventListener("webglcontextrestored", onContextRestored, false);
	if (typeof document !== "undefined") {
		document.addEventListener("visibilitychange", onVisibility);
	}

	let resizeObserver: ResizeObserver | null = null;
	if (typeof ResizeObserver !== "undefined") {
		resizeObserver = new ResizeObserver(() => wake());
		resizeObserver.observe(canvas);
	}

	let intersectionObserver: IntersectionObserver | null = null;
	if (typeof IntersectionObserver !== "undefined") {
		intersectionObserver = new IntersectionObserver((entries) => {
			for (const entry of entries) inView = entry.isIntersecting;
			wake();
		});
		intersectionObserver.observe(canvas);
	}

	wake();

	return {
		setOptions(next) {
			if (destroyed) return;
			if (next.density !== undefined) live.density = next.density;
			if (next.speed !== undefined) live.speed = next.speed;
			if (next.wind !== undefined) live.wind = next.wind;
			if (next.depth !== undefined) live.depth = next.depth;
			if (next.size !== undefined) live.size = next.size;
			if (next.color !== undefined) live.color = next.color;
			if (next.glow !== undefined) live.glow = next.glow;
			if (next.blend !== undefined) live.blend = next.blend;
			if (next.paused !== undefined) live.paused = next.paused;
			if (next.reducedMotion !== undefined) live.reducedMotion = next.reducedMotion;
			if (next.seed !== undefined && next.seed !== live.seed) {
				live.seed = next.seed;
				if (gpu && !contextLost) {
					context.bindBuffer(context.ARRAY_BUFFER, gpu.buffer);
					context.bufferData(context.ARRAY_BUFFER, buildFlakes(live.seed), context.STATIC_DRAW);
				}
			}
			if (frame === 0) wake();
		},
		getTime() {
			return time;
		},
		destroy() {
			if (destroyed) return;
			destroyed = true;
			if (frame !== 0) cancelAnimationFrame(frame);
			frame = 0;
			canvas.removeEventListener("webglcontextlost", onContextLost, false);
			canvas.removeEventListener("webglcontextrestored", onContextRestored, false);
			if (typeof document !== "undefined") {
				document.removeEventListener("visibilitychange", onVisibility);
			}
			resizeObserver?.disconnect();
			intersectionObserver?.disconnect();
			canvas.style.mixBlendMode = "";
			if (!contextLost) releaseGpu();
			if (releaseContext) context.getExtension("WEBGL_lose_context")?.loseContext();
		},
	};
}
