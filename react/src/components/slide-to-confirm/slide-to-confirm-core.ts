/**
 * Pure drag maths and state machine for SlideToConfirm.
 *
 * Offsets are measured along the track from its start edge (the left edge in
 * a left-to-right page, the right edge in a right-to-left one), so the drag,
 * the threshold and the release decision read the same in both directions;
 * only the conversion to a physical box flips. No DOM, no framework, no
 * glass engine. Byte-identical in the three framework trees.
 */

export type SlideToConfirmState = "idle" | "armed" | "dragging" | "confirmed";

export type SlideToConfirmEvent =
	| { type: "activate" }
	| { type: "timeout" }
	| { type: "escape" }
	| { type: "drag-start" }
	| { type: "drag-end"; confirm: boolean }
	| { type: "reset" };

/** Gap between the thumb and the track edge, CSS px. */
export const SLIDE_INSET = 4;
/** Fraction of the travel past which a release confirms. */
export const SLIDE_DEFAULT_THRESHOLD = 0.9;
/** Pointer travel (CSS px) before a press becomes a drag rather than a click. */
export const SLIDE_DRAG_SLOP = 4;
/** An armed thumb disarms by itself this long after focus leaves it (ms). */
export const SLIDE_ARM_TIMEOUT = 4000;
/** How far an armed thumb leans toward the end, as a fraction of the travel. */
export const SLIDE_ARM_NUDGE = 0.12;
/** Spring back to the start (frequency Hz, damping ratio): one soft overshoot. */
export const SLIDE_RETURN_SPRING = [2.8, 0.58] as const;
/** Travel to the end or to the armed lean: quick, no overshoot past the end. */
export const SLIDE_SEND_SPRING = [3.6, 0.9] as const;

/** A threshold outside 0.5..1, or not a number, falls back to the default. */
export function slideThreshold(threshold: unknown): number {
	return typeof threshold === "number" && threshold >= 0.5 && threshold <= 1
		? threshold
		: SLIDE_DEFAULT_THRESHOLD;
}

/** How far the thumb can travel, CSS px (never negative). */
export function slideTravel(trackWidth: number, thumbWidth: number, inset = SLIDE_INSET): number {
	return Math.max(0, trackWidth - 2 * inset - thumbWidth);
}

/**
 * The thumb offset for a drag that started at `start` and has moved the
 * pointer by `dx` physical px. In a right-to-left track a move to the left
 * advances the thumb. Clamped to 0..travel.
 */
export function slideDragOffset(start: number, dx: number, travel: number, rtl = false): number {
	const next = start + (rtl ? -dx : dx);
	return Math.min(Math.max(Number.isFinite(next) ? next : 0, 0), Math.max(travel, 0));
}

/** Offset → progress 0..1 (0 when there is no room to travel). */
export function slideProgress(offset: number, travel: number): number {
	return travel > 0 ? Math.min(Math.max(offset / travel, 0), 1) : 0;
}

/** What a release does: confirm at or past the threshold, otherwise return. */
export function slideRelease(progress: number, threshold: number): "confirm" | "return" {
	return progress >= slideThreshold(threshold) ? "confirm" : "return";
}

/** The thumb's physical box in track-local CSS px. */
export function slideThumbRect(
	offset: number,
	track: { width: number; height: number },
	thumb: { width: number; height: number },
	rtl = false,
	inset = SLIDE_INSET
): { x: number; y: number; width: number; height: number } {
	const x = rtl ? track.width - inset - thumb.width - offset : inset + offset;
	return { x, y: (track.height - thumb.height) / 2, width: thumb.width, height: thumb.height };
}

/**
 * Distance from the track's start edge to the thumb's trailing edge, CSS px:
 * the label is hidden up to this edge so it never shows through the glass.
 */
export function slideLabelEdge(offset: number, thumbWidth: number, inset = SLIDE_INSET): number {
	return inset + offset + thumbWidth;
}

/**
 * The state machine. Activation (click, Enter, Space) arms, a second one
 * confirms; Escape or the timeout disarm; a drag ends in confirm or return.
 * A confirmed control ignores everything but `reset`.
 */
export function slideReduce(
	state: SlideToConfirmState,
	event: SlideToConfirmEvent
): SlideToConfirmState {
	if (event.type === "reset") return "idle";
	switch (state) {
		case "idle":
			if (event.type === "activate") return "armed";
			if (event.type === "drag-start") return "dragging";
			return state;
		case "armed":
			if (event.type === "activate") return "confirmed";
			if (event.type === "timeout" || event.type === "escape") return "idle";
			if (event.type === "drag-start") return "dragging";
			return state;
		case "dragging":
			if (event.type === "drag-end") return event.confirm ? "confirmed" : "idle";
			if (event.type === "escape") return "idle";
			return state;
		default:
			return state;
	}
}
