/**
 * Pure geometry for SmokedPopover (and the panels of SmokedMenu): which side
 * of the trigger the panel opens on, where it sits along the trigger, and the
 * glass boxes of one view that holds the trigger, the panel and the neck that
 * joins them.
 *
 * No DOM, no framework, no glass engine: the wrapper measures the trigger, the
 * panel and the viewport and hands plain numbers in. Byte-identical in the
 * three framework trees.
 *
 * Coordinates
 * - `smokedPopoverPlace` works in viewport CSS px (the trigger's client rect).
 * - `smokedPopoverLayout` works relative to the trigger's top-left corner and
 *   returns the host box in those coordinates; every other box it returns is
 *   host-local, which is what the engine's shape rects expect.
 */

export type SmokedPopoverSide = "top" | "bottom" | "left" | "right";
export type SmokedPopoverAlign = "start" | "center" | "end";

export interface SmokedPopoverBox {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface SmokedPopoverSize {
	width: number;
	height: number;
}

/** Distance kept from the viewport edge when placing the panel, CSS px. */
export const SMOKED_POPOVER_MARGIN = 8;
/** Shortest stretch of the trigger the panel always faces, so the neck has room, CSS px. */
export const SMOKED_POPOVER_MIN_OVERLAP = 24;
/** Neck width as a share of the narrower of trigger and panel. */
export const SMOKED_POPOVER_NECK_RATIO = 0.42;
/** Narrowest and widest the open neck gets, CSS px. */
export const SMOKED_POPOVER_NECK_MIN = 12;
export const SMOKED_POPOVER_NECK_MAX = 40;
/** How far the neck sinks into the trigger and into the panel, CSS px. */
export const SMOKED_POPOVER_NECK_BITE = 10;
/** Width of a closed neck or panel: a thread the union with the trigger hides, CSS px. */
export const SMOKED_POPOVER_THREAD = 2;
/** Largest smooth-union radius between trigger, neck and panel, CSS px. */
export const SMOKED_POPOVER_UNION_MAX = 14;
/** Panel pour: a slight overshoot, liquid rather than mechanical. */
export const SMOKED_POPOVER_POUR_FREQUENCY = 3;
export const SMOKED_POPOVER_POUR_DAMPING = 0.7;
/** Neck: slower and calmer than the pour, so it thickens once the panel is out. */
export const SMOKED_POPOVER_NECK_FREQUENCY = 2.2;
export const SMOKED_POPOVER_NECK_DAMPING = 0.9;
/**
 * Retraction: calmer and nearly critically damped, so the panel draws back
 * into the trigger rather than snapping shut; the neck lets go last.
 */
export const SMOKED_POPOVER_RETRACT_FREQUENCY = 2.4;
export const SMOKED_POPOVER_RETRACT_DAMPING = 0.92;
export const SMOKED_POPOVER_NECK_RETRACT_FREQUENCY = 1.9;
export const SMOKED_POPOVER_NECK_RETRACT_DAMPING = 1;
/** How long the panel stays mounted while the glass retracts into the trigger, ms. */
export const SMOKED_POPOVER_RETRACT_MS = 420;

const OPPOSITE: Record<SmokedPopoverSide, SmokedPopoverSide> = {
	top: "bottom",
	bottom: "top",
	left: "right",
	right: "left",
};

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}

function finiteOr(value: number, fallback: number): number {
	return Number.isFinite(value) ? value : fallback;
}

/** Whether `side` runs along the trigger's top or bottom edge. */
export function smokedPopoverIsVertical(side: SmokedPopoverSide): boolean {
	return side === "top" || side === "bottom";
}

/**
 * Smooth-union radius for a gap of `offset` px. Kept under twice the gap, so
 * trigger and panel never melt into one slab across it: only the neck joins
 * them, and the union rounds the neck into both.
 */
export function smokedPopoverUnion(offset: number): number {
	return clamp(finiteOr(offset, 0) * 1.5, 0, SMOKED_POPOVER_UNION_MAX);
}

/** Where the panel starts along the cross axis for `align`, relative to the trigger's start. */
function crossFor(align: SmokedPopoverAlign, triggerLength: number, panelLength: number): number {
	if (align === "start") return 0;
	if (align === "end") return triggerLength - panelLength;
	return (triggerLength - panelLength) / 2;
}

