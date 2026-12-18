/**
 * GiftReveal core: the opening and closing timeline of a wrapped box, and the
 * CSS custom properties the wrappers write on the root so the stylesheet can
 * play it.
 *
 * Framework-free and shared byte-for-byte by the Svelte, React and Vue
 * wrappers (see shared-cores.json). It has no imports and never touches the
 * DOM: every export is a pure function or a constant, safe during SSR.
 *
 * The box is drawn and moved by CSS only (3D transforms, transitions and
 * keyframes). What this file decides is WHEN each part moves. The opening is
 * five overlapping phases:
 *
 *   anticipate  the box squashes and wiggles, as if something inside stirs
 *   untie       the bow loosens and the ribbon slides off
 *   lid         the lid lifts, tilts back and drifts away
 *   burst       warm light rises out of the box and spills around it
 *   reveal      the content rises out and settles; the box sinks back
 *
 * Closing plays a shorter reverse. Each phase becomes a pair of custom
 * properties per direction (`--gr-o-lid-delay`, `--gr-o-lid-dur` for opening,
 * `--gr-c-lid-delay`, `--gr-c-lid-dur` for closing). Both directions are
 * written at once, because a CSS transition takes its timing from the state
 * it is heading TO: the open rule reads the `-o-` set, the closed rule the
 * `-c-` set.
 */

/**
 * The motion tokens this timeline is built from, in milliseconds. Copied from
 * `_internals/motion/tokens.ts` (DURATIONS) because a shared core may not
 * import outside its folder; keep the two in sync by hand.
 */
export const GIFT_REVEAL_TOKENS = {
	micro: 80,
	fast: 150,
	base: 300,
	exit: 200,
	entrance: 600,
} as const;

const T = GIFT_REVEAL_TOKENS;

export type GiftRevealPhaseName = "anticipate" | "untie" | "lid" | "burst" | "reveal";

/** Every phase, in the order it starts when the box opens. */
export const GIFT_REVEAL_PHASE_NAMES: readonly GiftRevealPhaseName[] = [
	"anticipate",
	"untie",
	"lid",
	"burst",
	"reveal",
];

export interface GiftRevealPhase {
	name: GiftRevealPhaseName;
	/** Milliseconds from the start of the sequence. */
	start: number;
	/** Milliseconds. */
	duration: number;
}

export interface GiftRevealTimeline {
	direction: "open" | "close";
	phases: readonly GiftRevealPhase[];
	/** Milliseconds until the last phase ends. */
	total: number;
}

/**
 * Opening at speed 1. Each phase starts a token step before the previous one
 * ends, so the sequence reads as one gesture rather than five.
 */
const OPEN: readonly GiftRevealPhase[] = [
	{ name: "anticipate", start: 0, duration: T.base + T.fast },
	// the ribbon gives as the wiggle settles: bow, then the arms on the lid,
	// then the bands down the sides
	{ name: "untie", start: T.base, duration: T.entrance },
	// the lid goes once the ribbon is off
	{ name: "lid", start: T.base * 3, duration: T.entrance + T.base },
	// light follows the lid out
	{ name: "burst", start: T.base * 3 + T.fast, duration: T.entrance + T.base },
	// the content rides the light up
	{ name: "reveal", start: T.base * 4, duration: T.entrance + T.base },
];

/**
 * Closing at speed 1: the content goes first, the lid returns, the ribbon
 * ties itself back on. No anticipation on the way back.
 */
const CLOSE: readonly GiftRevealPhase[] = [
	{ name: "reveal", start: 0, duration: T.exit },
	{ name: "burst", start: 0, duration: T.exit },
	{ name: "lid", start: T.fast, duration: T.base + T.fast },
	{ name: "untie", start: T.base + T.fast, duration: T.base },
	{ name: "anticipate", start: 0, duration: 0 },
];

/**
 * With reduced motion nothing travels: the box and the content cross-fade.
 * Every phase shares one short window so the stylesheet needs no special
 * timing of its own.
 */
const REDUCED: readonly GiftRevealPhase[] = GIFT_REVEAL_PHASE_NAMES.map((name) => ({
	name,
	start: 0,
	duration: T.base,
}));

