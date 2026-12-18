/**
 * Ornament engine: one fragment shader that draws a glass bauble hanging from
 * a thread, and a small damped pendulum that swings it.
 *
 * Framework-free and shared byte-for-byte by the Svelte, React and Vue
 * wrappers (see shared-cores.json). Nothing here touches the DOM at import
 * time; `createOrnament` is the only entry that needs a browser.
 *
 * The sphere is analytic: every pixel inside its circle knows its normal
 * exactly, so the shader shades it like a lit object rather than a picture.
 * What it reflects is a small studio built from a few lines of maths (two
 * soft boxes, a window, two rim strips and a warm floor), so nothing has to be
 * downloaded. The thread, the cap and its loop are drawn in the pendulum's own
 * frame, which makes the whole ornament swing as one piece.
 */

export type OrnamentFinish = "gloss" | "matte" | "glitter";
export type OrnamentBand = "none" | "stripe" | "dots";

export interface OrnamentElements {
	canvas: HTMLCanvasElement;
	/** Element that receives arrow keys, Enter and Space. Usually the focusable wrapper root. */
	root?: HTMLElement | null;
}

export interface OrnamentLiveOptions {
	/** Colour of the glass, `#rgb` or `#rrggbb`. */
	color?: string;
	/** Surface: clear glass, soft velvet or fine glitter. */
	finish?: OrnamentFinish;
	/** Metallic band around the equator. */
	band?: OrnamentBand;
	/** Diameter of the sphere, in CSS pixels. */
	size?: number;
	/** Length of the thread above the cap, in CSS pixels. */
	threadLength?: number;
	/** Idle sway, 0..1. 0 hangs perfectly still at rest. */
	swing?: number;
	/** Hover nudges, drag and arrow keys move the ornament. */
	interactive?: boolean;
	/** Strength of the soft halo behind the sphere, 0..1. */
	glow?: number;
	/** Draw one still frame, hanging straight, and ignore input. */
	reducedMotion?: boolean;
}

export interface OrnamentInitOptions extends OrnamentLiveOptions {
	/** Seed for the glitter, the starting turn and the sway phase. */
	seed?: number;
	/**
	 * Lose the WebGL context on destroy. Leave on unless the same canvas element
	 * is handed to a second engine afterwards (a context cannot be un-lost).
	 */
	releaseContext?: boolean;
}

export interface OrnamentEngine {
	setOptions(options: OrnamentLiveOptions): void;
	/** Current swing angle in radians (positive swings right), for tests. */
	getAngle(): number;
	destroy(): void;
}

export const ORNAMENT_DEFAULTS = {
	color: "#b9c0cc",
	finish: "gloss",
	band: "none",
	size: 120,
	threadLength: 96,
	swing: 0.2,
	glow: 0.5,
	seed: 1,
} as const satisfies {
	color: string;
	finish: OrnamentFinish;
	band: OrnamentBand;
	size: number;
	threadLength: number;
	swing: number;
	glow: number;
	seed: number;
};

/** Device pixel ratio above this is not worth its fill cost. */
export const MAX_PIXEL_RATIO = 2;
/** Longest step the motion integrates, so a background tab does not teleport. */
export const MAX_STEP = 1 / 20;
/** Integration sub-step: the pendulum is stiff enough to want small steps. */
export const SUB_STEP = 1 / 120;
/** "Gravity" in CSS pixels per second squared: sets how slow a long thread swings. */
export const GRAVITY = 2600;
/** Damping ratio of the swing. Small, so a release rocks a few times. */
export const SWING_DAMPING = 0.085;
/** Natural frequency of the twist around the thread, radians per second. */
export const TWIST_FREQUENCY = 2.1;
/** Damping ratio of the twist. */
export const TWIST_DAMPING = 0.14;
/** How much the swing speed winds the thread. */
export const TWIST_COUPLING = 1.4;
/** Idle sway at `swing: 1`, radians either side of straight down. */
export const IDLE_AMPLITUDE = 0.16;
/** Below these the pendulum counts as settled and the loop may sleep. */
export const REST_EPSILON = 0.0015;

const TAU = Math.PI * 2;

/** Where everything sits, in CSS pixels, inside the canvas box. */
export interface OrnamentGeometry {
	/** Canvas box. */
	width: number;
	height: number;
	/** Sphere radius. */
	radius: number;
	/** Distances down the thread from the pivot at the top centre of the box. */
	loopRadius: number;
	loopTube: number;
	capTop: number;
	capHeight: number;
	capWidth: number;
	/** Pivot to sphere centre: the pendulum arm. */
	arm: number;
	/** Largest swing that keeps the sphere inside the box, radians. */
	maxAngle: number;
}