export interface SmokedPopoverPlacement {
	/** The side used: the requested one, or its opposite when only that one has room. */
	side: SmokedPopoverSide;
	/** The alignment used: the requested one, or another that fits the viewport. */
	align: SmokedPopoverAlign;
	/** Panel start minus trigger start along the cross axis, CSS px. */
	cross: number;
}

/**
 * Chooses the side and the cross-axis position of the panel.
 *
 * - Side: the requested side when the panel fits there, else the opposite side
 *   when it fits there, else whichever of the two has more room.
 * - Alignment: the requested one when the panel stays inside the viewport,
 *   else the first of the others that does; if none does, the requested one
 *   slid back inside the viewport.
 * - The panel always faces at least SMOKED_POPOVER_MIN_OVERLAP px of the
 *   trigger (or all of the shorter of the two), so the neck can join them.
 *
 * `viewport` may be infinite (no viewport to fit, as on the server).
 */
export function smokedPopoverPlace(options: {
	trigger: SmokedPopoverBox;
	panel: SmokedPopoverSize;
	side: SmokedPopoverSide;
	align: SmokedPopoverAlign;
	offset: number;
	viewport: SmokedPopoverSize;
	margin?: number;
}): SmokedPopoverPlacement {
	const { trigger: t, panel: p, viewport: vp } = options;
	const margin = options.margin ?? SMOKED_POPOVER_MARGIN;
	const offset = Math.max(finiteOr(options.offset, 0), 0);
	const room: Record<SmokedPopoverSide, number> = {
		top: t.y - offset - margin,
		bottom: vp.height - (t.y + t.height) - offset - margin,
		left: t.x - offset - margin,
		right: vp.width - (t.x + t.width) - offset - margin,
	};
	const requested = options.side;
	const opposite = OPPOSITE[requested];
	const need = smokedPopoverIsVertical(requested) ? p.height : p.width;
	let side = requested;
	if (room[requested] < need) {
		if (room[opposite] >= need) side = opposite;
		else if (room[opposite] > room[requested]) side = opposite;
	}

	const vertical = smokedPopoverIsVertical(side);
	const tStart = vertical ? t.x : t.y;
	const tLength = vertical ? t.width : t.height;
	const pLength = vertical ? p.width : p.height;
	const vLength = vertical ? vp.width : vp.height;
	const fits = (cross: number) =>
		tStart + cross >= margin && tStart + cross + pLength <= vLength - margin;

	const order: SmokedPopoverAlign[] =
		options.align === "start"
			? ["start", "end", "center"]
			: options.align === "end"
				? ["end", "start", "center"]
				: ["center", "start", "end"];
	let align = options.align;
	let cross = crossFor(align, tLength, pLength);
	const fitting = order.find((a) => fits(crossFor(a, tLength, pLength)));
	if (fitting) {
		align = fitting;
		cross = crossFor(fitting, tLength, pLength);
	} else if (Number.isFinite(vLength)) {
		// Too wide for any alignment: slide it back in, start edge first.
		cross = Math.max(Math.min(cross, vLength - margin - pLength - tStart), margin - tStart);
	}

	// Keep the panel facing the trigger, whatever the viewport asked for.
	const overlap = Math.min(SMOKED_POPOVER_MIN_OVERLAP, tLength, pLength);
	cross = clamp(cross, overlap - pLength, tLength - overlap);
	return { side, align, cross };
}

export interface SmokedPopoverLayout {
	/** The host box, relative to the trigger's top-left corner. */
	host: SmokedPopoverBox;
	/** The trigger's box, host-local. */
	trigger: SmokedPopoverBox;
	/** Where the panel element sits, host-local (whether open or retracting). */
	panel: SmokedPopoverBox;
	/** The panel's glass: the panel box when open, a thread inside the trigger when not. */
	panelGlass: SmokedPopoverBox;
	/** The neck between trigger and panel, host-local: open, or a thread inside the trigger. */
	neck: SmokedPopoverBox;
}

/**
 * Lays out one view holding the trigger, the panel and the neck.
 *
 * The host is the bounding box of trigger and panel. A closed panel (and its
 * neck) is a thread just inside the trigger's edge, centred on the neck: the
 * union with the trigger hides it, and the layout springs pour it out from
 * there and draw it back in.
 */
