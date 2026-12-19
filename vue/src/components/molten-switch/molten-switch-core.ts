/**
 * Pure maths for MoltenSwitch: prop normalisation, track geometry, the thumb
 * position for a state, pointer-drag decisions, keyboard intent, the page
 * theme from a background colour, and the scene handed to the molten engine.
 *
 * Positions are physical: 0 is the track's left end, 1 its right end. In a
 * right-to-left page "on" sits at the left, so only the mapping between the
 * checked state and a position flips. No DOM, no framework, no engine import.
 * Byte-identical in the three framework trees.
 */

export type MoltenSwitchSize = "sm" | "md" | "lg";

/** The page the switch sits on: picked from what is behind it, or fixed. */
export type MoltenSwitchTheme = "auto" | "dark" | "light";

export interface MoltenSwitchMetrics {
	/** Track width, CSS px. */
	width: number;
	/** Track height, CSS px. */
	height: number;
}

export const MOLTEN_SWITCH_SIZES: Readonly<Record<MoltenSwitchSize, MoltenSwitchMetrics>> =
	Object.freeze({
		sm: { width: 50, height: 24 },
		md: { width: 66, height: 30 },
		lg: { width: 88, height: 40 },
	});

/** The thumb's diameter as a fraction of the track height (the engine draws the same lens). */
export const MOLTEN_SWITCH_THUMB = 0.86;

/** A pointer must travel this far (CSS px) along the track before a press becomes a drag. */
export const MOLTEN_SWITCH_DRAG_THRESHOLD = 5;

/** A background lighter than this relative luminance reads as a light page. */
export const MOLTEN_SWITCH_LIGHT_LUMINANCE = 0.42;

/** The scene the switch hands the engine; structurally a molten scene spec. */
export interface MoltenSwitchScene {
	kind: "switch";
	thumb: number;
	droplets: boolean;
	hue: number | null;
	reflection: boolean;
	theme: "dark" | "light";
	reducedMotion: boolean;
}

export interface MoltenSwitchSceneInput {
	checked: boolean;
	rtl?: boolean;
	hue?: number | null;
	hueChecked?: number | null;
	droplets?: boolean;
	reflection?: boolean;
	theme: "dark" | "light";
	reducedMotion?: boolean;
}

export function normaliseSwitchSize(size: unknown): MoltenSwitchSize {
	return size === "sm" || size === "lg" ? size : "md";
}

export function switchMetrics(size: unknown): MoltenSwitchMetrics {
	return MOLTEN_SWITCH_SIZES[normaliseSwitchSize(size)];
}

export function normaliseSwitchTheme(theme: unknown): MoltenSwitchTheme {
	return theme === "dark" || theme === "light" ? theme : "auto";
}

/** Degrees wrapped to [0, 360); null when absent or not a finite number. */
export function normaliseSwitchHue(hue: unknown): number | null {
	if (typeof hue !== "number" || !Number.isFinite(hue)) return null;
	return ((hue % 360) + 360) % 360;
}

/** The hue to paint: `hueChecked` while on (when given), `hue` otherwise; null = theme default. */
export function resolveSwitchHue(
	hue: unknown,
	hueChecked: unknown,
	checked: boolean
): number | null {
	const on = normaliseSwitchHue(hueChecked);
	return checked && on !== null ? on : normaliseSwitchHue(hue);
}

/** How far the thumb centre travels between the two ends, CSS px. */
export function switchTravel(m: MoltenSwitchMetrics): number {
	return Math.max(0, m.width - m.height);
}

/** The thumb diameter, CSS px. */
export function switchThumbSize(m: MoltenSwitchMetrics): number {
	return m.height * MOLTEN_SWITCH_THUMB;
}

/** The physical thumb position (0 left, 1 right) for a state. */
export function switchThumbFraction(checked: boolean, rtl = false): number {
	return checked !== rtl ? 1 : 0;
}

