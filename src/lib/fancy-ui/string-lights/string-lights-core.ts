/**
 * StringLights engine: the geometry and timing of a string of bulbs hanging on
 * a sagging wire.
 *
 * Framework-free and shared byte-for-byte by the Svelte, React and Vue
 * wrappers (see shared-cores.json). Nothing here touches the DOM at import
 * time; `createStringLights` is the only entry that needs a browser, and all it
 * does is measure the root's width.
 *
 * Everything else is pure:
 *
 * - `stringLightsLayout(width, options)` returns the wire's SVG path, the
 *   reserved height and, per bulb, where it clips onto the wire, how far it
 *   swings with the slope, its colour and its animation delay and duration.
 * - Each drape between two anchors is a parabola. For a sag that is small
 *   next to the span (any string that reads as "hanging") it cannot be told
 *   apart from the true catenary, and a parabola is exactly one quadratic
 *   Bézier: control point at twice the sag, so the path is the curve itself.
 * - Bulbs are spaced by arc length, not by x, so they stay evenly spread along
 *   the wire where it runs steep near the anchors.
 *
 * Horizontal positions are fractions of the width, so a layout computed for
 * the wrong width (on the server, before the first measurement) still puts
 * every bulb on the wire; only the arc spacing and the tilt are refined when
 * the real width arrives. Vertical positions are pixels and depend only on
 * `sag` and `size`, so the reserved height never changes after measurement.
 *
 * Twinkle patterns are CSS keyframes; this module only hands out per-bulb
 * delays and durations, seeded so the server and the browser agree.
 */

export type StringLightsPattern = "wave" | "alternate" | "breathe" | "twinkle" | "steady";

export const STRING_LIGHTS_PATTERNS: readonly StringLightsPattern[] = [
	"wave",
	"alternate",
	"breathe",
	"twinkle",
	"steady",
];

export interface StringLightsOptions {
	/** Number of bulbs on the whole string. */
	count: number;
	/** Number of drapes across the width. 2 adds one anchor in the middle. */
	swags: number;
	/** Depth of each drape below its anchors, in px. */
	sag: number;
	/** Bulb colours, assigned in turn along the string. */
	colors: readonly string[];
	/** How the bulbs light up over time. */
	pattern: StringLightsPattern;
	/** Speed multiplier for the pattern. 0 or less holds every bulb lit. */
	speed: number;
	/** Bulb glass diameter, in px. */
	size: number;
	/** Strength and reach of the light around each bulb, 0..1. */
	glow: number;
	/** Seed for the twinkle pattern. Same seed, same flicker. */
	seed: number;
}

export const STRING_LIGHTS_DEFAULTS = {
	count: 14,
	swags: 1,
	sag: 40,
	colors: ["#ffd59a"] as readonly string[],
	pattern: "wave" as StringLightsPattern,
	speed: 1,
	size: 12,
	glow: 0.7,
	seed: 1,
} as const;

/** Width assumed before the root has been measured (server render, first paint). */
export const FALLBACK_WIDTH = 640;
/** Room above the anchors, px, so the wire's stroke is not cut. */
export const WIRE_TOP = 2;
/** Socket height as a share of the bulb size. */
export const SOCKET_RATIO = 0.75;
/** The glass tucks this far (share of the bulb size) into the socket. */
export const SOCKET_OVERLAP = 0.12;
/** How much of the wire's slope a bulb follows: 0 hangs plumb, 1 stands square to the wire. */
export const TILT_FOLLOW = 0.55;
/** Samples per drape for the arc-length table. */
const ARC_SAMPLES = 48;

/** Seconds per cycle at speed 1. */
export const PATTERN_PERIODS: Record<Exclude<StringLightsPattern, "steady">, number> = {
	wave: 3.6,
	alternate: 2.8,
	breathe: 5,
	twinkle: 2.4,
};

export interface StringLightsBulb {
	/** Where the socket clips onto the wire: share of the width, 0..1. */
	x: number;
	/** Where the socket clips onto the wire: px from the top. */
	y: number;
	/** Swing away from plumb, degrees, clockwise. */
	angle: number;
	/** Centre of the glass: share of the width, 0..1. */
	cx: number;
	/** Centre of the glass: px from the top. */
	cy: number;
	color: string;
	/** Animation delay, seconds (negative: the cycle is already under way). */
	delay: number;
	/** Animation duration, seconds. 0 when the bulb does not animate. */
	duration: number;
}

export interface StringLightsLayout {
	/** Width the layout was computed for, px. */
	width: number;
	/** Height the component reserves, px. Depends only on `sag` and `size`. */
	height: number;
	/** The wire, as an SVG path in a `0 0 width height` box. */
	wire: string;
	bulbs: StringLightsBulb[];
}