export function smokedPopoverLayout(options: {
	trigger: SmokedPopoverSize;
	panel: SmokedPopoverSize;
	side: SmokedPopoverSide;
	cross: number;
	offset: number;
	open: boolean;
}): SmokedPopoverLayout {
	const tw = Math.max(finiteOr(options.trigger.width, 0), 0);
	const th = Math.max(finiteOr(options.trigger.height, 0), 0);
	const pw = Math.max(finiteOr(options.panel.width, 0), 0);
	const ph = Math.max(finiteOr(options.panel.height, 0), 0);
	const offset = Math.max(finiteOr(options.offset, 0), 0);
	const cross = finiteOr(options.cross, 0);
	const side = options.side;
	const vertical = smokedPopoverIsVertical(side);

	// Everything below is relative to the trigger's top-left corner, then
	// shifted into the host.
	let panel: SmokedPopoverBox;
	if (side === "bottom") panel = { x: cross, y: th + offset, width: pw, height: ph };
	else if (side === "top") panel = { x: cross, y: -offset - ph, width: pw, height: ph };
	else if (side === "right") panel = { x: tw + offset, y: cross, width: pw, height: ph };
	else panel = { x: -offset - pw, y: cross, width: pw, height: ph };

	const x0 = Math.min(0, panel.x);
	const y0 = Math.min(0, panel.y);
	const x1 = Math.max(tw, panel.x + pw);
	const y1 = Math.max(th, panel.y + ph);
	const host = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
	const shift = (b: SmokedPopoverBox): SmokedPopoverBox => ({
		x: b.x - x0,
		y: b.y - y0,
		width: b.width,
		height: b.height,
	});

	// The neck crosses the gap where trigger and panel face each other,
	// centred on the trigger when it can be.
	const tLength = vertical ? tw : th;
	const pLength = vertical ? pw : ph;
	const lo = Math.max(0, cross);
	const hi = Math.min(tLength, cross + pLength);
	const facing = Math.max(hi - lo, 0);
	const openWidth = Math.min(
		clamp(
			Math.min(tLength, pLength) * SMOKED_POPOVER_NECK_RATIO,
			SMOKED_POPOVER_NECK_MIN,
			SMOKED_POPOVER_NECK_MAX
		),
		facing
	);
	const centre =
		facing > 0 ? clamp(tLength / 2, lo + openWidth / 2, hi - openWidth / 2) : tLength / 2;
	const thickness = vertical ? th : tw;
	const bite = Math.min(SMOKED_POPOVER_NECK_BITE, thickness / 2);
	const thread = SMOKED_POPOVER_THREAD;
	const open = options.open && pw > 0 && ph > 0;

	// Along the main axis: [start, end] measured outward from the trigger's
	// edge facing the panel (0 = that edge).
	const neckSpan = open
		? [-bite, offset + Math.min(SMOKED_POPOVER_NECK_BITE, pLength / 2)]
		: [-bite, 0];
	const neckWidth = open ? openWidth : thread;
	const neck = mainCross(
		side,
		tw,
		th,
		neckSpan[0]!,
		neckSpan[1]!,
		centre - neckWidth / 2,
		neckWidth
	);

	let panelGlass: SmokedPopoverBox;
	if (open) panelGlass = panel;
	else {
		// A thread across the neck, halfway into the trigger.
		const at = -thickness / 2;
		panelGlass = mainCross(
			side,
			tw,
			th,
			at - thread / 2,
			at + thread / 2,
			centre - openWidth / 2,
			openWidth
		);
	}

	return {
		host,
		trigger: shift({ x: 0, y: 0, width: tw, height: th }),
		panel: shift(panel),
		panelGlass: shift(panelGlass),
		neck: shift(neck),
	};
}

/**
 * A box given along the main axis (distances out from the trigger's edge
 * facing `side`) and the cross axis (from the trigger's start), in the
 * trigger's coordinates.
 */
function mainCross(
	side: SmokedPopoverSide,
	tw: number,
	th: number,
	from: number,
	to: number,
	crossStart: number,
	crossLength: number
): SmokedPopoverBox {
	const length = Math.max(to - from, 0);
	if (side === "bottom") return { x: crossStart, y: th + from, width: crossLength, height: length };
	if (side === "top") return { x: crossStart, y: -to, width: crossLength, height: length };
	if (side === "right") return { x: tw + from, y: crossStart, width: length, height: crossLength };
	return { x: -to, y: crossStart, width: length, height: crossLength };
}
