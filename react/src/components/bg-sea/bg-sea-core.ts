/**
 * BgSea engine: a field of small waves seen from a low, zoomed-in camera at
 * dusk, drawn by WebGL2 in two full-screen passes.
 *
 * Framework-free. Nothing here touches the DOM at import time; `createBgSea`
 * is the only entry that needs a browser.
 *
 * Pass 1 (the sea) runs at an internal resolution set by `quality`. Every pixel
 * casts a ray from the camera to a flat water plane, sums a fixed set of
 * directional waves there (two crossing trains, so crests meet in lens-shaped
 * cells instead of parallel stripes), and lights the result by what the
 * surface reflects: a warm glow low on the sky, a cold sheen on the shoulders
 * that face away, and long, thin glints scattered along the crests. The glint
 * energy goes to the alpha channel.
 *
 * Pass 2 (the composite) upscales to the canvas and adds a coral halo built
 * from the mip chain of that alpha channel, so every glint blooms a little and
 * the lit faces never do.
 *
 * Everything is a closed-form function of (seed, time), so the same seed and
 * the same time give the same picture on every machine.
 */

export interface BgSeaElements {
	canvas: HTMLCanvasElement;
}

/** The four colours of the scene, `#rgb` or `#rrggbb`. */
export interface BgSeaPalette {
	/** Cold sheen on the wave shoulders that face away. The deepest troughs stay black. */
	trough: string;
	/** Colour of the lit wave faces. */
	face: string;
	/** Warm accent, strongest toward the top right of the frame. */
	accent: string;
	/** Colour of the glint cores. */
	glint: string;
}

export type BgSeaPreset = "dusk" | "moon" | "noon";

/** Internal resolution of the sea pass: `high` 1, `medium` 0.75, `low` 0.5 of the canvas. */
export type BgSeaQuality = "high" | "medium" | "low";

export interface BgSeaLiveOptions {
	/** Named palette. `colors` overrides any of its four colours. */
	preset?: BgSeaPreset;
	/** Per-colour overrides on top of `preset`. */
	colors?: Partial<BgSeaPalette>;
	/** Time multiplier. `0` holds the sea still. */
	speed?: number;
	/** `0` is a calm, glassy sea; `1` the default; `2` a rough one. */
	choppiness?: number;
	/** Glint amount. `0` turns them off; `1` the default; up to `3`. */
	glint?: number;
	/** Tilt of the horizon in degrees, `-8` to `8`. */
	tilt?: number;
	/** Internal resolution of the sea pass. */
	quality?: BgSeaQuality;
	/** Same seed, same sea. */
	seed?: number;
	/** Hold the sea still without tearing anything down. */
	paused?: boolean;
	/** Draw one still frame and run no loop. */
	reducedMotion?: boolean;
	/**
	 * Freeze the sea at this many seconds and run no loop. For stills, captures
	 * and tests; `undefined` lets the sea move.
	 */
	time?: number;
}

export interface BgSeaInitOptions extends BgSeaLiveOptions {
	/**
	 * Lose the WebGL context on destroy. Leave on unless the same canvas element
	 * is handed to a second engine afterwards (a context cannot be un-lost).
	 */
	releaseContext?: boolean;
}

export interface BgSeaEngine {
	setOptions(options: BgSeaLiveOptions): void;
	/** Re-read the canvas size and draw. The engine also watches it by itself. */
	resize(): void;
	/** Seconds of sea time elapsed. */
	getTime(): number;
	destroy(): void;
}

export const BG_SEA_PRESETS: Readonly<Record<BgSeaPreset, Readonly<BgSeaPalette>>> = {
	dusk: { trough: "#141a1d", face: "#c03735", accent: "#c9521f", glint: "#fce6e9" },
	moon: { trough: "#0f1626", face: "#6f86ad", accent: "#c7d3ea", glint: "#f5f8ff" },
	noon: { trough: "#0a2a38", face: "#2f8fb8", accent: "#8fd6e8", glint: "#ffffff" },
};

export const BG_SEA_DEFAULTS = {
	preset: "dusk",
	speed: 1,
	choppiness: 1,
	glint: 1,
	tilt: 0,
	quality: "high",
	seed: 1,
} as const;

/** Device pixel ratio above this costs fill rate for nothing on a soft effect. */
export const MAX_PIXEL_RATIO = 2;
/** Longest step the clock takes, so a background tab does not teleport the sea. */
export const MAX_STEP = 1 / 20;
/** Internal resolution per quality tier. */
export const QUALITY_SCALE: Readonly<Record<BgSeaQuality, number>> = {
	high: 1,
	medium: 0.75,
	low: 0.5,
};
/** Waves summed per pixel. */
export const WAVE_COUNT = 32;
/** One plane unit spans this many CSS px across the middle of the frame. */
export const PLANE_UNIT_PX = 600;
/** Exposure of the tone curve; colours are inverted through the same curve. */
export const EXPOSURE = 2.1;
/**
 * Lattice period of the shader's value noise. Every drift fed to a noise lookup
 * is wrapped by this on the CPU, so the sea never jumps at the wrap.
 */
