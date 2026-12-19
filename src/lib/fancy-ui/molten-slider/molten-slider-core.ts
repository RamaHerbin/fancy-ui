/**
 * Pure logic for MoltenSlider: prop normalisation, value maths on the step
 * grid, keyboard maths, pointer-to-value maths and the scene the molten engine
 * is sent.
 *
 * The slider's geometry follows the engine's: the thumb is a disc as tall as
 * the slider, so its centre travels from `height / 2` to `width − height / 2`.
 * The thumb fraction the engine is sent is physical (0 left, 1 right); in a
 * right-to-left page the value fraction is flipped. In hue mode the bar is
 * painted with the hue wheel from left to right whatever the direction, so the
 * slider stays physical there.
 *
 * No DOM, no framework, no engine import. Byte-identical in the three
 * framework trees.
 */

export type MoltenSliderMode = "value" | "hue";
export type MoltenSliderTheme = "dark" | "light";
export type MoltenSliderThemePreference = MoltenSliderTheme | "auto";

/** The slider box's height, CSS px. The thumb is a disc of this diameter. */
export const MOLTEN_SLIDER_HEIGHT = 36;
/** Bar thickness as a share of the slider's height (mirrors the shader's bar radius). */
export const MOLTEN_SLIDER_BAR = 0.53;
/** Default liquid hue, degrees, on a dark page (mirrors the engine's default). */
export const MOLTEN_SLIDER_HUE_DARK = 324;
/** Default liquid hue, degrees, on a light page (mirrors the engine's default). */
export const MOLTEN_SLIDER_HUE_LIGHT = 56;
/** A hue-mode slider always spans the full wheel, degrees. */
export const MOLTEN_SLIDER_HUE_RANGE = Object.freeze({ min: 0, max: 360 });
/** Page keys move by this share of the range, rounded to the step grid. */
export const MOLTEN_SLIDER_PAGE_SHARE = 0.1;

export interface MoltenSliderRange {
	min: number;
	max: number;
	step: number;
}

/** What MoltenSlider sends the molten engine: a `MoltenSceneSpec` for a slider. */
export interface MoltenSliderScene {
	kind: "slider";
	thumb: number;
	drag: number;
	huePaint: boolean;
	hue: number | null;
	theme: MoltenSliderTheme;
	reflection: boolean;
	reducedMotion: boolean;
}

export interface MoltenSliderSceneInput {
	/** Value fraction of the range, 0..1 (start edge to end edge). */
	fraction: number;
	/** A pointer holds the thumb. */
	held: boolean;
	mode: MoltenSliderMode;
	/** The snapped value, read in hue mode as the tint angle. */
	value: number;
	/** The tint in value mode, degrees; absent or null for the theme's default. */
	hue?: number | null;
	theme: MoltenSliderTheme;
	reflection: boolean;
	reducedMotion: boolean;
	rtl: boolean;
}

function finite(v: unknown): v is number {
	return typeof v === "number" && Number.isFinite(v);
}

function clamp(v: number, lo: number, hi: number): number {
	return Math.min(hi, Math.max(lo, v));
}

/** Digits after the decimal point, exponent notation included. */
function places(n: number): number {
	const [body = "", exp = "0"] = String(n).toLowerCase().split("e");
	const tail = body.split(".")[1] ?? "";
	return Math.max(0, tail.length - Number(exp));
}

/**
 * The range the slider really uses. Hue mode is fixed to 0..360. Otherwise a
 * min that is not a number is 0, a max below min collapses to min, and a step
 * that is not a positive number is 1, as a native range input reads them.
 */
export function moltenSliderRange(
	mode: MoltenSliderMode,
	min: number | undefined,
	max: number | undefined,
	step: number | undefined
): MoltenSliderRange {
	const s = finite(step) && step > 0 ? step : 1;
	if (mode === "hue") return { ...MOLTEN_SLIDER_HUE_RANGE, step: s };
	const lo = finite(min) ? min : 0;
	const hi = finite(max) ? Math.max(lo, max) : Math.max(lo, 100);
	return { min: lo, max: hi, step: s };
}

/**
 * `value` on the step grid: clamped, rounded to the nearest `min + n·step`
 * (ties go up), never past the last step under `max`, and rounded to the
 * decimals of `min` and `step` so float noise never leaks out. A value that is
 * not a number lands on `min`.
 */
export function moltenSliderSnap(value: number, range: MoltenSliderRange): number {
	const { min, max, step } = range;
	const v = finite(value) ? clamp(value, min, max) : min;
	const last = Math.floor((max - min) / step + 1e-9);
	const n = Math.min(last, Math.round((v - min) / step));
	const digits = Math.min(20, Math.max(places(min), places(step)));
	return Number((min + n * step).toFixed(digits));
}

/** Where `value` sits in the range, 0..1 (0 for an empty range). */
export function moltenSliderFraction(value: number, range: MoltenSliderRange): number {
	const span = range.max - range.min;
	if (!(span > 0)) return 0;
	return clamp(((finite(value) ? value : range.min) - range.min) / span, 0, 1);
}

/** Does this slider run right to left? Hue mode never does: its wheel is physical. */
export function moltenSliderRtl(mode: MoltenSliderMode, direction: string): boolean {
	return mode === "value" && direction === "rtl";
}

/** The thumb's physical fraction (0 left, 1 right) for a value fraction. */
export function moltenSliderThumbFraction(fraction: number, rtl: boolean): number {
	const f = clamp(finite(fraction) ? fraction : 0, 0, 1);
	return rtl ? 1 - f : f;
}

