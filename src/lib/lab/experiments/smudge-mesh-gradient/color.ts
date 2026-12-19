/**
 * Colour helpers: sRGB hex <-> OKLab, OKLCh crossfades, and the four pin palettes.
 * Every palette lists one colour per pin slot (8), in the same compositional
 * roles: 0 light, 1 bright mid, 2 dominant, 3 deep, 4 second mid, 5 accent,
 * 6 pale accent, 7 third mid. The first six carry the default composition.
 */

export const MAX_PINS = 8;

export const PALETTE_NAMES = ["sea", "dusk", "citrus", "orchid"] as const;
export type PaletteName = (typeof PALETTE_NAMES)[number];

export const PALETTES: Record<PaletteName, readonly string[]> = {
	sea: ["#dff4ff", "#22c8f0", "#1748ff", "#0a2ee0", "#2f8cff", "#ff8fc0", "#ffb6d5", "#16b4ee"],
	dusk: ["#ffd0a8", "#ff5d8a", "#6b2fe0", "#2b1670", "#d93ad0", "#ff7a3d", "#ffb08a", "#9b3cff"],
	citrus: ["#fff3a3", "#ffb300", "#ff8a00", "#ff5a12", "#ffd21a", "#ff7314", "#ffe766", "#ffa31a"],
	orchid: ["#ffd3f4", "#ff5fd0", "#8a2cff", "#4a1fd6", "#c43cff", "#ff8be0", "#f0b8ff", "#6c4dff"],
};

export function isPaletteName(value: unknown): value is PaletteName {
	return typeof value === "string" && (PALETTE_NAMES as readonly string[]).includes(value);
}

/** CSS conic swatch for a palette chip (first four roles). */
export function swatch(name: PaletteName): string {
	const c = PALETTES[name];
	return `conic-gradient(from 200deg, ${c[2]}, ${c[1]}, ${c[0]}, ${c[5]}, ${c[2]})`;
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

export function hexToOklab(hex: string): [number, number, number] {
	const n = parseInt(hex.slice(1), 16);
	const r = toLinear(((n >> 16) & 255) / 255);
	const g = toLinear(((n >> 8) & 255) / 255);
	const b = toLinear((n & 255) / 255);
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	return [
		0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
		0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
	];
}

export function oklabToCss(L: number, a: number, b: number): string {
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const ch = (v: number) => Math.round(Math.min(1, Math.max(0, toGamma(v))) * 255);
	const r = ch(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
	const g = ch(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
	const bl = ch(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
	return `rgb(${r} ${g} ${bl})`;
}

/** Packed OKLab triplets for every pin slot of a palette. */
export function paletteLab(name: PaletteName): Float32Array {
	const out = new Float32Array(MAX_PINS * 3);
	PALETTES[name].forEach((hex, i) => out.set(hexToOklab(hex), i * 3));
	return out;
}

/**
 * Interpolate one pin between two OKLab colours through OKLCh (shortest hue
 * arc), so a crossfade from blue to yellow sweeps through green-cyan instead
 * of collapsing through grey.
 */
export function mixLch(
	from: Float32Array,
	to: Float32Array,
	i: number,
	t: number,
	out: Float32Array
) {
	const o = i * 3;
	const ca = Math.hypot(from[o + 1], from[o + 2]);
	const cb = Math.hypot(to[o + 1], to[o + 2]);
	const ha = Math.atan2(from[o + 2], from[o + 1]);
	let dh = Math.atan2(to[o + 2], to[o + 1]) - ha;
	if (dh > Math.PI) dh -= Math.PI * 2;
	if (dh < -Math.PI) dh += Math.PI * 2;
	const c = ca + (cb - ca) * t;
	const h = ha + dh * t;
	out[o] = from[o] + (to[o] - from[o]) * t;
	out[o + 1] = c * Math.cos(h);
	out[o + 2] = c * Math.sin(h);
}