export const NOISE_PERIOD = 289;
/** Glint flash rates are whole multiples of `1 / GLINT_PERIOD` Hz, so their clock wraps cleanly. */
export const GLINT_PERIOD = 10;

const TAU = Math.PI * 2;
/** Glint cells per plane unit, across and along the view: long, thin streaks. */
const GLINT_CELLS = [3, 36] as const;

/** `value` wrapped into `[0, period)`. */
function wrap(value: number, period: number): number {
	const r = value % period;
	const w = r < 0 ? r + period : r;
	return w >= period ? 0 : w;
}

/** Noise drift rates (per second): swell groups, warp, sky clouds. Glint cells drift last. */
const DRIFTS: ReadonlyArray<readonly [number, number]> = [
	[0.05, -0.09],
	[-0.07, -0.13],
	[0, 0.45],
	[0, -0.4],
	[0.3, -0.2],
	[-0.03 * GLINT_CELLS[0], 0.06 * GLINT_CELLS[1]],
];
export const DRIFT_COUNT = DRIFTS.length;

export interface BgSeaClock {
	/** Per wave: its phase at this time, in `[0, 2π)`. */
	phase: Float32Array;
	/** Per drift: x, y offset, each in `[0, NOISE_PERIOD)`. */
	drift: Float32Array;
	/** Glint clock, in `[0, GLINT_PERIOD)`. */
	pulse: number;
	/** Slow gust envelope of the glints, `0..1`. */
	breath: number;
}

/**
 * Everything the shader needs from the clock, reduced in double precision, so
 * the float32 uniforms stay small however long the page stays open.
 */
export function seaClock(waves: BgSeaWaves, time: number): BgSeaClock {
	const phase = new Float32Array(WAVE_COUNT);
	for (let i = 0; i < WAVE_COUNT; i++) {
		phase[i] = wrap(waves.shape[i * 4 + 3]! - waves.omega[i]! * time, TAU);
		// A float32 rounding of a value just under 2π can land on 2π itself.
		if (phase[i]! >= TAU) phase[i] = 0;
	}
	const drift = new Float32Array(DRIFT_COUNT * 2);
	DRIFTS.forEach(([x, y], i) => {
		drift[i * 2] = wrap(x * time, NOISE_PERIOD);
		drift[i * 2 + 1] = wrap(y * time, NOISE_PERIOD);
	});
	const [ox, oy] = waves.offset;
	return {
		phase,
		drift,
		pulse: wrap(time, GLINT_PERIOD),
		breath:
			0.5 + 0.5 * Math.sin(wrap(time * 0.83, TAU) + ox) * Math.sin(wrap(time * 0.31, TAU) + oy),
	};
}

/** Local PRNG so the same seed gives the same sea in every framework. */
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

