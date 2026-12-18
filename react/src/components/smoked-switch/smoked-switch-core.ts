/**
 * Pure geometry for SmokedSwitch: track sizes, knob travel and the knob's
 * glass box at a given progress.
 *
 * Progress runs 0 (off) to 1 (on) along the track from its start edge (left
 * in a left-to-right page, right in a right-to-left one); only the conversion
 * to a physical box flips. A spring may carry progress a little past either
 * end: the box follows it, and the engine squashes a lens that overshoots its
 * body, which is the settle you see. No DOM, no framework, no glass engine.
 * Byte-identical in the three framework trees.
 */

export type SmokedSwitchSize = "sm" | "md" | "lg";

export interface SmokedSwitchMetrics {
	/** Track width, CSS px. */
	width: number;
	/** Track height, CSS px. */
	height: number;
	/** Knob diameter at rest, CSS px. */
	knob: number;
}

/** Gap between the knob and the track edge, CSS px (the engine keeps a lens 4 px inside its body). */
export const SWITCH_INSET = 4;

export const SMOKED_SWITCH_SIZES: Readonly<Record<SmokedSwitchSize, SmokedSwitchMetrics>> =
	Object.freeze({
		sm: { width: 40, height: 22, knob: 22 - 2 * SWITCH_INSET },
		md: { width: 52, height: 28, knob: 28 - 2 * SWITCH_INSET },
		lg: { width: 64, height: 34, knob: 34 - 2 * SWITCH_INSET },
	});

/** The knob's crossing (frequency Hz, damping ratio): one small overshoot into the far end. */
export const SWITCH_SPRING = [2.8, 0.62] as const;

/**
 * How far the knob stretches along the track per px/s of speed, and the most
 * it may stretch as a fraction of its diameter. A moving drop of glass, not a
 * rigid disc.
 */
export const SWITCH_STRETCH_GAIN = 0.03;
export const SWITCH_STRETCH_MAX = 0.32;

/** Progress past which the knob stops swelling and starts to settle. */
export const SWITCH_SWELL_UNTIL = 0.5;

export function switchMetrics(size: unknown): SmokedSwitchMetrics {
	return SMOKED_SWITCH_SIZES[size as SmokedSwitchSize] ?? SMOKED_SWITCH_SIZES.md;
}

/** How far the knob's centre travels between off and on, CSS px. */
export function switchTravel(m: SmokedSwitchMetrics, inset = SWITCH_INSET): number {
	return Math.max(0, m.width - 2 * inset - m.knob);
}

/** The knob's stretch along the track for a speed in px/s, CSS px. */
export function switchStretch(speed: number, knob: number): number {
	const s = Math.abs(Number.isFinite(speed) ? speed : 0) * SWITCH_STRETCH_GAIN;
	return Math.min(s, knob * SWITCH_STRETCH_MAX);
}

/**
 * The knob's box in track-local CSS px at `progress` (0 off, 1 on), moving at
 * `speed` px/s along the track. A stretched knob keeps its area: it grows
 * along the track and thins across it by a third of the stretch.
 */
export function switchKnobRect(
	progress: number,
	m: SmokedSwitchMetrics,
	rtl = false,
	speed = 0,
	inset = SWITCH_INSET
): { x: number; y: number; width: number; height: number } {
	const p = Number.isFinite(progress) ? progress : 0;
	const offset = p * switchTravel(m, inset);
	const stretch = switchStretch(speed, m.knob);
	const width = m.knob + stretch;
	const height = m.knob - stretch / 3;
	const centre = rtl ? m.width - inset - m.knob / 2 - offset : inset + m.knob / 2 + offset;
	return { x: centre - width / 2, y: (m.height - height) / 2, width, height };
}

/** Where the track lights from while on: the centre of the knob's resting box at the on end. */
export function switchGlowPoint(
	m: SmokedSwitchMetrics,
	rtl = false,
	inset = SWITCH_INSET
): { x: number; y: number } {
	const r = switchKnobRect(1, m, rtl, 0, inset);
	return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}
