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

/** The house glow hues, as the CSS fallback paints them (the `--g-*` tokens). */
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

/** A hue name or `#rgb` / `#rrggbb` as a CSS colour; anything else reads as violet. */
export function badgeHue(glow: string | undefined): string {
	if (glow && HUES[glow]) return HUES[glow]!;
	if (glow && /^#([\da-f]{3}|[\da-f]{6})$/i.test(glow.trim())) return glow.trim();
	return HUES.violet!;
}