/** sRGB-encoded 0..1 to linear light. */
export function srgbToLinear(c: number): number {
	return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/**
 * The light that the tone curve `1 - exp(-x * EXPOSURE)` turns into `hex`.
 * The shader works in this space, so a lit face at intensity 1 lands exactly on
 * the palette colour, and brighter light rolls toward white channel by channel.
 */
export function toLight(hex: string, fallback: string): [number, number, number] {
	const rgb = parseHexColor(hex, parseHexColor(fallback, [0, 0, 0]));
	return [
		-Math.log(1 - Math.min(srgbToLinear(rgb[0]), 0.985)) / EXPOSURE,
		-Math.log(1 - Math.min(srgbToLinear(rgb[1]), 0.985)) / EXPOSURE,
		-Math.log(1 - Math.min(srgbToLinear(rgb[2]), 0.985)) / EXPOSURE,
	];
}

/** The preset's colours with any overrides applied. Unknown presets fall back to `dusk`. */
export function resolvePalette(
	preset: BgSeaPreset | undefined,
	colors: Partial<BgSeaPalette> | undefined
): BgSeaPalette {
	const base = (preset && BG_SEA_PRESETS[preset]) || BG_SEA_PRESETS.dusk;
	return {
		trough: colors?.trough ?? base.trough,
		face: colors?.face ?? base.face,
		accent: colors?.accent ?? base.accent,
		glint: colors?.glint ?? base.glint,
	};
}

/** `#rrggbb` for any colour `parseHexColor` reads; anything else gives `fallback`. */
function toHex6(value: string, fallback: string): string {
	const rgb = parseHexColor(value, parseHexColor(fallback, [0, 0, 0]));
	return `#${rgb
		.map((c) =>
			Math.round(c * 255)
				.toString(16)
				.padStart(2, "0")
		)
		.join("")}`;
}

/** Static CSS stand-in in the same palette, for the server and without WebGL2. */
export function fallbackBackground(palette: BgSeaPalette): string {
	const base = BG_SEA_PRESETS.dusk;
	const accent = toHex6(palette.accent, base.accent);
	const face = toHex6(palette.face, base.face);
	const trough = toHex6(palette.trough, base.trough);
	return [
		`radial-gradient(70% 45% at 82% 12%, ${accent}99 0%, transparent 70%)`,
		`radial-gradient(60% 40% at 18% 70%, ${face}80 0%, transparent 70%)`,
		`repeating-linear-gradient(176deg, transparent 0 9px, ${face}33 9px 11px, transparent 11px 22px)`,
		`linear-gradient(to bottom, ${trough} 0%, #000 100%)`,
	].join(", ");
}

export interface BgSeaWaves {
	/** Per wave: direction times wavenumber (x, y), angular frequency, phase. */
	shape: Float32Array;
	/** Per wave: angular frequency in double precision, for the clock. */
	omega: Float64Array;
	/** Per wave: amplitude, layer (0 swell, 1 body, 2 ripple), crest sharpness, unused. */
	size: Float32Array;
	/** Offset added to every noise lookup, so the slow patterns move with the seed too. */
	offset: [number, number];
}

/**
 * The fixed wave set for a seed. Plane space: x to the right, y away from the
 * camera. Two trains cross: the main one travels about 20 degrees left of
 * straight away, a weaker one about 30 degrees right, so their crests meet in
 * short, rounded cells. Long waves are steeper and spread less; ripples come
 * from every side. Wavelengths are jittered so no two are commensurate and the
 * pattern never visibly repeats.
 */
export function buildWaves(seed: number): BgSeaWaves {
	const random = mulberry32(seed * 7919 + 17);
	const shape = new Float32Array(WAVE_COUNT * 4);
	const omegas = new Float64Array(WAVE_COUNT);
	const size = new Float32Array(WAVE_COUNT * 4);
	const deg = Math.PI / 180;
	const main = 110;
	const cross = 58;
	const SWELL = 6;
	const BODY = 14;
	for (let i = 0; i < WAVE_COUNT; i++) {
		const layer = i < SWELL ? 0 : i < SWELL + BODY ? 1 : 2;
		// Position inside the layer, 0..1, long to short.
		const f =
			layer === 0
				? i / (SWELL - 1)
				: layer === 1
					? (i - SWELL) / (BODY - 1)
					: (i - SWELL - BODY) / (WAVE_COUNT - SWELL - BODY - 1);
		const range = layer === 0 ? [0.62, 0.3] : layer === 1 ? [0.27, 0.07] : [0.06, 0.014];
		const lambda = range[0]! * Math.pow(range[1]! / range[0]!, f) * (0.86 + 0.28 * random());
		const k = (2 * Math.PI) / lambda;
		const train = layer === 2 ? random() < 0.5 : layer === 0 ? i % 2 === 1 : random() < 0.38;
		const spread = layer === 0 ? 22 : layer === 1 ? 38 : 75;
		const u = random() + random() - 1;
		const angle = ((train ? cross : main) + spread * u) * deg;
		// Deep-water dispersion, tuned slow enough that the fine detail drifts
		// rather than shimmers; the ripples a touch faster so they still move.
		const omega = Math.sqrt(1.4 * k) * (layer === 2 ? 1.1 : 1);
		omegas[i] = omega;
		const steep = layer === 0 ? 0.5 : layer === 1 ? 0.36 : 0.26;
		const amp = (steep / k) * (train && layer < 2 ? 0.7 : 1);
		const sharp = layer === 0 ? 0.7 : layer === 1 ? 1.1 : 0.9;
		shape.set([Math.cos(angle) * k, Math.sin(angle) * k, omega, random() * Math.PI * 2], i * 4);
		size.set([amp / Math.sqrt(WAVE_COUNT / 6), layer, sharp, 0], i * 4);
	}
	return { shape, omega: omegas, size, offset: [random() * 40 - 20, random() * 40 - 20] };
}

export const VERTEX_SHADER = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const SEA_SHADER = `#version 300 es
precision highp float;
out vec4 fragColor;

#define NW ${WAVE_COUNT}
uniform vec4 uShape[NW];
uniform vec4 uSize[NW];
#define ND ${DRIFTS.length}
uniform float uPhase[NW];
uniform vec2 uDrift[ND];
uniform float uPulse;
uniform float uBreath;
uniform vec2 uRes;
uniform float uTilt;
uniform float uPitch;
uniform float uTanHalfV;
uniform float uPlaneScale;
uniform float uChop;
uniform float uGlint;
uniform vec2 uOffset;
uniform vec3 uFace;
uniform vec3 uAccent;
uniform vec3 uTrough;
uniform vec3 uGlintColor;

float hash12(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.xx + p3.yz) * p3.zy);
}
// Value noise on a lattice that repeats every ${NOISE_PERIOD} cells, so a drift
// wrapped by that period on the CPU never shows a seam.
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	vec2 a = mod(i, ${NOISE_PERIOD}.0), b = mod(i + 1.0, ${NOISE_PERIOD}.0);
	return -1.0 + 2.0 * mix(mix(hash12(a), hash12(vec2(b.x, a.y)), u.x),
		mix(hash12(vec2(a.x, b.y)), hash12(b), u.x), u.y);
}

void main() {
	vec2 frag = gl_FragCoord.xy;
	vec2 sp = frag / uRes;
	float aspect = uRes.x / uRes.y;
	vec2 q = vec2((sp.x - 0.5) * aspect, sp.y - 0.5);
	float cr = cos(uTilt), sr = sin(uTilt);
	q = vec2(q.x * cr - q.y * sr, q.x * sr + q.y * cr);

	// Ray from a camera one unit above the water, pitched down.
	vec3 rd = normalize(vec3(q * 2.0 * uTanHalfV, 1.0));
	float c = cos(uPitch), s = sin(uPitch);
	rd = vec3(rd.x, rd.y * c - rd.z * s, rd.y * s + rd.z * c);
	float down = max(-rd.y, 0.03);
	float t = 1.0 / down;
	vec2 P = rd.xz * t * uPlaneScale;
	vec3 V = -rd;
	// One pixel's footprint on the water, wider along the view.
	float fx = t * (2.0 * uTanHalfV / uRes.y) * uPlaneScale;
	vec2 fp = vec2(fx, fx / max(down, 0.05));
	vec2 N0 = P + uOffset;

	// Swell groups: slow patches a third of the frame wide where the sea is
	// rougher and catches more light, with calm dark swaths between them.
	float g1 = noise(N0 * vec2(2.4, 3.4) + uDrift[0]);
	float g2 = noise(N0 * vec2(4.6, 6.2) + uDrift[1] + 5.3);
	float grp = smoothstep(-0.6, 0.55, 0.7 * g1 + 0.3 * g2);
	float rough = mix(0.55, 1.2, grp) * uChop;

	// Gentle warp so the sum of waves never shows a lattice.
	vec2 p = P + 0.03 * vec2(noise(N0 * 3.0 + uDrift[2]), noise(N0 * 2.7 + uDrift[3] + vec2(3.1, 0.0)));
	float h = 0.0, hRange = 0.0;
	vec2 dS = vec2(0.0), dF = vec2(0.0);
	for (int i = 0; i < NW; i++) {
		vec4 w = uShape[i];
		vec4 a = uSize[i];
		vec2 kd = w.xy;
		float k = length(kd);
		vec2 D = kd / k;
		// Fade a wave out before it is smaller than about three pixels.
		float pc = length(D * fp) * k * 0.159;
		float fade = 1.0 - smoothstep(0.16, 0.38, pc);
		if (fade <= 0.0) continue;
		float x = dot(kd, p) + uPhase[i];
		float sn = sin(x), cs = cos(x);
		float sh = a.z;
		float e = exp(sh * (sn - 1.0));
		float amp = a.x * fade * (a.y < 1.5 ? rough : uChop);
		vec2 d = amp * e * cs * kd;
		if (a.y < 1.5) {
			h += amp * e / sh;
			hRange += a.x * rough * 2.0 / sh;
			dS += d;
			// Each long wave pulls the sampling point along its own direction,
			// which bends later crests around earlier ones into rounded cells.
			p -= D * (amp * e * cs) * 0.9;
		} else {
			dF += d;
		}
	}

	vec3 NS = normalize(vec3(-dS.x * 0.5, 1.0, -dS.y * 0.5));
	vec3 NF = normalize(vec3(-(dS.x + dF.x) * 0.5, 1.0, -(dS.y + dF.y) * 0.5));
	vec3 R = reflect(-V, NS);
	vec3 RF = reflect(-V, NF);
	// Partly cancel the steeper view at the bottom of the frame, so the glow
	// falls off with distance only as much as a real long lens shows it.
	float comp = 0.75 * (down - s);
	float el = R.y - comp;
	float elF = RF.y - comp;
	float ndv = max(dot(NS, V) - comp, 0.0);
	float F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);

	// The glow sits low on the sky: faces whose reflection lands just above the
	// horizon light up; reflections higher up see a cold, dark sky.
	float glow = max(exp(-max(el, 0.0) / 0.09) - 0.03, 0.0) * mix(0.3, 1.0, smoothstep(-0.1, 0.01, el));
	// Ripples on the lit faces: soft highlights, not ragged edges.
	float rip = clamp(1.0 + 6.0 * (el - elF), 0.3, 2.4);
	// Cloud-like variation of the sky along the crests.
	float cloud = 0.75 + 0.4 * noise(vec2(R.x * 8.0, el * 12.0) + N0 * vec2(0.8, 1.6) + uDrift[4]);
	float lit = glow * rip * cloud * F * mix(0.12, 1.35, grp) * 30.0;

	// Accent: warm toward the top right, crimson and a little pink to the left
	// and at the bottom.
	float warm = clamp(0.95 * (sp.x - 0.38) + 1.05 * (sp.y - 0.42) + 0.22 * noise(N0 * 1.3 + 7.0) + 0.6 * R.x, 0.0, 1.0);
	vec3 pink = uFace * vec3(1.0, 0.85, 1.45);
	vec3 light = mix(uFace, uAccent, smoothstep(0.0, 1.0, warm));
	light = mix(light, pink, clamp((0.5 - sp.y) * 1.6 - warm, 0.0, 1.0) * 0.6);
	vec3 col = light * lit;

	// Cold sheen on the shoulders that face away, black at the bottom of the troughs.
	float hn = h / max(hRange, 1e-4);
	float deep = smoothstep(0.04, 0.4, hn);
	float shoulder = smoothstep(0.015, 0.09, el) * (1.0 - smoothstep(0.2, 0.6, el));
	float ripT = clamp(1.0 + 4.0 * (elF - el), 0.6, 1.4);
	col += uTrough * deep * (0.16 + 2.0 * shoulder * ripT) * (1.0 - min(glow * 2.0, 1.0));
	col *= mix(0.03, 1.0, deep);

	// Glints: long, thin streaks on crest cells facing the low sun. Cells live
	// on the water, so they ride the waves and shrink with distance; each one
	// flashes on its own clock, and slow swell groups set how many show at once.
	// Judged on the smoother long-wave slope, so a streak runs the length of a
	// crest instead of breaking up on every ripple.
	float elG = mix(el, elF, 0.35);
	float facing = exp(-pow(max(elG - 0.004, 0.0) / 0.08, 2.0)) * smoothstep(-0.06, 0.004, elG);
	vec2 gcells = vec2(${GLINT_CELLS[0]}.0, ${GLINT_CELLS[1]}.0);
	vec2 gp = (P + uOffset) * gcells + uDrift[5];
	vec2 cell = floor(gp);
	float spark = 0.0;
	for (int j = 0; j < 2; j++) {
		// This cell and its nearer side neighbour, so a streak may spill over the edge.
		vec2 cc = cell + vec2(j == 0 ? 0.0 : (fract(gp.x) < 0.5 ? -1.0 : 1.0), 0.0);
		// Cells repeat with the noise lattice, so the drift wraps cleanly too.
		vec2 cw = mod(cc, ${NOISE_PERIOD}.0);
		vec2 rnd = hash22(cw + 0.37);
		// Whole multiples of 1/${GLINT_PERIOD} Hz, so the wrapped clock never skips.
		float rate = (6.0 + floor(11.0 * hash12(cw + 9.1))) / ${GLINT_PERIOD}.0;
		float pulse = pow(max(sin(uPulse * rate * 6.2832 + rnd.x * 40.0), 0.0), 8.0);
		float keep = step(1.0 - clamp(0.75 * uGlint * mix(0.1, 1.0, grp * grp), 0.0, 0.95), hash12(cw + 3.7));
		vec2 centre = cc + vec2(0.2 + 0.6 * rnd.x, 0.25 + 0.5 * rnd.y);
		vec2 dd = gp - centre;
		// Never thinner than about one pixel, so the far streaks do not crawl.
		vec2 radius = max(vec2(0.45, 0.18), fp * gcells * vec2(0.7, 0.55));
		float area = (0.45 * 0.18) / (radius.x * radius.y);
		spark += exp(-dot(dd / radius, dd / radius) * 2.0) * pulse * keep * min(area * 1.6, 1.0);
	}
	// The whole field breathes slowly, as wind gusts come and go.
	float core = clamp(spark * facing * 4.5 * mix(0.35, 1.25, uBreath), 0.0, 1.5);
	col += uGlintColor * core * 10.0;

	vec3 mapped = 1.0 - exp(-col * ${EXPOSURE.toFixed(2)});
	fragColor = vec4(pow(mapped, vec3(1.0 / 2.2)), clamp(core, 0.0, 1.0));
}
`;

export const COMPOSITE_SHADER = `#version 300 es
precision highp float;
out vec4 fragColor;
uniform sampler2D uScene;
uniform vec2 uOut;
uniform vec2 uTexel;
uniform float uFrame;
uniform vec3 uHalo;

float hash12(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

void main() {
	vec2 uv = gl_FragCoord.xy / uOut;
	vec3 base = texture(uScene, uv).rgb;
	vec2 o = vec2(uTexel.x, 0.0);
	vec2 v = vec2(0.0, uTexel.y);
	// A halo wider than tall, from the mip chain of the glint energy.
	float b = 0.45 * textureLod(uScene, uv, 1.5).a;
	b += 0.3 * (textureLod(uScene, uv - o * 3.0, 2.5).a + textureLod(uScene, uv + o * 3.0, 2.5).a);
	b += 0.22 * (textureLod(uScene, uv - o * 7.0, 3.5).a + textureLod(uScene, uv + o * 7.0, 3.5).a);
	b += 0.14 * (textureLod(uScene, uv - v * 3.0, 3.0).a + textureLod(uScene, uv + v * 3.0, 3.0).a);
	b += 0.12 * textureLod(uScene, uv, 4.5).a;
	// A wide, faint skirt so the brightest streaks glow well past their core.
	// Taps spread over a block of the coarse level, so its texels never show.
	b += 0.8 * (textureLod(uScene, uv - o * 14.0, 4.5).a + textureLod(uScene, uv + o * 14.0, 4.5).a);
	b += 0.3 * (textureLod(uScene, uv - o * 9.0 - v * 6.0, 5.0).a + textureLod(uScene, uv + o * 9.0 - v * 6.0, 5.0).a
		+ textureLod(uScene, uv - o * 9.0 + v * 6.0, 5.0).a + textureLod(uScene, uv + o * 9.0 + v * 6.0, 5.0).a);
	vec3 col = base + uHalo * b * 5.5;
	// Black level: the deepest troughs sit on true black.
	col = max(col - 0.02, 0.0) / 0.98;
	// Triangular dither, re-seeded every frame, so the dark gradients never band.
	vec2 f = gl_FragCoord.xy + fract(uFrame * 0.618) * 97.0;
	float n = hash12(f) + hash12(f + 17.31) - 1.0;
	fragColor = vec4(col + n / 255.0, 1.0);
}
`;

const SEA_UNIFORMS = [
	"uShape",
	"uSize",
	"uPhase",
	"uDrift",
	"uPulse",
	"uBreath",
	"uRes",
	"uTilt",
	"uPitch",
	"uTanHalfV",
	"uPlaneScale",
	"uChop",
	"uGlint",
	"uOffset",
	"uFace",
	"uAccent",
	"uTrough",
	"uGlintColor",
] as const;

const COMPOSITE_UNIFORMS = ["uScene", "uOut", "uTexel", "uFrame", "uHalo"] as const;

type SeaUniform = (typeof SEA_UNIFORMS)[number];
type CompositeUniform = (typeof COMPOSITE_UNIFORMS)[number];

interface Program<U extends string> {
	program: WebGLProgram;
	uniforms: Record<U, WebGLUniformLocation | null>;
}

interface Resources {
	sea: Program<SeaUniform>;
	composite: Program<CompositeUniform>;
	buffer: WebGLBuffer | null;
	texture: WebGLTexture | null;
	framebuffer: WebGLFramebuffer | null;
	targetWidth: number;
	targetHeight: number;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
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

function link<U extends string>(
	gl: WebGL2RenderingContext,
	fragmentSource: string,
	names: readonly U[]
): Program<U> | null {
	const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
	const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
	const program = gl.createProgram();
	if (!vertex || !fragment || !program) {
		if (vertex) gl.deleteShader(vertex);
		if (fragment) gl.deleteShader(fragment);
		if (program) gl.deleteProgram(program);
		return null;
	}
	gl.attachShader(program, vertex);
	gl.attachShader(program, fragment);
	gl.bindAttribLocation(program, 0, "aPos");
	gl.linkProgram(program);
	// Linked or not, the program keeps what it needs; the shader objects can go.
	gl.deleteShader(vertex);
	gl.deleteShader(fragment);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		gl.deleteProgram(program);
		return null;
	}
	const uniforms = {} as Record<U, WebGLUniformLocation | null>;
	for (const name of names) uniforms[name] = gl.getUniformLocation(program, name);
	return { program, uniforms };
}

function uploadWaves(
	gl: WebGL2RenderingContext,
	sea: Program<SeaUniform>,
	waves: BgSeaWaves
): void {
	gl.useProgram(sea.program);
	gl.uniform4fv(sea.uniforms.uShape, waves.shape);
	gl.uniform4fv(sea.uniforms.uSize, waves.size);
	gl.uniform2f(sea.uniforms.uOffset, waves.offset[0], waves.offset[1]);
}

/** Both programs and the triangle; `null` if anything fails, with nothing left behind. */
function setup(gl: WebGL2RenderingContext, waves: BgSeaWaves): Resources | null {
	const sea = link(gl, SEA_SHADER, SEA_UNIFORMS);
	if (!sea) return null;
	const composite = link(gl, COMPOSITE_SHADER, COMPOSITE_UNIFORMS);
	if (!composite) {
		gl.deleteProgram(sea.program);
		return null;
	}
	const buffer = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	gl.disable(gl.DEPTH_TEST);
	gl.disable(gl.BLEND);
	uploadWaves(gl, sea, waves);
	return {
		sea,
		composite,
		buffer,
		texture: null,
		framebuffer: null,
		targetWidth: 0,
		targetHeight: 0,
	};
}

function finite(value: number | undefined, fallback: number): number {
	return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * Start the sea on `canvas`. Returns `null` when WebGL2 is unavailable or the
 * shaders do not compile, so a wrapper can leave its fallback showing.
 */
export function createBgSea(
	elements: BgSeaElements,
	options: BgSeaInitOptions = {}
): BgSeaEngine | null {
	const { canvas } = elements;
	const releaseContext = options.releaseContext ?? true;

	let gl: WebGL2RenderingContext | null = null;
	try {
		gl = canvas.getContext("webgl2", {
			alpha: false,
			antialias: false,
			depth: false,
			stencil: false,
			premultipliedAlpha: true,
			powerPreference: "low-power",
		}) as WebGL2RenderingContext | null;
	} catch {
		gl = null;
	}
	if (!gl) return null;
	const context = gl;

	const live = {
		preset: options.preset ?? BG_SEA_DEFAULTS.preset,
		colors: options.colors,
		speed: options.speed ?? BG_SEA_DEFAULTS.speed,
		choppiness: options.choppiness ?? BG_SEA_DEFAULTS.choppiness,
		glint: options.glint ?? BG_SEA_DEFAULTS.glint,
		tilt: options.tilt ?? BG_SEA_DEFAULTS.tilt,
		quality: options.quality ?? BG_SEA_DEFAULTS.quality,
		seed: options.seed ?? BG_SEA_DEFAULTS.seed,
		paused: options.paused ?? false,
		reducedMotion: options.reducedMotion ?? false,
		time: options.time as number | undefined,
	};

	let waves = buildWaves(live.seed);
	let gpu = setup(context, waves);
	if (!gpu) return null;

	let destroyed = false;
	let contextLost = false;
	let frame = 0;
	let last = 0;
	let frameCount = 0;
	let inView = true;
	let pageVisible = typeof document === "undefined" || !document.hidden;
	// Integrated rather than read off the wall clock, so a speed change bends
	// the motion instead of jumping it.
	let time = 0;

	function canvasSize(): { width: number; height: number; cssWidth: number; cssHeight: number } {
		const ratio = Math.min(
			(typeof window !== "undefined" && window.devicePixelRatio) || 1,
			MAX_PIXEL_RATIO
		);
		const cssWidth = Math.max(1, canvas.clientWidth);
		const cssHeight = Math.max(1, canvas.clientHeight);
		return {
			width: Math.max(1, Math.round(cssWidth * ratio)),
			height: Math.max(1, Math.round(cssHeight * ratio)),
			cssWidth,
			cssHeight,
		};
	}

	function ensureTarget(res: Resources, width: number, height: number): void {
		if (res.texture && res.targetWidth === width && res.targetHeight === height) return;
		if (res.texture) context.deleteTexture(res.texture);
		const texture = context.createTexture();
		context.bindTexture(context.TEXTURE_2D, texture);
		const levels = Math.floor(Math.log2(Math.max(width, height))) + 1;
		context.texStorage2D(context.TEXTURE_2D, levels, context.RGBA8, width, height);
		context.texParameteri(
			context.TEXTURE_2D,
			context.TEXTURE_MIN_FILTER,
			context.LINEAR_MIPMAP_LINEAR
		);
		context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, context.LINEAR);
		context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.CLAMP_TO_EDGE);
		context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE);
		if (!res.framebuffer) res.framebuffer = context.createFramebuffer();
		context.bindFramebuffer(context.FRAMEBUFFER, res.framebuffer);
		context.framebufferTexture2D(
			context.FRAMEBUFFER,
			context.COLOR_ATTACHMENT0,
			context.TEXTURE_2D,
			texture,
			0
		);
		res.texture = texture;
		res.targetWidth = width;
		res.targetHeight = height;
	}

	function draw(): void {
		if (destroyed || contextLost || !gpu) return;
		const res = gpu;
		const size = canvasSize();
		if (canvas.width !== size.width || canvas.height !== size.height) {
			canvas.width = size.width;
			canvas.height = size.height;
		}
		const scale = QUALITY_SCALE[live.quality] ?? 1;
		const tw = Math.max(1, Math.round(size.width * scale));
		const th = Math.max(1, Math.round(size.height * scale));
		ensureTarget(res, tw, th);

		const deg = Math.PI / 180;
		// A taller frame sees a wider slice of the water, so the far waves get
		// finer toward the top; a short banner sees a flatter, narrower one.
		const vfov = Math.min(15, Math.max(6, (12 * size.cssHeight) / 900)) * deg;
		const pitch = 18 * deg;
		const tanHalfV = Math.tan(vfov / 2);
		const pixelAngle = (2 * tanHalfV) / size.cssHeight;
		const planeScale = Math.sin(pitch) / (PLANE_UNIT_PX * pixelAngle);
		const palette = resolvePalette(live.preset, live.colors);
		const fallback = BG_SEA_PRESETS.dusk;
		const face = toLight(palette.face, fallback.face);
		const accent = toLight(palette.accent, fallback.accent);
		const trough = toLight(palette.trough, fallback.trough);
		const glint = toLight(palette.glint, fallback.glint);
		const tilt = Math.max(-8, Math.min(8, finite(live.tilt, 0))) * deg;
		const shownTime = live.time !== undefined && Number.isFinite(live.time) ? live.time : time;

		const su = res.sea.uniforms;
		context.bindFramebuffer(context.FRAMEBUFFER, res.framebuffer);
		context.viewport(0, 0, tw, th);
		context.useProgram(res.sea.program);
		context.uniform2f(su.uRes, tw, th);
		const clock = seaClock(waves, shownTime);
		context.uniform1fv(su.uPhase, clock.phase);
		context.uniform2fv(su.uDrift, clock.drift);
		context.uniform1f(su.uPulse, clock.pulse);
		context.uniform1f(su.uBreath, clock.breath);
		context.uniform1f(su.uTilt, tilt);
		context.uniform1f(su.uPitch, pitch);
		context.uniform1f(su.uTanHalfV, tanHalfV);
		context.uniform1f(su.uPlaneScale, planeScale);
		context.uniform1f(su.uChop, Math.max(0, Math.min(2, finite(live.choppiness, 1))));
		context.uniform1f(su.uGlint, Math.max(0, Math.min(3, finite(live.glint, 1))));
		context.uniform3f(su.uFace, face[0], face[1], face[2]);
		context.uniform3f(su.uAccent, accent[0], accent[1], accent[2]);
		context.uniform3f(su.uTrough, trough[0], trough[1], trough[2]);
		context.uniform3f(su.uGlintColor, glint[0], glint[1], glint[2]);
		context.drawArrays(context.TRIANGLES, 0, 3);
		context.bindTexture(context.TEXTURE_2D, res.texture);
		context.generateMipmap(context.TEXTURE_2D);

		const cu = res.composite.uniforms;
		// The halo leans toward the glint colour, warmed toward coral.
		const glintRgb = parseHexColor(palette.glint, [1, 0.9, 0.91]);
		const faceRgb = parseHexColor(palette.face, [0.75, 0.22, 0.21]);
		context.bindFramebuffer(context.FRAMEBUFFER, null);
		context.viewport(0, 0, size.width, size.height);
		context.useProgram(res.composite.program);
		context.uniform1i(cu.uScene, 0);
		context.uniform2f(cu.uOut, size.width, size.height);
		context.uniform2f(cu.uTexel, 1 / tw, 1 / th);
		context.uniform1f(cu.uFrame, frameCount++ % 1000);
		context.uniform3f(
			cu.uHalo,
			0.5 * glintRgb[0] + 0.5 * faceRgb[0],
			0.35 * glintRgb[1] + 0.25 * faceRgb[1],
			0.35 * glintRgb[2] + 0.25 * faceRgb[2]
		);
		context.drawArrays(context.TRIANGLES, 0, 3);
	}

	function moving(): boolean {
		return (
			!live.paused &&
			!live.reducedMotion &&
			finite(live.speed, 0) > 0 &&
			!(live.time !== undefined && Number.isFinite(live.time))
		);
	}

	function shouldRun(): boolean {
		return !destroyed && !contextLost && inView && pageVisible && moving();
	}

	function tick(now: number): void {
		frame = 0;
		if (destroyed) return;
		const dt = last === 0 ? 0 : Math.min(Math.max((now - last) / 1000, 0), MAX_STEP);
		last = now;
		if (moving()) time += dt * Math.max(0, finite(live.speed, 0));
		draw();
		if (shouldRun()) frame = requestAnimationFrame(tick);
		else last = 0;
	}

	/** Paint now, and keep the loop alive while the sea is moving. */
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
		context.deleteTexture(gpu.texture);
		context.deleteFramebuffer(gpu.framebuffer);
		context.deleteBuffer(gpu.buffer);
		context.deleteProgram(gpu.sea.program);
		context.deleteProgram(gpu.composite.program);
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
		gpu = setup(context, waves);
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
			if (next.preset !== undefined) live.preset = next.preset;
			if ("colors" in next) live.colors = next.colors;
			if (next.speed !== undefined) live.speed = next.speed;
			if (next.choppiness !== undefined) live.choppiness = next.choppiness;
			if (next.glint !== undefined) live.glint = next.glint;
			if (next.tilt !== undefined) live.tilt = next.tilt;
			if (next.quality !== undefined) live.quality = next.quality;
			if (next.paused !== undefined) live.paused = next.paused;
			if (next.reducedMotion !== undefined) live.reducedMotion = next.reducedMotion;
			if ("time" in next) live.time = next.time;
			if (next.seed !== undefined && next.seed !== live.seed) {
				live.seed = next.seed;
				waves = buildWaves(live.seed);
				if (gpu && !contextLost) uploadWaves(context, gpu.sea, waves);
			}
			if (frame === 0) wake();
		},
		resize() {
			if (frame === 0) wake();
		},
		getTime() {
			return live.time !== undefined && Number.isFinite(live.time) ? live.time : time;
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
			if (!contextLost) releaseGpu();
			if (releaseContext) context.getExtension("WEBGL_lose_context")?.loseContext();
		},
	};
}