function finiteOr(value: number | undefined, fallback: number): number {
	return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * The box the canvas needs. It is twice the sphere wide (swing room and the
 * halo), and tall enough for the thread, the loop, the cap, the sphere and a
 * little room below it.
 */
export function ornamentGeometry(size: number, threadLength: number): OrnamentGeometry {
	const d = Math.max(8, finiteOr(size, ORNAMENT_DEFAULTS.size));
	const thread = Math.max(0, finiteOr(threadLength, ORNAMENT_DEFAULTS.threadLength));
	const radius = d / 2;
	const loopRadius = d * 0.045;
	const loopTube = Math.max(0.75, d * 0.011);
	const capTop = thread + loopRadius * 2 - loopTube;
	const capHeight = d * 0.11;
	const capWidth = d * 0.26;
	// The cap sits over the neck of the sphere, so the sphere starts inside it.
	const arm = capTop + capHeight * 0.62 + radius;
	const width = d * 2;
	const height = Math.ceil(arm + radius + d * 0.36);
	const room = width / 2 - radius * 1.04;
	const maxAngle = Math.asin(Math.min(1, Math.max(0, room / arm)));
	return {
		width,
		height,
		radius,
		loopRadius,
		loopTube,
		capTop,
		capHeight,
		capWidth,
		arm,
		maxAngle,
	};
}

/**
 * CSS background of the flat stand-in shown on the server, before the first
 * frame and without WebGL: a lit sphere from a radial gradient.
 */
export function fallbackSphere(color: string): string {
	return `radial-gradient(circle at 34% 30%, rgb(255 255 255 / 0.9), ${color} 24%, color-mix(in srgb, ${color} 55%, black) 72%, color-mix(in srgb, ${color} 30%, black))`;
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

const GOLD: readonly [number, number, number] = [0.93, 0.76, 0.46];
const SILVER: readonly [number, number, number] = [0.86, 0.88, 0.91];

/**
 * The metal of the cap and the band: gold, unless the glass itself is already
 * a warm yellow, where silver is the contrasting tone.
 */
export function metalFor(color: readonly [number, number, number]): [number, number, number] {
	const [r, g, b] = color;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const chroma = max - min;
	let hue = 0;
	if (chroma > 0) {
		if (max === r) hue = ((g - b) / chroma + 6) % 6;
		else if (max === g) hue = (b - r) / chroma + 2;
		else hue = (r - g) / chroma + 4;
	}
	const degrees = hue * 60;
	const saturation = max === 0 ? 0 : chroma / max;
	const warm = degrees >= 28 && degrees <= 72 && saturation > 0.3;
	const metal = warm ? SILVER : GOLD;
	return [metal[0], metal[1], metal[2]];
}

/** Small, fast, seedable PRNG: the same seed gives the same ornament. */
export function mulberry32(seed: number): () => number {
	let a = Math.floor(finiteOr(seed, 1)) >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export interface PendulumState {
	/** Swing angle from straight down, radians, positive to the right. */
	angle: number;
	/** Swing speed, radians per second. */
	velocity: number;
	/** Turn around the thread away from the resting turn, radians. */
	twist: number;
	/** Twist speed, radians per second. */
	twistVelocity: number;
	/** Seconds of idle sway so far: the breeze is a function of it. */
	time: number;
}

export interface PendulumParams {
	/** Pivot to sphere centre, CSS pixels. */
	arm: number;
	/** Largest angle the box allows, radians. */
	maxAngle: number;
	/** Idle sway, 0..1. */
	swing: number;
	/** Phase offset of the breeze, so a row of ornaments does not sway in step. */
	phase: number;
	/** While held, the swing is set by the pointer and only the twist moves. */
	dragging: boolean;
}

export const PENDULUM_REST: PendulumState = {
	angle: 0,
	velocity: 0,
	twist: 0,
	twistVelocity: 0,
	time: 0,
};

/** Natural swing frequency for an arm, radians per second. */
export function swingFrequency(arm: number): number {
	return Math.sqrt(GRAVITY / Math.max(20, arm));
}

/**
 * Where the idle breeze would hold the ornament at `time`: two slow,
 * unrelated sines, both well below the swing's own frequency so the pendulum
 * follows them smoothly instead of ringing.
 */
export function breeze(time: number, swing: number, phase: number, maxAngle: number): number {
	const amount = Math.min(Math.max(finiteOr(swing, 0), 0), 1);
	if (amount === 0) return 0;
	const wave = 0.68 * Math.sin(0.83 * time + phase) + 0.32 * Math.sin(1.37 * time + phase * 2.1);
	return wave * Math.min(IDLE_AMPLITUDE * amount, maxAngle * 0.6);
}

/** Squash an angle into the box: linear near 0, never past `limit`. */
export function softLimit(angle: number, limit: number): number {
	if (limit <= 0) return 0;
	return limit * Math.tanh(angle / limit);
}

/**
 * Advance the pendulum by `dt` seconds. Pure, so the feel is unit-tested
 * without a clock: a damped swing toward the breeze, a twist the swing winds
 * up, and a hard wall at the edge of the box.
 */
export function stepPendulum(
	state: PendulumState,
	dt: number,
	params: PendulumParams
): PendulumState {
	let remaining = Math.min(Math.max(dt, 0), MAX_STEP);
	let { angle, velocity, twist, twistVelocity, time } = state;
	const omega = swingFrequency(params.arm);
	const swinging = params.swing > 0;
	while (remaining > 1e-9) {
		const h = Math.min(SUB_STEP, remaining);
		remaining -= h;
		if (swinging) time += h;
		if (!params.dragging) {
			const target = breeze(time, params.swing, params.phase, params.maxAngle);
			const accel =
				-omega * omega * Math.sin(angle - target) - 2 * SWING_DAMPING * omega * velocity;
			velocity += accel * h;
			angle += velocity * h;
			if (Math.abs(angle) > params.maxAngle) {
				angle = Math.sign(angle) * params.maxAngle;
				// A soft bounce off the edge of the box, not a dead stop.
				if (Math.sign(velocity) === Math.sign(angle)) velocity *= -0.35;
			}
		}
		const twistAccel =
			-TWIST_FREQUENCY * TWIST_FREQUENCY * twist -
			2 * TWIST_DAMPING * TWIST_FREQUENCY * twistVelocity +
			TWIST_COUPLING * velocity;
		twistVelocity += twistAccel * h;
		twist += twistVelocity * h;
	}
	if (!swinging && !params.dragging && isSettled({ angle, velocity, twist, twistVelocity, time })) {
		return { ...PENDULUM_REST, time };
	}
	return { angle, velocity, twist, twistVelocity, time };
}

/** True when nothing would visibly move without input. */
export function isSettled(state: PendulumState): boolean {
	return (
		Math.abs(state.angle) < REST_EPSILON &&
		Math.abs(state.velocity) < REST_EPSILON * 4 &&
		Math.abs(state.twist) < REST_EPSILON * 4 &&
		Math.abs(state.twistVelocity) < REST_EPSILON * 8
	);
}

/** True while another frame would look different from the current one. */
export function isMoving(state: PendulumState, swing: number, dragging: boolean): boolean {
	return dragging || swing > 0 || !isSettled(state);
}

export const VERTEX_SHADER = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 uRes;
uniform float uScale;
uniform float uAngle;
uniform float uTwist;
uniform float uRadius;
uniform float uArm;
uniform float uThread;
uniform float uLoopR;
uniform float uLoopTube;
uniform float uCapTop;
uniform float uCapH;
uniform float uCapW;
uniform vec3 uColor;
uniform vec3 uMetal;
uniform float uFinish;
uniform float uBand;
uniform float uGlow;
uniform float uSeed;

const vec3 KEY = vec3(-0.5, 0.62, 0.6);
const vec3 VIEW = vec3(0.0, 0.0, 1.0);

float box(vec2 p, vec2 c, vec2 h, float soft) {
	vec2 d = abs(p - c) - h;
	float outside = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
	return 1.0 - smoothstep(-soft, soft, outside);
}

// The studio the sphere reflects. dir is in world space: y up, z toward the viewer.
vec3 studio(vec3 dir) {
	float up = dir.y;
	// Ambient: dark charcoal walls, a little lighter overhead.
	vec3 c = mix(vec3(0.045, 0.047, 0.055), vec3(0.11, 0.115, 0.13), smoothstep(-0.2, 0.9, up));
	// Warm floor bounce.
	c += vec3(0.34, 0.27, 0.21) * smoothstep(-0.05, -0.75, up);
	vec2 f = dir.xy / max(0.35, dir.z + 0.65);
	// The front lights fade out smoothly as the direction turns away from the
	// viewer. A hard cut here left a sharp wedge in reflections near the cut,
	// and the fade ends before the projection below starts to stretch.
	float front = smoothstep(-0.25, 0.05, dir.z);
	if (front > 0.0) {
		vec3 lit = vec3(0.0);
		// Key soft box, upper left, with a brighter centre.
		float key = box(f, vec2(-0.46, 0.5), vec2(0.2, 0.15), 0.06);
		lit += vec3(2.6, 2.5, 2.35) * key * (0.75 + 0.25 * box(f, vec2(-0.46, 0.5), vec2(0.08, 0.05), 0.08));
		// A window, upper right: four panes and their bars.
		vec2 w = f - vec2(0.52, 0.42);
		float pane = box(w, vec2(0.0), vec2(0.15, 0.17), 0.025);
		float bars = max(1.0 - smoothstep(0.006, 0.016, abs(w.x)), 1.0 - smoothstep(0.006, 0.016, abs(w.y)));
		lit += vec3(1.05, 1.12, 1.25) * pane * (1.0 - bars * 0.9);
		// A low fill card on the right.
		lit += vec3(0.32, 0.33, 0.36) * box(f, vec2(0.7, -0.15), vec2(0.1, 0.25), 0.12);
		c += lit * front;
	}
	// Two strip lights behind, which is where the rim catches.
	float back = smoothstep(0.1, -0.5, dir.z);
	c += vec3(1.15, 1.12, 1.08) * back * (1.0 - smoothstep(0.08, 0.2, abs(dir.x + 0.72))) * smoothstep(-0.6, 0.2, up);
	c += vec3(0.75, 0.8, 0.9) * back * (1.0 - smoothstep(0.06, 0.18, abs(dir.x - 0.78))) * smoothstep(-0.5, 0.3, up);
	return c;
}

// Light arriving from a whole hemisphere around n: a blurred studio, for velvet.
vec3 studioDiffuse(vec3 n) {
	float key = max(dot(n, normalize(KEY)), 0.0);
	float window = max(dot(n, normalize(vec3(0.55, 0.45, 0.7))), 0.0);
	float bounce = max(-n.y, 0.0);
	return vec3(0.06) + vec3(1.0, 0.97, 0.93) * key * 0.9 + vec3(0.42, 0.45, 0.52) * window * 0.5 +
		vec3(0.3, 0.24, 0.18) * bounce * 0.6;
}

// The studio seen in brushed metal: the same lights as smooth lobes, with no
// hard-edged panes. A narrow band that mirrored the sharp window would show a
// clipped sliver of it at its edge, which reads as a seam rather than a light.
vec3 studioSoft(vec3 dir) {
	vec3 c = mix(vec3(0.05, 0.052, 0.06), vec3(0.12, 0.125, 0.14), smoothstep(-0.2, 0.9, dir.y));
	c += vec3(0.3, 0.24, 0.18) * smoothstep(-0.05, -0.75, dir.y);
	c += vec3(1.6, 1.55, 1.45) * pow(max(dot(dir, normalize(KEY)), 0.0), 10.0);
	c += vec3(0.7, 0.75, 0.85) * pow(max(dot(dir, normalize(vec3(0.55, 0.45, 0.7))), 0.0), 12.0);
	c += vec3(0.55, 0.55, 0.55) * pow(max(dot(dir, normalize(vec3(-0.72, 0.2, -0.65))), 0.0), 6.0);
	return c;
}

float hash31(vec3 p) {
	p = fract(p * vec3(0.1031, 0.1030, 0.0973) + uSeed * 0.013);
	p += dot(p, p.yxz + 33.33);
	return fract((p.x + p.y) * p.z);
}

vec3 hash33(vec3 p) {
	return vec3(hash31(p), hash31(p + 17.1), hash31(p + 41.7));
}

// Premultiplied "over".
vec4 over(vec4 top, vec4 under) {
	return top + under * (1.0 - top.a);
}

vec3 metal(vec3 n, vec3 tone) {
	vec3 r = reflect(-VIEW, n);
	vec3 env = studio(r);
	float spec = pow(max(dot(r, normalize(KEY)), 0.0), 60.0);
	// Polished metal: the tone multiplies what it reflects, plus a floor of
	// its own colour so a dark corner of the studio does not turn it brown.
	float face = n.z;
	return tone * (0.42 + 0.25 * face + env * 0.9) + vec3(spec * 1.4);
}

vec3 shadeSphere(vec3 n, vec3 nw, vec3 obj, float px) {
	vec3 r = reflect(-VIEW, nw);
	float facing = n.z;
	float fresnel = 0.05 + 0.95 * pow(1.0 - facing, 5.0);
	vec3 L = normalize(KEY);
	vec3 col;

	if (uFinish < 0.5) {
		// Gloss: coloured glass over a silvered inside. The body is the colour,
		// deepened toward the core; the inside throws light back out on the far
		// side, opposite the key; a clear coat reflects the studio on top.
		vec3 deep = uColor * uColor;
		vec3 body = mix(deep * 0.45, uColor * 0.85, pow(1.0 - facing, 1.6));
		vec3 silvered = studio(r) * uColor * 0.55;
		float inner = pow(max(dot(nw, normalize(vec3(0.5, -0.62, 0.6))), 0.0), 2.5);
		vec3 glow = mix(uColor, vec3(1.0), 0.12) * inner * 0.72;
		col = body + silvered + glow;
		col = mix(col, studio(r), fresnel * 0.85);
		col += vec3(1.0, 0.98, 0.95) * pow(max(dot(r, L), 0.0), 900.0) * 3.0;
	} else if (uFinish < 1.5) {
		// Matte: velvet. Soft light from the whole room, a sheen that grows toward
		// the edge instead of a mirror, and a broad, faint highlight.
		vec3 diffuse = studioDiffuse(nw);
		float sheen = pow(1.0 - facing, 2.2);
		col = uColor * diffuse * 0.82;
		col += mix(uColor, vec3(1.0), 0.45) * sheen * 0.42;
		col += vec3(1.0, 0.97, 0.92) * pow(max(dot(r, L), 0.0), 7.0) * 0.12;
		col *= 0.85 + 0.15 * smoothstep(-0.9, 0.4, nw.y);
	} else {
		// Glitter: a dark lacquer under thousands of tiny tilted flakes. Each
		// flake lives on the turning sphere, so as it turns, a different few line
		// up between the lights and the viewer.
		float cells = max(8.0, uRadius / (2.6 * px));
		vec3 g = obj * cells;
		vec3 cell = floor(g);
		vec3 jitter = hash33(cell) * 2.0 - 1.0;
		vec3 nf = normalize(nw + jitter * 0.6);
		vec3 rf = reflect(-VIEW, nf);
		float lit = hash31(cell + 7.0);
		// Each flake is a round dot of random size somewhere in its cell, not the cell itself.
		vec3 centre = 0.25 + 0.5 * hash33(cell + 3.0);
		float flakeR = 0.18 + 0.22 * lit;
		float soft = 0.5 * px * cells / uRadius + 0.04;
		float dotMask = 1.0 - smoothstep(flakeR - soft, flakeR + soft, length(g - cell - centre));
		float glint = smoothstep(0.86, 0.99, dot(rf, L)) * 3.0;
		glint += smoothstep(0.86, 0.985, dot(rf, normalize(vec3(0.55, 0.45, 0.7)))) * 1.6;
		glint += smoothstep(0.8, 0.97, dot(rf, normalize(vec3(-0.75, 0.25, -0.4)))) * 1.1;
		vec3 flake = mix(uColor, vec3(1.0), 0.3) * (0.3 + 0.7 * lit) * studio(rf) * 0.9;
		vec3 lacquer = uColor * uColor * 0.4 + uColor * studioDiffuse(nw) * 0.4;
		col = lacquer + flake * (0.35 + 0.65 * dotMask);
		col += mix(uColor, vec3(1.0), 0.65) * glint * dotMask * step(0.3, lit);
		col = mix(col, studio(r) * 0.6, fresnel * 0.5);
	}

	if (uBand > 0.5) {
		// The band lives on the turning sphere: a metal stripe on the equator,
		// or a ring of studs that shows the turn.
		float half_ = 0.11;
		float edge = 1.5 * px / uRadius;
		float stripe = 1.0 - smoothstep(half_ - edge, half_ + edge, abs(obj.y));
		float mask = stripe;
		if (uBand > 1.5) {
			float a = atan(obj.x, obj.z);
			float slots = 18.0;
			float s = (fract(a / 6.2831853 * slots) - 0.5) * 6.2831853 / slots;
			vec2 d = vec2(s, obj.y / max(0.2, length(obj.xz)));
			float rDot = 0.075;
			mask = 1.0 - smoothstep(rDot - edge * 1.5, rDot + edge * 1.5, length(d));
		} else {
			float groove = 1.0 - smoothstep(0.0, edge * 1.2, abs(abs(obj.y) - half_ * 0.62));
			mask *= 1.0 - 0.35 * groove;
		}
		vec3 rb = reflect(-VIEW, nw);
		vec3 band = uMetal * (0.42 + 0.25 * facing + studioSoft(rb) * 0.9);
		band += vec3(0.6) * pow(max(dot(rb, L), 0.0), 24.0);
		band *= mix(0.85, 1.0, facing);
		col = mix(col, band, mask * smoothstep(0.0, 0.08, facing));
	}

	return col;
}

vec4 shade(vec2 frag) {
	// Screen pixels with y down, then the pendulum's frame: pivot at the top
	// centre, x across the thread, y down it.
	vec2 p = vec2(frag.x, uRes.y - frag.y);
	vec2 d = p - vec2(0.5 * uRes.x, 0.0);
	float ca = cos(uAngle), sa = sin(uAngle);
	vec2 l = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca);
	float px = uScale;
	vec4 acc = vec4(0.0);

	// Halo, behind everything.
	vec2 fromCentre = l - vec2(0.0, uArm);
	float dist = length(fromCentre) / uRadius;
	if (uGlow > 0.0 && dist > 0.9) {
		// Falls to exactly zero well inside the box, so no canvas edge ever shows.
		float halo = exp(-(dist - 1.0) * 3.0) * smoothstep(0.9, 1.02, dist) * (1.0 - smoothstep(1.05, 1.6, dist));
		// A whisper of noise breaks the 8-bit banding of a faint gradient on a light page.
		float grain = fract(sin(dot(frag, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
		float a = clamp(uGlow * 0.28 * halo + grain / 255.0, 0.0, 1.0);
		vec3 tint = mix(uColor, vec3(1.0), 0.15);
		acc = vec4(tint * a, a);
	}

	// Thread, about one CSS pixel wide.
	if (l.y > -px && l.y < uThread + px) {
		float w = 0.5 * px;
		float cover = 1.0 - smoothstep(w - 0.5, w + 0.5, abs(l.x));
		cover *= smoothstep(-0.5, 0.5, l.y) * (1.0 - smoothstep(uThread - 0.5, uThread + 0.5, l.y));
		float a = cover * 0.8;
		acc = over(vec4(vec3(0.6, 0.6, 0.62) * a, a), acc);
	}

	// The loop the thread goes through.
	vec2 lc = vec2(0.0, uThread + uLoopR);
	float ring = abs(length(l - lc) - uLoopR + 0.5 * uLoopTube);
	if (ring < uLoopTube + 1.0) {
		float cover = 1.0 - smoothstep(0.5 * uLoopTube - 0.5, 0.5 * uLoopTube + 0.5, ring);
		// Tube normal: across the tube in the plane, out of it at the crest.
		vec2 rn = normalize(l - lc + 1e-4);
		float across = clamp((length(l - lc) - (uLoopR - 0.5 * uLoopTube)) / max(0.5, 0.5 * uLoopTube), -1.0, 1.0);
		vec2 up = vec2(rn.x, -rn.y) * across;
		vec3 nw = vec3(up.x * ca - up.y * sa, up.x * sa + up.y * ca, sqrt(max(0.0, 1.0 - across * across)));
		acc = over(vec4(metal(nw, uMetal) * cover, cover), acc);
	}

	// The sphere.
	vec2 q = vec2(fromCentre.x, -fromCentre.y) / uRadius;
	float r2 = dot(q, q);
	float edge = px / uRadius;
	if (r2 < (1.0 + edge) * (1.0 + edge)) {
		float cover = 1.0 - smoothstep(1.0 - edge, 1.0 + edge * 0.5, sqrt(r2));
		vec2 qc = q * min(1.0, 0.999 / max(sqrt(r2), 1e-4));
		vec3 n = vec3(qc, sqrt(max(0.0, 1.0 - dot(qc, qc))));
		// World normal: the local frame is turned by the swing.
		vec3 nw = vec3(n.x * ca - n.y * sa, n.x * sa + n.y * ca, n.z);
		// Object space: the sphere also turns around its thread.
		float ct = cos(uTwist), st = sin(uTwist);
		vec3 obj = vec3(n.x * ct - n.z * st, n.y, n.x * st + n.z * ct);
		vec3 col = shadeSphere(n, nw, obj, px);
		// The cap shades the very top of the sphere.
		float neck = smoothstep(0.86, 1.0, n.y) * (1.0 - smoothstep(0.0, 0.45, abs(n.x)));
		col *= 1.0 - 0.45 * neck;
		acc = over(vec4(col * cover, cover), acc);
	}

	// The cap: a short fluted metal cylinder with a crown of prongs.
	float halfW = 0.5 * uCapW;
	if (abs(l.x) < halfW + 1.0 && l.y > uCapTop - 1.0 && l.y < uCapTop + uCapH * 1.4) {
		float u = clamp(l.x / halfW, -1.0, 1.0);
		float prong = 0.5 + 0.5 * cos(u * 3.14159 * 4.0);
		float bottom = uCapTop + uCapH * (0.82 + 0.38 * prong * prong);
		float cover = (1.0 - smoothstep(halfW - 0.5, halfW + 0.5, abs(l.x)));
		cover *= smoothstep(uCapTop - 0.5, uCapTop + 0.5, l.y) * (1.0 - smoothstep(bottom - 0.6, bottom + 0.6, l.y));
		vec3 n = vec3(u, 0.0, sqrt(max(0.0, 1.0 - u * u)));
		vec3 nw = vec3(n.x * ca, n.x * sa, n.z);
		vec3 col = metal(normalize(nw), uMetal);
		float flute = 0.5 + 0.5 * cos(u * 3.14159 * 9.0);
		col *= 0.78 + 0.22 * flute;
		float rim = 1.0 - smoothstep(0.0, uCapH * 0.22, l.y - uCapTop);
		col *= 1.0 - 0.3 * rim;
		acc = over(vec4(col * cover, cover), acc);
	}

	return acc;
}

void main() {
	// Four rotated-grid taps: every edge is analytic, so this is the antialiasing.
	vec4 acc = shade(gl_FragCoord.xy + vec2(-0.375, -0.125));
	acc += shade(gl_FragCoord.xy + vec2(0.125, -0.375));
	acc += shade(gl_FragCoord.xy + vec2(0.375, 0.125));
	acc += shade(gl_FragCoord.xy + vec2(-0.125, 0.375));
	acc *= 0.25;
	// Gentle filmic shoulder so the soft boxes do not clip flat.
	acc.rgb = acc.rgb / (1.0 + max(vec3(0.0), acc.rgb - acc.a) * 0.6);
	gl_FragColor = vec4(min(acc.rgb, vec3(acc.a)), acc.a);
}
`;

const UNIFORMS = [
	"uRes",
	"uScale",
	"uAngle",
	"uTwist",
	"uRadius",
	"uArm",
	"uThread",
	"uLoopR",
	"uLoopTube",
	"uCapTop",
	"uCapH",
	"uCapW",
	"uColor",
	"uMetal",
	"uFinish",
	"uBand",
	"uGlow",
	"uSeed",
] as const;

type UniformName = (typeof UNIFORMS)[number];

interface GlResources {
	program: WebGLProgram;
	buffer: WebGLBuffer | null;
	uniforms: Record<UniformName, WebGLUniformLocation | null>;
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

/** Compile, link and upload the full-screen triangle. Null on any failure, with nothing left behind. */
function buildResources(gl: WebGLRenderingContext): GlResources | null {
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
	gl.bindAttribLocation(program, 0, "aPos");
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
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

	const uniforms = {} as Record<UniformName, WebGLUniformLocation | null>;
	for (const name of UNIFORMS) uniforms[name] = gl.getUniformLocation(program, name);
	gl.disable(gl.DEPTH_TEST);
	gl.clearColor(0, 0, 0, 0);
	return { program, buffer, uniforms };
}

const FINISH_INDEX: Record<OrnamentFinish, number> = { gloss: 0, matte: 1, glitter: 2 };
const BAND_INDEX: Record<OrnamentBand, number> = { none: 0, stripe: 1, dots: 2 };

/** Speed a hover adds per CSS pixel per second of pointer travel, radians per second. */
const HOVER_GAIN = 0.0009;
/** Largest speed one hover sample may add. */
const HOVER_MAX = 0.35;
/** Speed an arrow key adds, radians per second. */
const KEY_IMPULSE = 0.9;

/**
 * Start the ornament on `canvas`. Returns `null` when WebGL is unavailable or
 * the shader does not compile, so a wrapper can leave its fallback showing.
 */
export function createOrnament(
	elements: OrnamentElements,
	options: OrnamentInitOptions = {}
): OrnamentEngine | null {
	const { canvas } = elements;
	const root = elements.root ?? null;
	const releaseContext = options.releaseContext ?? true;

	let gl: WebGLRenderingContext | null = null;
	try {
		gl = canvas.getContext("webgl", {
			alpha: true,
			premultipliedAlpha: true,
			antialias: false,
			powerPreference: "low-power",
		}) as WebGLRenderingContext | null;
	} catch {
		gl = null;
	}
	if (!gl) return null;
	const context = gl;

	let resources = buildResources(context);
	if (!resources) return null;

	const live: Required<OrnamentLiveOptions> = {
		color: options.color ?? ORNAMENT_DEFAULTS.color,
		finish: options.finish ?? ORNAMENT_DEFAULTS.finish,
		band: options.band ?? ORNAMENT_DEFAULTS.band,
		size: options.size ?? ORNAMENT_DEFAULTS.size,
		threadLength: options.threadLength ?? ORNAMENT_DEFAULTS.threadLength,
		swing: options.swing ?? ORNAMENT_DEFAULTS.swing,
		interactive: options.interactive ?? true,
		glow: options.glow ?? ORNAMENT_DEFAULTS.glow,
		reducedMotion: options.reducedMotion ?? false,
	};

	const random = mulberry32(options.seed ?? ORNAMENT_DEFAULTS.seed);
	const restTurn = random() * TAU;
	const phase = random() * TAU;
	const seedOffset = Math.floor(random() * 997);

	let geometry = ornamentGeometry(live.size, live.threadLength);
	let state: PendulumState = { ...PENDULUM_REST, time: random() * 10 };
	let destroyed = false;
	let contextLost = false;
	let frame = 0;
	let last = 0;
	let inView = true;
	let pageVisible = typeof document === "undefined" || !document.hidden;

	let dragging = false;
	let dragPointer = -1;
	let grabOffset = 0;
	let dragAngle = 0;
	let dragTime = 0;
	let hoverX = Number.NaN;
	let hoverTime = 0;

	function canMove(): boolean {
		return live.interactive && !live.reducedMotion;
	}

	function swing(): number {
		return live.reducedMotion ? 0 : Math.min(Math.max(finiteOr(live.swing, 0), 0), 1);
	}

	function resize(): boolean {
		const ratio = Math.min(
			(typeof window !== "undefined" && window.devicePixelRatio) || 1,
			MAX_PIXEL_RATIO
		);
		const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
		const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
		if (canvas.width === width && canvas.height === height) return false;
		canvas.width = width;
		canvas.height = height;
		return true;
	}

	function draw(): void {
		if (destroyed || contextLost || !resources) return;
		resize();
		const u = resources.uniforms;
		// Device pixels per CSS pixel, measured, so a box styled to another size still lines up.
		const scale = canvas.width / Math.max(1, canvas.clientWidth || geometry.width);
		const colour = parseHexColor(
			live.color,
			parseHexColor(ORNAMENT_DEFAULTS.color, [0.7, 0.7, 0.7])
		);
		const tone = metalFor(colour);
		const g = geometry;
		context.viewport(0, 0, canvas.width, canvas.height);
		context.clear(context.COLOR_BUFFER_BIT);
		context.uniform2f(u.uRes, canvas.width, canvas.height);
		context.uniform1f(u.uScale, scale);
		context.uniform1f(u.uAngle, live.reducedMotion ? 0 : state.angle);
		context.uniform1f(u.uTwist, restTurn + (live.reducedMotion ? 0 : state.twist));
		context.uniform1f(u.uRadius, g.radius * scale);
		context.uniform1f(u.uArm, g.arm * scale);
		context.uniform1f(u.uThread, (g.capTop - g.loopRadius * 2 + g.loopTube) * scale);
		context.uniform1f(u.uLoopR, g.loopRadius * scale);
		context.uniform1f(u.uLoopTube, Math.max(1, g.loopTube * scale));
		context.uniform1f(u.uCapTop, g.capTop * scale);
		context.uniform1f(u.uCapH, g.capHeight * scale);
		context.uniform1f(u.uCapW, g.capWidth * scale);
		context.uniform3f(u.uColor, colour[0], colour[1], colour[2]);
		context.uniform3f(u.uMetal, tone[0], tone[1], tone[2]);
		context.uniform1f(u.uFinish, FINISH_INDEX[live.finish] ?? 0);
		context.uniform1f(u.uBand, BAND_INDEX[live.band] ?? 0);
		context.uniform1f(u.uGlow, Math.min(Math.max(finiteOr(live.glow, 0), 0), 1));
		context.uniform1f(u.uSeed, seedOffset);
		context.drawArrays(context.TRIANGLES, 0, 3);
	}

	function params(): PendulumParams {
		return {
			arm: geometry.arm,
			maxAngle: geometry.maxAngle,
			swing: swing(),
			phase,
			dragging,
		};
	}

	function shouldRun(): boolean {
		return (
			!destroyed &&
			!contextLost &&
			!live.reducedMotion &&
			inView &&
			pageVisible &&
			isMoving(state, swing(), dragging)
		);
	}

	function tick(now: number): void {
		frame = 0;
		if (destroyed) return;
		const dt = last === 0 ? 0 : (now - last) / 1000;
		last = now;
		state = stepPendulum(state, dt, params());
		draw();
		if (shouldRun()) frame = requestAnimationFrame(tick);
		else last = 0;
	}

	/** Paint now, and keep the loop alive if something is still moving. */
	function wake(): void {
		if (destroyed) return;
		if (frame !== 0) return;
		if (shouldRun()) {
			last = 0;
			frame = requestAnimationFrame(tick);
		} else {
			draw();
		}
	}

	/**
	 * Pointer position in layout pixels relative to the pivot (top centre), y
	 * down. The rect is in viewport pixels, so a CSS scale on the ornament or an
	 * ancestor is divided back out before anything is compared to the geometry.
	 */
	function local(event: PointerEvent): { x: number; y: number } {
		const rect = canvas.getBoundingClientRect();
		const width = canvas.clientWidth || geometry.width;
		const height = canvas.clientHeight || geometry.height;
		const scaleX = rect.width > 0 ? width / rect.width : 1;
		const scaleY = rect.height > 0 ? height / rect.height : 1;
		return {
			x: (event.clientX - rect.left) * scaleX - width / 2,
			y: (event.clientY - rect.top) * scaleY,
		};
	}

	/** Distance from the sphere centre, in radii. */
	function reach(x: number, y: number): number {
		const cx = Math.sin(state.angle) * geometry.arm;
		const cy = Math.cos(state.angle) * geometry.arm;
		return Math.hypot(x - cx, y - cy) / geometry.radius;
	}

	function onPointerDown(event: PointerEvent): void {
		if (!canMove() || dragging) return;
		if (event.pointerType === "mouse" && event.button !== 0) return;
		const { x, y } = local(event);
		if (reach(x, y) > 1.15) return;
		dragging = true;
		dragPointer = event.pointerId;
		grabOffset = Math.atan2(x, Math.max(1, y)) - state.angle;
		dragAngle = state.angle;
		dragTime = event.timeStamp;
		state = { ...state, velocity: 0 };
		try {
			canvas.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointers have no capture target; the drag still works.
		}
		wake();
	}

	function onPointerMove(event: PointerEvent): void {
		if (!canMove()) return;
		const { x, y } = local(event);
		if (dragging) {
			if (event.pointerId !== dragPointer) return;
			const target = softLimit(Math.atan2(x, Math.max(1, y)) - grabOffset, geometry.maxAngle);
			const dt = Math.max(1, event.timeStamp - dragTime) / 1000;
			// Smooth the release speed so one jittery sample does not fling it.
			const speed = state.velocity * 0.6 + ((target - dragAngle) / dt) * 0.4;
			state = { ...state, angle: target, velocity: speed };
			dragAngle = target;
			dragTime = event.timeStamp;
			wake();
			return;
		}
		// Hover: a pointer passing over the sphere brushes it along.
		const near = reach(x, y) < 1.1;
		if (near && Number.isFinite(hoverX)) {
			const dt = Math.max(8, event.timeStamp - hoverTime) / 1000;
			const push = Math.max(-HOVER_MAX, Math.min(HOVER_MAX, ((x - hoverX) / dt) * HOVER_GAIN));
			state = {
				...state,
				velocity: state.velocity + push,
				twistVelocity: state.twistVelocity + push * 0.8,
			};
			wake();
		}
		hoverX = near ? x : Number.NaN;
		hoverTime = event.timeStamp;
	}

	function onPointerLeave(): void {
		hoverX = Number.NaN;
	}

	function endDrag(event: PointerEvent): void {
		if (!dragging || event.pointerId !== dragPointer) return;
		dragging = false;
		dragPointer = -1;
		const limit = 4;
		state = { ...state, velocity: Math.max(-limit, Math.min(limit, state.velocity)) };
		try {
			canvas.releasePointerCapture(event.pointerId);
		} catch {
			// Never captured.
		}
		wake();
	}

	function onKeyDown(event: KeyboardEvent): void {
		if (!canMove()) return;
		let push = 0;
		let turn = 0;
		if (event.key === "ArrowLeft") push = -KEY_IMPULSE;
		else if (event.key === "ArrowRight") push = KEY_IMPULSE;
		else if (event.key === "ArrowUp") turn = -2.5;
		else if (event.key === "ArrowDown") turn = 2.5;
		else if (event.key === "Enter" || event.key === " ") {
			// A press with no direction: push away from where it leans, rightward at rest.
			push = state.angle > 0 ? -KEY_IMPULSE : KEY_IMPULSE;
			turn = 1.5;
		} else return;
		event.preventDefault();
		state = {
			...state,
			velocity: state.velocity + push,
			twistVelocity: state.twistVelocity + turn,
		};
		wake();
	}

	function onVisibility(): void {
		pageVisible = !document.hidden;
		wake();
	}

	function onContextLost(event: Event): void {
		event.preventDefault();
		contextLost = true;
		resources = null;
		if (frame !== 0) cancelAnimationFrame(frame);
		frame = 0;
	}

	function onContextRestored(): void {
		if (destroyed) return;
		resources = buildResources(context);
		contextLost = resources === null;
		wake();
	}

	canvas.addEventListener("pointerdown", onPointerDown);
	canvas.addEventListener("pointermove", onPointerMove);
	canvas.addEventListener("pointerleave", onPointerLeave);
	canvas.addEventListener("pointerup", endDrag);
	canvas.addEventListener("pointercancel", endDrag);
	canvas.addEventListener("webglcontextlost", onContextLost, false);
	canvas.addEventListener("webglcontextrestored", onContextRestored, false);
	root?.addEventListener("keydown", onKeyDown);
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
			if (next.color !== undefined) live.color = next.color;
			if (next.finish !== undefined) live.finish = next.finish;
			if (next.band !== undefined) live.band = next.band;
			if (next.swing !== undefined) live.swing = next.swing;
			if (next.glow !== undefined) live.glow = next.glow;
			if (next.interactive !== undefined) {
				live.interactive = next.interactive;
				if (!next.interactive) dragging = false;
			}
			if (next.size !== undefined || next.threadLength !== undefined) {
				if (next.size !== undefined) live.size = next.size;
				if (next.threadLength !== undefined) live.threadLength = next.threadLength;
				geometry = ornamentGeometry(live.size, live.threadLength);
			}
			if (next.reducedMotion !== undefined) {
				live.reducedMotion = next.reducedMotion;
				if (next.reducedMotion) {
					dragging = false;
					state = { ...PENDULUM_REST, time: state.time };
				}
			}
			if (frame === 0) wake();
		},
		getAngle() {
			return live.reducedMotion ? 0 : state.angle;
		},
		destroy() {
			if (destroyed) return;
			destroyed = true;
			if (frame !== 0) cancelAnimationFrame(frame);
			frame = 0;
			canvas.removeEventListener("pointerdown", onPointerDown);
			canvas.removeEventListener("pointermove", onPointerMove);
			canvas.removeEventListener("pointerleave", onPointerLeave);
			canvas.removeEventListener("pointerup", endDrag);
			canvas.removeEventListener("pointercancel", endDrag);
			canvas.removeEventListener("webglcontextlost", onContextLost, false);
			canvas.removeEventListener("webglcontextrestored", onContextRestored, false);
			root?.removeEventListener("keydown", onKeyDown);
			if (typeof document !== "undefined") {
				document.removeEventListener("visibilitychange", onVisibility);
			}
			resizeObserver?.disconnect();
			intersectionObserver?.disconnect();
			if (resources) {
				context.deleteBuffer(resources.buffer);
				context.deleteProgram(resources.program);
				resources = null;
			}
			if (releaseContext) context.getExtension("WEBGL_lose_context")?.loseContext();
		},
	};
}