/** The state a physical thumb position lands on: the nearer end wins, a tie keeps `fallback`. */
export function switchCheckedAt(fraction: number, rtl = false, fallback = false): boolean {
	if (!Number.isFinite(fraction) || fraction === 0.5) return fallback;
	const right = fraction > 0.5;
	return right !== rtl;
}

/** The thumb centre in CSS px from the track's left edge, at a physical position. */
export function switchThumbX(fraction: number, m: MoltenSwitchMetrics): number {
	const f = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
	return m.height / 2 + f * switchTravel(m);
}

/** The thumb position while dragging: where it started plus the pointer's travel, clamped. */
export function switchDragFraction(start: number, dx: number, m: MoltenSwitchMetrics): number {
	const travel = switchTravel(m);
	const s = Number.isFinite(start) ? start : 0;
	if (travel <= 0 || !Number.isFinite(dx)) return Math.min(1, Math.max(0, s));
	return Math.min(1, Math.max(0, s + dx / travel));
}

/** Whether a pointer that moved `dx` px along the track is a drag rather than a click. */
export function switchIsDrag(dx: number, threshold = MOLTEN_SWITCH_DRAG_THRESHOLD): boolean {
	return Number.isFinite(dx) && Math.abs(dx) >= threshold;
}

/** Keys that toggle a focused switch. A held key repeats nothing. */
export function switchKeyToggles(key: string, repeat = false): boolean {
	return !repeat && (key === " " || key === "Spacebar" || key === "Enter");
}

/** Parses `rgb()` / `rgba()` as computed styles serialise them; null for anything else. */
export function parseCssRgb(value: string): [number, number, number, number] | null {
	const m = /^rgba?\(\s*([^)]+)\)$/i.exec(value.trim());
	const body = m?.[1];
	if (!body) return null;
	const parts = body
		.replace(/\s*\/\s*/, " ")
		.split(/[\s,]+/)
		.filter((p) => p.length > 0);
	if (parts.length < 3) return null;
	const nums = parts.slice(0, 4).map((p, i) => {
		const n = Number.parseFloat(p);
		if (!Number.isFinite(n)) return Number.NaN;
		if (p.endsWith("%")) return i < 3 ? (n / 100) * 255 : n / 100;
		return n;
	});
	const [r = Number.NaN, g = Number.NaN, b = Number.NaN, a = 1] = nums;
	if (![r, g, b, a].every(Number.isFinite)) return null;
	return [r, g, b, Math.min(1, Math.max(0, a))];
}

/** WCAG relative luminance of an sRGB colour given in 0..255 channels. */
export function relativeLuminance(r: number, g: number, b: number): number {
	const lin = (c: number) => {
		const s = Math.min(1, Math.max(0, c / 255));
		return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * The page theme from the first opaque background behind the switch, or null
 * when the colour cannot be read or is mostly transparent.
 */
export function themeFromBackground(value: string): "dark" | "light" | null {
	const c = parseCssRgb(value);
	if (!c || c[3] < 0.5) return null;
	return relativeLuminance(c[0], c[1], c[2]) > MOLTEN_SWITCH_LIGHT_LUMINANCE ? "light" : "dark";
}

/** A fixed theme wins; `auto` takes what was detected, dark when nothing was. */
export function resolveSwitchTheme(
	theme: unknown,
	detected: "dark" | "light" | null
): "dark" | "light" {
	const t = normaliseSwitchTheme(theme);
	return t === "auto" ? (detected ?? "dark") : t;
}

/** The scene for a state. The engine sheds droplets on its own when `thumb` changes. */
export function buildSwitchScene(input: MoltenSwitchSceneInput): MoltenSwitchScene {
	return {
		kind: "switch",
		thumb: switchThumbFraction(input.checked, input.rtl ?? false),
		droplets: input.droplets ?? true,
		hue: resolveSwitchHue(input.hue, input.hueChecked, input.checked),
		reflection: input.reflection ?? false,
		theme: input.theme === "light" ? "light" : "dark",
		reducedMotion: input.reducedMotion ?? false,
	};
}
