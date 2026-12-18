/**
 * Pure rules and geometry for SmokedAccordion.
 *
 * No DOM, no framework, no glass engine: the wrapper measures the items and
 * hands plain boxes in, and gets tile rects, open values and focus indices
 * back. Byte-identical in the three framework trees.
 *
 * The look: every item is a glass tile. Closed neighbours sit joined as one
 * slab (their inner edges pushed past the corner radius into each other, so a
 * hard union draws no joint). An open item parts from the slab: its tile stands
 * alone with a gap on both sides, and its height overshoots a little before it
 * settles. The gap itself is real layout (a margin on the open item), so the
 * page around the accordion moves exactly as the glass does.
 */

/** How many items may be open at once. */
export type SmokedAccordionType = "single" | "multiple";

/** One value (`""` for none) or a list, depending on the type. */
export type SmokedAccordionValue = string | string[];

export interface SmokedAccordionBox {
	x: number;
	y: number;
	width: number;
	height: number;
}

/**
 * An item value as it goes into an element id. `aria-controls` and
 * `aria-labelledby` split on whitespace, so a value such as `"billing info"`
 * is encoded; distinct values stay distinct.
 */
export function smokedAccordionIdPart(value: string): string {
	return encodeURIComponent(value);
}

/** Most items drawn on one glass view (the engine's shape cap). */
export const SMOKED_ACCORDION_MAX_TILES = 8;
/** Space around an open tile, CSS px. The wrapper's CSS margin must match it. */
export const SMOKED_ACCORDION_GAP = 10;
/** Tile layout spring: frequency (Hz) and damping ratio. Barely overshoots on its own. */
export const SMOKED_ACCORDION_FREQUENCY = 3.4;
export const SMOKED_ACCORDION_DAMPING = 0.82;
/** Extra height an opening tile reaches before it settles: a share of its growth … */
export const SMOKED_ACCORDION_OVERSHOOT = 0.06;
/** … never more than this, CSS px (the open tile's gap is the room it bulges into). */
export const SMOKED_ACCORDION_OVERSHOOT_MAX = 8;
/** How long the overshoot target is held before the tile settles, ms. */
export const SMOKED_ACCORDION_OVERSHOOT_HOLD = 140;

// ---- open state ---------------------------------------------------------------

/** `value` read as the list of open item values, whatever the type. */
export function smokedAccordionOpen(
	type: SmokedAccordionType,
	value: SmokedAccordionValue | undefined | null
): string[] {
	if (type === "multiple") return Array.isArray(value) ? [...value] : value ? [value] : [];
	if (Array.isArray(value)) return value[0] ? [value[0]] : [];
	return value ? [value] : [];
}

/** The `value` an accordion of this type emits for a list of open item values. */
export function smokedAccordionValueFor(
	type: SmokedAccordionType,
	open: readonly string[]
): SmokedAccordionValue {
	return type === "multiple" ? [...open] : (open[0] ?? "");
}

/** Whether the open item `item` may be closed. */
export function smokedAccordionCanClose(type: SmokedAccordionType, collapsible: boolean): boolean {
	return type === "multiple" || collapsible;
}

/**
 * The open values after toggling `item`, or `null` when nothing changes (the
 * open item of a single accordion that is not `collapsible`).
 */
export function smokedAccordionToggle(
	type: SmokedAccordionType,
	collapsible: boolean,
	open: readonly string[],
	item: string
): string[] | null {
	if (open.includes(item)) {
		if (!smokedAccordionCanClose(type, collapsible)) return null;
		return open.filter((v) => v !== item);
	}
	return type === "multiple" ? [...open, item] : [item];
}

// ---- keyboard -------------------------------------------------------------------

/**
 * Where a key moves focus among `count` enabled triggers, from index `from`.
 * Up / Down wrap, Home / End jump to the ends. Returns -1 for any other key or
 * when there is nothing to focus.
 */
export function smokedAccordionMove(count: number, from: number, key: string): number {
	if (count <= 0) return -1;
	const base = from < 0 ? 0 : from;
	switch (key) {
		case "ArrowDown":
			return from < 0 ? 0 : (base + 1) % count;
		case "ArrowUp":
			return from < 0 ? count - 1 : (base - 1 + count) % count;
		case "Home":
			return 0;
		case "End":
			return count - 1;
		default:
			return -1;
	}
}

// ---- geometry ---------------------------------------------------------------------

/**
 * Whether items `i` and `i + 1` are joined into one slab: both closed and
 * touching (less than half the gap between them).
 */
export function smokedAccordionJoined(
	boxes: readonly SmokedAccordionBox[],
	open: readonly boolean[],
	i: number
): boolean {
	const a = boxes[i];
	const b = boxes[i + 1];
	if (!a || !b || open[i] || open[i + 1]) return false;
	return b.y - (a.y + a.height) < SMOKED_ACCORDION_GAP / 2;
}

/**
 * The tile of each item, host-local CSS px. A tile is its item's box; an edge
 * joined to a closed neighbour is pushed `overlap` px into it (the corner
 * radius), so a hard union draws one slab with a straight, invisible joint.
 * An open tile, or an edge next to an open tile, keeps its own box: the gap
 * in the layout is the gap in the glass.
 */
export function smokedAccordionTiles(
	boxes: readonly SmokedAccordionBox[],
	open: readonly boolean[],
	overlap: number
): SmokedAccordionBox[] {
	const k = Math.max(0, Number.isFinite(overlap) ? overlap : 0);
	return boxes.map((b, i) => {
		const before = i > 0 && smokedAccordionJoined(boxes, open, i - 1) ? k : 0;
		const after = smokedAccordionJoined(boxes, open, i) ? k : 0;
		return { x: b.x, y: b.y - before, width: b.width, height: b.height + before + after };
	});
}

/**
 * How far past its settled height an opening tile reaches, CSS px: a share of
 * the growth, capped. 0 when the tile shrinks or does not move.
 */
export function smokedAccordionOvershoot(fromHeight: number, toHeight: number): number {
	const grow = toHeight - fromHeight;
	if (!(grow > 0) || !Number.isFinite(grow)) return 0;
	return Math.min(grow * SMOKED_ACCORDION_OVERSHOOT, SMOKED_ACCORDION_OVERSHOOT_MAX);
}

/** `tile` with its bottom edge pushed `amount` px further: the overshoot target. */
export function smokedAccordionStretch(
	tile: SmokedAccordionBox,
	amount: number
): SmokedAccordionBox {
	const a = Math.max(0, Number.isFinite(amount) ? amount : 0);
	return { ...tile, height: tile.height + a };
}

/**
 * Where each item's content sits relative to where it was, CSS px: the
 * offset to start a slide from so the text moves with its glass instead of
 * jumping to the new layout. `before` and `after` are top edges, in the same
 * order; an item that just appeared has no offset.
 */
export function smokedAccordionShift(
	before: readonly (number | undefined)[],
	after: readonly number[]
): number[] {
	return after.map((y, i) => {
		const was = before[i];
		return was === undefined || !Number.isFinite(was) ? 0 : was - y;
	});
}
