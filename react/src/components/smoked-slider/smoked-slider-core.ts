/**
 * Pure geometry for SmokedSlider: value to fraction, the thumb's glass box
 * and the lit fill under the glass.
 *
 * The native range input sits over the track and decides the value; this
 * module only places the glass where the browser places its own thumb. A
 * native thumb of width `t` on a track of width `w` has its centre at
 * `t/2 + f·(w − t)` from the start edge, `f` being the value's fraction; the
 * start edge is the left one in a left-to-right page and the right one in a
 * right-to-left page. No DOM, no framework, no glass engine. Byte-identical
 * in the three framework trees.
 */

export interface SliderBox {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface SliderSize {
	width: number;
	height: number;
}

/** The thumb at rest, CSS px: a glass pill. Also the native thumb's hit box. */
export const SLIDER_THUMB: Readonly<SliderSize> = Object.freeze({ width: 30, height: 20 });
/** The thumb while held, CSS px: opened into a lens. */
export const SLIDER_THUMB_OPEN: Readonly<SliderSize> = Object.freeze({ width: 44, height: 32 });
/** Height of the glass track, CSS px. */
export const SLIDER_TRACK_HEIGHT = 12;
/** Height of the slider's box (room for the opened lens), CSS px. */
export const SLIDER_HEIGHT = SLIDER_THUMB_OPEN.height;
/** Gap the engine keeps between a lens and the end of its body, CSS px. */
export const SLIDER_LENS_INSET = 4;
/** The thumb's motion when it moves by itself (a key, a bound value): frequency Hz, damping. */
export const SLIDER_MOVE_SPRING = [5, 0.82] as const;
/** Opening into a lens and closing back to a pill: frequency Hz, damping (a small overshoot). */
export const SLIDER_OPEN_SPRING = [4.2, 0.6] as const;

/** A finite number, or `fallback`. */
function num(v: number, fallback: number): number {
	return Number.isFinite(v) ? v : fallback;
}

/** `value` clamped to `[min, max]`; `min` when the range is empty or a value is not a number. */
export function sliderClamp(value: number, min: number, max: number): number {
	const lo = num(min, 0);
	const hi = Math.max(lo, num(max, lo));
	return Math.min(hi, Math.max(lo, num(value, lo)));
}

/** Digits after the decimal point in `n`, exponent notation included. */
function decimals(n: number): number {
	const [mantissa = "", exponent] = String(n).toLowerCase().split("e");
	const frac = mantissa.split(".")[1]?.length ?? 0;
	return Math.max(0, frac - Number(exponent ?? 0));
}

/**
 * `value` on the step grid, as a native range input rounds it: clamped to
 * `[min, max]`, rounded to the nearest `min + n·step` (a tie goes up), and
 * never past the last step that fits under `max`. A `step` that is not a
 * positive number counts as 1, as the browser's default. The result is
 * rounded to the decimals of `min` and `step`, so `0.1 + 0.2` lands on `0.3`.
 */
export function sliderSnap(value: number, min: number, max: number, step: number): number {
	const lo = num(min, 0);
	const hi = Math.max(lo, num(max, lo));
	const s = Number.isFinite(step) && step > 0 ? step : 1;
	const v = sliderClamp(value, lo, hi);
	let n = Math.round((v - lo) / s);
	// A tiny tolerance so a float quotient such as 2.9999999999999996 counts as 3.
	const last = Math.floor((hi - lo) / s + 1e-9);
	if (n > last) n = last;
	const places = Math.min(20, Math.max(decimals(lo), decimals(s)));
	return Number((lo + n * s).toFixed(places));
}

/** Where `value` sits between `min` and `max`, 0..1 (0 for an empty range). */
export function sliderFraction(value: number, min: number, max: number): number {
	const lo = num(min, 0);
	const hi = num(max, lo);
	if (!(hi > lo)) return 0;
	return (sliderClamp(value, lo, hi) - lo) / (hi - lo);
}

/**
 * Distance of the thumb's centre from the track's start edge, CSS px,
 * exactly where a native thumb of `thumbWidth` sits.
 */
export function sliderThumbOffset(
	fraction: number,
	trackWidth: number,
	thumbWidth: number
): number {
	const f = Math.min(1, Math.max(0, num(fraction, 0)));
	const room = Math.max(0, trackWidth - thumbWidth);
	return thumbWidth / 2 + f * room;
}

/** A start-edge offset to a physical x (from the left edge). */
export function sliderPhysicalX(offset: number, trackWidth: number, rtl = false): number {
	return rtl ? trackWidth - offset : offset;
}

/**
 * The thumb's glass box, track-local CSS px. `centre` is the physical x of the
 * thumb's centre; `open` 0..1 blends the pill into the lens (a spring may take
 * it a little past 1 or below 0). The box is kept `inset` px inside the track
 * ends, so an opened lens at either end slides in rather than being squashed.
 */
export function sliderThumbRect(
	centre: number,
	open: number,
	track: SliderSize,
	inset = SLIDER_LENS_INSET
): SliderBox {
	const k = num(open, 0);
	const width = Math.max(
		2,
		SLIDER_THUMB.width + (SLIDER_THUMB_OPEN.width - SLIDER_THUMB.width) * k
	);
	const height = Math.max(
		2,
		SLIDER_THUMB.height + (SLIDER_THUMB_OPEN.height - SLIDER_THUMB.height) * k
	);
	const half = Math.min(width / 2, Math.max(0, track.width / 2 - inset));
	const lo = inset + half;
	const hi = track.width - inset - half;
	const cx = hi >= lo ? Math.min(hi, Math.max(lo, num(centre, lo))) : track.width / 2;
	return { x: cx - width / 2, y: (track.height - height) / 2, width, height };
}

/** The glass track's box, track-local CSS px: full width, centred vertically. */
export function sliderTrackRect(track: SliderSize, height = SLIDER_TRACK_HEIGHT): SliderBox {
	const h = Math.min(height, track.height);
	return { x: 0, y: (track.height - h) / 2, width: track.width, height: h };
}

/**
 * The lit fill, track-local CSS px: from the start edge of the track to the
 * thumb's centre at physical x `centre`.
 */
export function sliderFillRect(
	centre: number,
	track: SliderSize,
	rtl = false,
	height = SLIDER_TRACK_HEIGHT
): SliderBox {
	const c = Math.min(track.width, Math.max(0, num(centre, 0)));
	const t = sliderTrackRect(track, height);
	return rtl
		? { x: c, y: t.y, width: track.width - c, height: t.height }
		: { x: 0, y: t.y, width: c, height: t.height };
}
