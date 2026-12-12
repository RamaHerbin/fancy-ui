/**
 * Pure logic for SmokedGroup: where each member's glass shape sits, how the
 * press light travels from the pressed member to the others, and where the
 * roving tab stop goes on an arrow key in toolbar mode.
 *
 * Framework-free and DOM-free, so the three framework wrappers share it
 * byte for byte.
 */

export type SmokedGroupOrientation = "horizontal" | "vertical";

/** A box in host-local CSS px. */
export interface SmokedGroupRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Most members that get a glass shape (the engine's shape cap per view). */
export const SMOKED_GROUP_MAX_MEMBERS = 8;

/** Delay between two members as the press light travels, ms. */
export const SMOKED_GROUP_TRAVEL_STEP = 70;

/** How long a relayed light is held before it fades, ms. */
export const SMOKED_GROUP_TRAVEL_HOLD = 90;

/** How far inside a neighbour the relayed light enters, CSS px. */
export const SMOKED_GROUP_TRAVEL_INSET = 6;

/**
 * Indices of `boxes` in visual order along the axis: left to right, or top to
 * bottom. DOM order is not visual order in a right-to-left row, under CSS
 * `order`, or after a keyed reorder, so callers sort with this before
 * `memberRects` and `travelPlan`. Ties keep their given order.
 */
export function visualOrder(
	boxes: readonly SmokedGroupRect[],
	orientation: SmokedGroupOrientation
): number[] {
	const at = (b: SmokedGroupRect) => (orientation === "vertical" ? b.y : b.x);
	return boxes.map((_, i) => i).sort((a, b) => at(boxes[a]!) - at(boxes[b]!) || a - b);
}

/**
 * The shape box of each member. Inner edges are pushed into the neighbour by
 * `overlap` px, so the rounded corners at every joint fall inside the next
 * member's flat face: the union is one slab with straight joints and rounded
 * ends only, never a waist at the seam. Members are given in visual order
 * along the axis.
 */
export function memberRects(
	boxes: readonly SmokedGroupRect[],
	orientation: SmokedGroupOrientation,
	overlap: number
): SmokedGroupRect[] {
	const k = Math.max(0, Number.isFinite(overlap) ? overlap : 0);
	const last = boxes.length - 1;
	return boxes.map((b, i) => {
		const before = i > 0 ? k : 0;
		const after = i < last ? k : 0;
		return orientation === "vertical"
			? { x: b.x, y: b.y - before, width: b.width, height: b.height + before + after }
			: { x: b.x - before, y: b.y, width: b.width + before + after, height: b.height };
	});
}

/** One relay of the press light into another member. */
export interface SmokedGroupRelay {
	/** Index of the member that lights up. */
	index: number;
	/** Where it lights up, host-local CSS px. */
	x: number;
	y: number;
	/** When, ms after the press. */
	delay: number;
}

/**
 * The press light starts at `(x, y)` in member `from` and travels outward:
 * each other member lights up at the edge nearest the press, one step later
 * per member crossed. Members are given in visual order along the axis.
 */
export function travelPlan(
	boxes: readonly SmokedGroupRect[],
	from: number,
	x: number,
	y: number,
	orientation: SmokedGroupOrientation,
	step = SMOKED_GROUP_TRAVEL_STEP
): SmokedGroupRelay[] {
	const out: SmokedGroupRelay[] = [];
	if (from < 0 || from >= boxes.length) return out;
	for (let i = 0; i < boxes.length; i++) {
		if (i === from) continue;
		const b = boxes[i]!;
		const inset = Math.min(SMOKED_GROUP_TRAVEL_INSET, b.width / 2, b.height / 2);
		const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
		let px: number;
		let py: number;
		if (orientation === "vertical") {
			px = clamp(x, b.x + inset, b.x + b.width - inset);
			py = i > from ? b.y + inset : b.y + b.height - inset;
		} else {
			px = i > from ? b.x + inset : b.x + b.width - inset;
			py = clamp(y, b.y + inset, b.y + b.height - inset);
		}
		out.push({ index: i, x: px, y: py, delay: Math.abs(i - from) * step });
	}
	return out.sort((a, b) => a.delay - b.delay || a.index - b.index);
}

/**
 * Roving focus in toolbar mode: the index the key moves to among `count`
 * enabled members, or null when the key is not a navigation key for this
 * orientation. Arrows wrap; Home and End go to the ends. A current index of
 * -1 (focus is not on an enabled member) moves from the first one. In a
 * right-to-left horizontal toolbar, Left and Right swap.
 */
export function rovingIndex(
	key: string,
	current: number,
	count: number,
	orientation: SmokedGroupOrientation,
	rtl = false
): number | null {
	if (count <= 0) return null;
	const base = current < 0 || current >= count ? 0 : current;
	const wrap = (i: number) => ((i % count) + count) % count;
	if (key === "Home") return 0;
	if (key === "End") return count - 1;
	if (orientation === "vertical") {
		if (key === "ArrowDown") return wrap(base + 1);
		if (key === "ArrowUp") return wrap(base - 1);
		return null;
	}
	const forward = rtl ? "ArrowLeft" : "ArrowRight";
	const back = rtl ? "ArrowRight" : "ArrowLeft";
	if (key === forward) return wrap(base + 1);
	if (key === back) return wrap(base - 1);
	return null;
}