export const GIFT_REVEAL_DEFAULTS = {
	open: false,
	trigger: "click" as "click" | "manual",
	once: false,
	/** Wrapping paper. A deep ink blue: reads as premium, not seasonal. */
	color: "#26324d",
	/** Ribbon. Champagne, so it catches the light against the dark paper. */
	ribbonColor: "#e9d6ad",
	/** The light that rises out of the box. */
	glowColor: "#ffd28a",
	/** Box width in pixels. */
	size: 160,
	/** Playback speed multiplier. 2 is twice as fast. */
	speed: 1,
	/** Accessible name of the closed box. */
	label: "Open",
} as const;

/** Slowest and fastest speed accepted, so a stray 0 never freezes the box. */
export const GIFT_REVEAL_SPEED_RANGE = { min: 0.1, max: 10 } as const;

/** Clamp a speed multiplier; anything not finite falls back to 1. */
export function clampSpeed(speed: number | undefined): number {
	if (speed === undefined || !Number.isFinite(speed)) return GIFT_REVEAL_DEFAULTS.speed;
	return Math.min(GIFT_REVEAL_SPEED_RANGE.max, Math.max(GIFT_REVEAL_SPEED_RANGE.min, speed));
}

/** The timeline for one direction, scaled by `speed` (phases are rounded to whole ms). */
export function giftRevealTimeline(
	direction: "open" | "close",
	options: { speed?: number; reducedMotion?: boolean } = {}
): GiftRevealTimeline {
	const speed = clampSpeed(options.speed);
	const source = options.reducedMotion ? REDUCED : direction === "open" ? OPEN : CLOSE;
	const phases = source.map((p) => ({
		name: p.name,
		start: Math.round(p.start / speed),
		duration: Math.round(p.duration / speed),
	}));
	const total = phases.reduce((end, p) => Math.max(end, p.start + p.duration), 0);
	return { direction, phases, total };
}

/** `#rgb` or `#rrggbb`, lower-cased and expanded; anything else gives `fallback`. */
export function normalizeHex(value: string | undefined, fallback: string): string {
	if (typeof value !== "string") return fallback;
	const v = value.trim().toLowerCase();
	if (/^#[0-9a-f]{6}$/.test(v)) return v;
	if (/^#[0-9a-f]{3}$/.test(v)) {
		const [, r = "0", g = "0", b = "0"] = v;
		return `#${r}${r}${g}${g}${b}${b}`;
	}
	return fallback;
}

export interface GiftRevealStyleOptions {
	color?: string;
	ribbonColor?: string;
	glowColor?: string;
	size?: number;
	speed?: number;
	reducedMotion?: boolean;
}

/**
 * Every custom property the wrappers set on the root: colours, size and both
 * timelines. The stylesheet derives lighter and darker shades of each colour
 * itself with `color-mix()`.
 */
export function giftRevealVars(options: GiftRevealStyleOptions = {}): Record<string, string> {
	const d = GIFT_REVEAL_DEFAULTS;
	const size =
		typeof options.size === "number" && Number.isFinite(options.size) && options.size > 0
			? options.size
			: d.size;
	const vars: Record<string, string> = {
		"--gr-color": normalizeHex(options.color, d.color),
		"--gr-ribbon": normalizeHex(options.ribbonColor, d.ribbonColor),
		"--gr-glow": normalizeHex(options.glowColor, d.glowColor),
		"--gr-size": `${size}px`,
	};
	for (const direction of ["open", "close"] as const) {
		const key = direction === "open" ? "o" : "c";
		const timeline = giftRevealTimeline(direction, options);
		for (const p of timeline.phases) {
			vars[`--gr-${key}-${p.name}-delay`] = `${p.start}ms`;
			vars[`--gr-${key}-${p.name}-dur`] = `${p.duration}ms`;
		}
		vars[`--gr-${key}-total`] = `${timeline.total}ms`;
	}
	return vars;
}

/** The same properties as one inline `style` string, for wrappers that template it. */
export function giftRevealStyle(options: GiftRevealStyleOptions = {}): string {
	return Object.entries(giftRevealVars(options))
		.map(([k, v]) => `${k}: ${v}`)
		.join("; ");
}

/**
 * What a press of the box does. `null` means nothing changes: the trigger is
 * manual, or the box was opened with `once` and stays open.
 */
export function nextOpenOnPress(
	open: boolean,
	options: { trigger?: "click" | "manual"; once?: boolean } = {}
): boolean | null {
	if ((options.trigger ?? GIFT_REVEAL_DEFAULTS.trigger) === "manual") return null;
	if (open && options.once) return null;
	return !open;
}