/** The value at a fraction of the range, on the step grid. */
export function moltenSliderValueAt(fraction: number, range: MoltenSliderRange): number {
	const f = clamp(finite(fraction) ? fraction : 0, 0, 1);
	return moltenSliderSnap(range.min + f * (range.max - range.min), range);
}

/**
 * The value fraction under a pointer at client x `x`, for a slider whose box
 * starts at `left` and is `width` wide, its thumb `thumb` wide.
 */
export function moltenSliderFractionAt(
	x: number,
	left: number,
	width: number,
	thumb: number,
	rtl: boolean
): number {
	const room = width - thumb;
	if (!(room > 0) || !finite(x)) return 0;
	const f = clamp((x - left - thumb / 2) / room, 0, 1);
	return rtl ? 1 - f : f;
}

/** The thumb centre's client x, for a physical fraction. */
export function moltenSliderThumbCentre(
	physical: number,
	left: number,
	width: number,
	thumb: number
): number {
	return left + thumb / 2 + clamp(physical, 0, 1) * Math.max(0, width - thumb);
}

/**
 * How far from the thumb centre a press landed, CSS px, when it landed on the
 * thumb (so grabbing it does not make it jump); 0 for a press on the bar.
 */
export function moltenSliderGrabOffset(x: number, centre: number, thumb: number): number {
	const d = x - centre;
	return Math.abs(d) <= thumb / 2 ? d : 0;
}

/** The page-key increment: a tenth of the range on the step grid, never under one step. */
export function moltenSliderPageStep(range: MoltenSliderRange): number {
	const raw = (range.max - range.min) * MOLTEN_SLIDER_PAGE_SHARE;
	return Math.max(range.step, Math.round(raw / range.step) * range.step);
}

/**
 * The value after `key`, or null when the key does not move the slider.
 * Arrows move by one step (left and right follow the reading direction),
 * PageUp / PageDown by a page, Home / End go to the ends.
 */
export function moltenSliderKey(
	key: string,
	value: number,
	range: MoltenSliderRange,
	rtl: boolean
): number | null {
	const v = moltenSliderSnap(value, range);
	const forward = rtl ? -1 : 1;
	let next: number;
	switch (key) {
		case "ArrowRight":
			next = v + range.step * forward;
			break;
		case "ArrowLeft":
			next = v - range.step * forward;
			break;
		case "ArrowUp":
			next = v + range.step;
			break;
		case "ArrowDown":
			next = v - range.step;
			break;
		case "PageUp":
			next = v + moltenSliderPageStep(range);
			break;
		case "PageDown":
			next = v - moltenSliderPageStep(range);
			break;
		case "Home":
			next = range.min;
			break;
		case "End":
			next = range.max;
			break;
		default:
			return null;
	}
	return moltenSliderSnap(next, range);
}

/** A hue in degrees wrapped to [0, 360), or null when it is not a number. */
export function moltenSliderHue(hue: number | null | undefined): number | null {
	if (!finite(hue)) return null;
	return ((hue % 360) + 360) % 360;
}

/** The hue angle, degrees, at a value fraction of a hue slider: left 0°, right 360°. */
export function moltenSliderHueAngle(fraction: number): number {
	return clamp(finite(fraction) ? fraction : 0, 0, 1) * 360;
}

/**
 * The hue the material is tinted with, degrees: the current angle in hue
 * mode, otherwise `hue`, otherwise the theme's default.
 */
export function moltenSliderTint(
	mode: MoltenSliderMode,
	value: number,
	hue: number | null | undefined,
	theme: MoltenSliderTheme
): number {
	if (mode === "hue") return moltenSliderHue(value) ?? 0;
	return (
		moltenSliderHue(hue) ?? (theme === "light" ? MOLTEN_SLIDER_HUE_LIGHT : MOLTEN_SLIDER_HUE_DARK)
	);
}

/**
 * The page's theme. An explicit preference wins; `"auto"` reads the root
 * element's own claim (`rootDark`: true dark, false light, null silent), then
 * the system's colour scheme.
 */
export function moltenSliderTheme(
	preference: MoltenSliderThemePreference | undefined,
	rootDark: boolean | null,
	prefersDark: boolean
): MoltenSliderTheme {
	if (preference === "dark" || preference === "light") return preference;
	if (rootDark !== null) return rootDark ? "dark" : "light";
	return prefersDark ? "dark" : "light";
}

/** The root element's theme claim from its class list and `data-theme`. */
export function moltenSliderRootDark(className: string, dataTheme: string | null): boolean | null {
	if (dataTheme === "dark") return true;
	if (dataTheme === "light") return false;
	const tokens = className.split(/\s+/);
	if (tokens.includes("dark")) return true;
	if (tokens.includes("light")) return false;
	return null;
}

/** `aria-valuetext`: the caller's formatter, degrees in hue mode, nothing otherwise. */
export function moltenSliderValueText(
	value: number,
	mode: MoltenSliderMode,
	format?: (value: number) => string
): string | undefined {
	if (format) return format(value);
	if (mode === "hue") return `${Math.round(value)} degrees`;
	return undefined;
}

/** The scene MoltenSlider sends the engine. */
export function moltenSliderScene(input: MoltenSliderSceneInput): MoltenSliderScene {
	const hueMode = input.mode === "hue";
	return {
		kind: "slider",
		thumb: moltenSliderThumbFraction(input.fraction, hueMode ? false : input.rtl),
		drag: input.held ? 1 : 0,
		huePaint: hueMode,
		hue: hueMode ? (moltenSliderHue(input.value) ?? 0) : moltenSliderHue(input.hue),
		theme: input.theme,
		reflection: input.reflection,
		reducedMotion: input.reducedMotion,
	};
}
