/**
 * Pure settings behind SmokedBadge, shared byte for byte by the Svelte, React
 * and Vue ports. No framework, no DOM: the wrappers turn the badge props into
 * the band fields of its one glass shape and the colour of its CSS fallback.
 */

/** Brightness of the band of light held in the glass, 0..1. */
export const BADGE_BAND = 0.8;

/** Drop-shadow strength: a badge sits in running text, so a lighter shadow than a button. */
export const BADGE_SHADOW = 0.45;

/** Band travel at `speed = 1`, sweeps per second: one glide across and back in about 9 s. */
export const BADGE_DRIFT = 0.11;

/** The house glow hues (the `--g-*` tokens), before the fallback contrast cap. */
const HUES: Readonly<Record<string, string>> = {
	cyan: "#22d3ee",
	blue: "#3b6bff",
	violet: "#8b5cf6",
	magenta: "#e040fb",
	green: "#34d399",
	amber: "#f5b544",
};

/** The band fields of the badge's glass shape. `flow = false` holds the band still. */
export function badgeBand(flow: boolean, speed: number): { band: number; drift: number } {
	const s = Number.isFinite(speed) ? Math.max(speed, 0) : 1;
	return { band: BADGE_BAND, drift: flow ? BADGE_DRIFT * s : 0 };
}

/** The label colour, ivory. */
const LABEL: readonly [number, number, number] = [242, 241, 236];

/** The CSS glass under the fallback band: smoke at this opacity over the page. */
const SMOKE: readonly [number, number, number] = [16, 16, 20];
const SMOKE_ALPHA = 0.86;

/**
 * The white sheen at the band's peak. The CSS sheen fades from 0.08 at the top
 * to nothing at 55 % of the height, so about 0.007 at mid-height where the band
 * peaks; 0.02 keeps a margin.
 */
const SHEEN_ALPHA = 0.02;

/** The fallback band's peak opacity, the `42%` of its CSS `color-mix`. */
const FALLBACK_BAND_ALPHA = 0.42;

/** WCAG AA for the 11-12 px label. */
export const BADGE_MIN_CONTRAST = 4.5;

type Rgb = readonly [number, number, number];

function channel(c: number): number {
	const v = c / 255;
	return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]: Rgb): number {
	return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function over(top: Rgb, alpha: number, bottom: Rgb): Rgb {
	return [0, 1, 2].map((i) => top[i]! * alpha + bottom[i]! * (1 - alpha)) as unknown as Rgb;
}

function parseHex(hex: string): Rgb {
	const h = hex.length === 4 ? hex.replace(/[\da-f]/gi, (d) => d + d) : hex;
	return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb;
}

function toHex(rgb: Rgb): string {
	return "#" + rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");
}

/** `fallbackContrast` on channels. */
function contrastOver(rgb: Rgb): number {
	let c = over(SMOKE, SMOKE_ALPHA, [255, 255, 255]);
	c = over([255, 255, 255], SHEEN_ALPHA, c);
	c = over(rgb, FALLBACK_BAND_ALPHA, c);
	const a = luminance(LABEL);
	const b = luminance(c);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * A hue, darkened toward the smoke just enough that the label keeps
 * `BADGE_MIN_CONTRAST` over the fallback band. Dark hues pass unchanged.
 */
function capHue(hex: string): string {
	const rgb = parseHex(hex);
	if (contrastOver(rgb) >= BADGE_MIN_CONTRAST) return hex;
	let lo = 0;
	let hi = 1;
	for (let i = 0; i < 16; i++) {
		const t = (lo + hi) / 2;
		if (contrastOver(over(SMOKE, t, rgb)) >= BADGE_MIN_CONTRAST) hi = t;
		else lo = t;
	}
	// Rounding to whole channels can only darken by under one step; re-check once.
	let out = over(SMOKE, hi, rgb).map(Math.floor) as unknown as Rgb;
	if (contrastOver(out) < BADGE_MIN_CONTRAST) out = over(SMOKE, Math.min(hi + 0.01, 1), rgb);
	return toHex(out);
}

/**
 * Contrast of the ivory label over the brightest point of the CSS fallback band
 * in `hex` (`#rgb` or `#rrggbb`), on a white page: the worst case, since any
 * darker page darkens the glass.
 */
export function fallbackContrast(hex: string): number {
	return contrastOver(parseHex(hex));
}

/**
 * A hue name or `#rgb` / `#rrggbb` as the CSS fallback band's colour; anything
 * else reads as violet. A hue too bright to keep the label readable over the
 * fallback band is darkened (the glass band caps its own brightness).
 */
export function badgeHue(glow: string | undefined): string {
	const hex = glow?.trim();
	if (glow && HUES[glow]) return capHue(HUES[glow]!);
	if (hex && /^#([\da-f]{3}|[\da-f]{6})$/i.test(hex)) return capHue(hex);
	return HUES.violet!;
}