/** Small seedable PRNG. Same seed, same sequence, on the server and in the browser. */
export function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function finite(value: unknown, fallback: number): number {
	return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function round(value: number, digits = 3): number {
	const f = 10 ** digits;
	return Math.round(value * f) / f;
}

/** Options with every value checked and clamped, so the layout never sees NaN. */
export function resolveOptions(options: Partial<StringLightsOptions> = {}): StringLightsOptions {
	const d = STRING_LIGHTS_DEFAULTS;
	const colors = Array.isArray(options.colors)
		? options.colors.filter((c) => typeof c === "string" && c.trim() !== "")
		: [];
	const pattern = STRING_LIGHTS_PATTERNS.includes(options.pattern as StringLightsPattern)
		? (options.pattern as StringLightsPattern)
		: d.pattern;
	return {
		count: Math.max(0, Math.min(500, Math.floor(finite(options.count, d.count)))),
		swags: Math.max(1, Math.min(50, Math.floor(finite(options.swags, d.swags)))),
		sag: Math.max(0, finite(options.sag, d.sag)),
		colors: colors.length > 0 ? colors : d.colors,
		pattern,
		speed: finite(options.speed, d.speed),
		size: Math.max(2, finite(options.size, d.size)),
		glow: Math.max(0, Math.min(1, finite(options.glow, d.glow))),
		seed: Math.floor(finite(options.seed, d.seed)),
	};
}

/**
 * The pattern the bulbs actually run. Reduced motion and a speed of 0 or less
 * both mean every bulb holds steady and fully lit.
 */
export function effectivePattern(
	pattern: StringLightsPattern,
	speed: number,
	reducedMotion: boolean
): StringLightsPattern {
	if (reducedMotion || !(speed > 0)) return "steady";
	return STRING_LIGHTS_PATTERNS.includes(pattern) ? pattern : STRING_LIGHTS_DEFAULTS.pattern;
}

/** Height the component reserves: anchors, sag, socket, glass and a little air. */
export function reservedHeight(sag: number, size: number): number {
	return Math.ceil(WIRE_TOP + sag + size * (SOCKET_RATIO - SOCKET_OVERLAP + 1) + size * 0.25);
}

/** The wire: one quadratic Bézier per drape, control point at twice the sag. */
export function wirePath(width: number, swags: number, sag: number): string {
	const span = width / swags;
	const top = WIRE_TOP;
	const parts = [`M0 ${top}`];
	for (let k = 0; k < swags; k++) {
		const x0 = k * span;
		const x1 = (k + 1) * span;
		parts.push(`Q${round((x0 + x1) / 2, 2)} ${round(top + 2 * sag, 2)} ${round(x1, 2)} ${top}`);
	}
	return parts.join(" ");
}

/** Wire height at share `t` (0..1) of one drape, and its slope dy/dx there. */
function drape(t: number, span: number, sag: number): { y: number; slope: number } {
	return {
		y: WIRE_TOP + 4 * sag * t * (1 - t),
		slope: span > 0 ? (4 * sag * (1 - 2 * t)) / span : 0,
	};
}

/**
 * Where the bulbs clip onto the wire: `count` points spread evenly by arc
 * length, half a step in from each end so no bulb sits on an end anchor.
 * Returns x in px and the slope angle in radians.
 */
export function bulbPoints(
	width: number,
	swags: number,
	sag: number,
	count: number
): { x: number; y: number; slope: number }[] {
	if (count <= 0 || width <= 0) return [];
	const span = width / swags;
	// Arc length of one drape, sampled; every drape is the same shape.
	const lengths = [0];
	let prev = drape(0, span, sag);
	let total = 0;
	for (let i = 1; i <= ARC_SAMPLES; i++) {
		const t = i / ARC_SAMPLES;
		const cur = drape(t, span, sag);
		total += Math.hypot(span / ARC_SAMPLES, cur.y - prev.y);
		lengths.push(total);
		prev = cur;
	}
	const whole = total * swags;
	const points: { x: number; y: number; slope: number }[] = [];
	for (let b = 0; b < count; b++) {
		const s = ((b + 0.5) / count) * whole;
		const k = Math.min(swags - 1, Math.floor(s / total));
		const local = s - k * total;
		// Find the sample segment holding `local`, then interpolate inside it.
		let i = 1;
		while (i < ARC_SAMPLES && (lengths[i] ?? total) < local) i++;
		const a = lengths[i - 1] ?? 0;
		const z = lengths[i] ?? total;
		const t = (i - 1 + (z > a ? (local - a) / (z - a) : 0)) / ARC_SAMPLES;
		const at = drape(t, span, sag);
		points.push({ x: k * span + t * span, y: at.y, slope: Math.atan(at.slope) });
	}
	return points;
}

/** Delay and duration of one bulb's cycle, in seconds. */
export function bulbTiming(
	pattern: StringLightsPattern,
	index: number,
	count: number,
	speed: number,
	rand: () => number
): { delay: number; duration: number } {
	if (pattern === "steady" || !(speed > 0)) return { delay: 0, duration: 0 };
	const period = PATTERN_PERIODS[pattern] / speed;
	switch (pattern) {
		case "wave":
			// One pulse runs from the first bulb to the last over each period.
			return {
				delay: round((index / Math.max(1, count)) * period - period),
				duration: round(period),
			};
		case "alternate":
			return { delay: index % 2 === 0 ? 0 : round(-period / 2), duration: round(period) };
		case "breathe":
			return { delay: 0, duration: round(period) };
		case "twinkle": {
			// Each bulb keeps its own period, so the flicker never lines up into a rhythm.
			const own = period * (0.6 + rand() * 1.1);
			return { delay: round(-rand() * own), duration: round(own) };
		}
	}
}

/**
 * The whole string for a given width. `options.pattern` should already be the
 * effective one (see `effectivePattern`).
 */
export function stringLightsLayout(
	width: number,
	options: Partial<StringLightsOptions> = {}
): StringLightsLayout {
	const o = resolveOptions(options);
	const w = width > 0 && Number.isFinite(width) ? width : FALLBACK_WIDTH;
	const rand = mulberry32(o.seed);
	// Socket top on the wire to glass centre, px.
	const reach = o.size * (SOCKET_RATIO - SOCKET_OVERLAP + 0.5);
	const bulbs = bulbPoints(w, o.swags, o.sag, o.count).map((p, i) => {
		const tilt = p.slope * TILT_FOLLOW;
		const timing = bulbTiming(o.pattern, i, o.count, o.speed, rand);
		return {
			x: round(p.x / w, 5),
			y: round(p.y, 2),
			angle: round((tilt * 180) / Math.PI, 2),
			cx: round((p.x - Math.sin(tilt) * reach) / w, 5),
			cy: round(p.y + Math.cos(tilt) * reach, 2),
			color: o.colors[i % o.colors.length] ?? STRING_LIGHTS_DEFAULTS.colors[0] ?? "#ffd59a",
			...timing,
		};
	});
	return {
		width: w,
		height: reservedHeight(o.sag, o.size),
		wire: wirePath(w, o.swags, o.sag),
		bulbs,
	};
}

/** Inline style of a bulb (socket and glass), as CSS property → value. */
export function bulbStyle(bulb: StringLightsBulb): Record<string, string> {
	return {
		left: `${round(bulb.x * 100, 3)}%`,
		top: `${bulb.y}px`,
		"--sl-angle": `${bulb.angle}deg`,
		"--sl-color": bulb.color,
		"--sl-delay": `${bulb.delay}s`,
		"--sl-duration": `${bulb.duration}s`,
	};
}

/** Inline style of a bulb's light spill, centred on the glass. */
export function haloStyle(bulb: StringLightsBulb): Record<string, string> {
	return {
		left: `${round(bulb.cx * 100, 3)}%`,
		top: `${bulb.cy}px`,
		"--sl-color": bulb.color,
		"--sl-delay": `${bulb.delay}s`,
		"--sl-duration": `${bulb.duration}s`,
	};
}

/** Inline style string, for frameworks that bind `style` as text. */
export function styleText(style: Record<string, string>): string {
	return Object.entries(style)
		.map(([key, value]) => `${key}:${value}`)
		.join(";");
}

// --- width observer ----------------------------------------------------------

export interface StringLightsElements {
	root: HTMLElement;
}

export interface StringLightsEngineOptions {
	/** Called with the root's width in whole px, now and on every change. */
	onResize?: (width: number) => void;
}

export interface StringLightsEngine {
	setOptions(options: StringLightsEngineOptions): void;
	destroy(): void;
}

/**
 * Watches the root's width. Returns null when ResizeObserver is missing; the
 * wrapper then keeps the layout computed for `FALLBACK_WIDTH`, which is still
 * correct apart from the exact tilt and spacing.
 */
export function createStringLights(
	elements: StringLightsElements,
	options: StringLightsEngineOptions = {}
): StringLightsEngine | null {
	const { root } = elements;
	if (!root || typeof ResizeObserver === "undefined") return null;
	let onResize = options.onResize;
	let last = -1;
	let destroyed = false;

	const report = (width: number) => {
		const w = Math.round(width);
		if (destroyed || w <= 0 || w === last) return;
		last = w;
		onResize?.(w);
	};

	const observer = new ResizeObserver((entries) => {
		const entry = entries[entries.length - 1];
		if (entry) report(entry.contentRect.width);
	});
	observer.observe(root);
	report(root.getBoundingClientRect().width);

	return {
		setOptions(next) {
			if ("onResize" in next) onResize = next.onResize;
		},
		destroy() {
			destroyed = true;
			observer.disconnect();
		},
	};
}
