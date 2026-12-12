/**
 * Pure logic for SmokedSearch: filtering, the panel's geometry (its height
 * from the results, which side of the field it opens on, the glass boxes of
 * the field, the panel and the active-row lens) and the live announcement.
 *
 * No DOM, no framework, no glass engine: the wrapper measures the field and
 * the viewport and hands plain numbers in. Byte-identical in the three
 * framework trees.
 */

export interface SmokedSearchItem {
	value: string;
	label: string;
	/** A second, quieter line under the label. */
	description?: string;
	disabled?: boolean;
}

export type SmokedSearchFilter = (item: SmokedSearchItem, query: string) => boolean;

export interface SmokedSearchBox {
	x: number;
	y: number;
	width: number;
	height: number;
}

export type SmokedSearchSide = "bottom" | "top";

/** Space between the field and the panel, CSS px. The smooth union bridges it. */
export const SMOKED_SEARCH_GAP = 8;
/** Padding inside the panel, around the rows, CSS px. */
export const SMOKED_SEARCH_PAD = 6;
/** Height of a row with a label only, CSS px. */
export const SMOKED_SEARCH_ROW = 40;
/** Height of a row with a label and a description, CSS px. */
export const SMOKED_SEARCH_ROW_TALL = 56;
/** Tallest the panel grows before it scrolls, CSS px. */
export const SMOKED_SEARCH_MAX_HEIGHT = 320;
/** Distance kept from the viewport edge when choosing a side, CSS px. */
export const SMOKED_SEARCH_VIEWPORT_MARGIN = 8;
/** Margin between the active-row lens and the panel's top and bottom, CSS px. */
export const SMOKED_SEARCH_LENS_INSET = 4;
/** Panel pour: a slight overshoot, liquid rather than mechanical. */
export const SMOKED_SEARCH_POUR_FREQUENCY = 3.2;
export const SMOKED_SEARCH_POUR_DAMPING = 0.74;
/** Active-row lens: quicker and nearly critically damped, it follows the keys. */
export const SMOKED_SEARCH_LENS_FREQUENCY = 4.6;
export const SMOKED_SEARCH_LENS_DAMPING = 0.86;
/** How long the panel stays mounted while the glass retracts into the field, ms. */
export const SMOKED_SEARCH_RETRACT_MS = 340;

/** Case-insensitive "label contains query". */
export const smokedSearchDefaultFilter: SmokedSearchFilter = (item, query) =>
	item.label.toLowerCase().includes(query.trim().toLowerCase());

/** The items to show for `query`: every item for a blank query, else the filtered ones. */
export function smokedSearchResults(
	items: readonly SmokedSearchItem[],
	query: string,
	filter: SmokedSearchFilter = smokedSearchDefaultFilter
): SmokedSearchItem[] {
	if (query.trim() === "") return items.slice();
	return items.filter((item) => filter(item, query));
}

/** Height of one row. */
export function smokedSearchRowHeight(item: SmokedSearchItem): number {
	return item.description ? SMOKED_SEARCH_ROW_TALL : SMOKED_SEARCH_ROW;
}

/** Panel height for these results: rows plus padding, capped at `maxHeight`; 0 without results. */
export function smokedSearchPanelHeight(
	results: readonly SmokedSearchItem[],
	maxHeight = SMOKED_SEARCH_MAX_HEIGHT
): number {
	if (results.length === 0) return 0;
	let h = 2 * SMOKED_SEARCH_PAD;
	for (const item of results) h += smokedSearchRowHeight(item);
	return Math.max(Math.min(h, maxHeight), 0);
}

/**
 * Which side of the field the panel opens on: below when it fits, above when
 * only that fits, otherwise the side with more room.
 */
export function smokedSearchSide(
	field: { top: number; bottom: number },
	viewportHeight: number,
	panelHeight: number,
	gap = SMOKED_SEARCH_GAP,
	margin = SMOKED_SEARCH_VIEWPORT_MARGIN
): SmokedSearchSide {
	const below = viewportHeight - field.bottom - gap - margin;
	const above = field.top - gap - margin;
	if (below >= panelHeight) return "bottom";
	if (above >= panelHeight) return "top";
	return above > below ? "top" : "bottom";
}

export interface SmokedSearchLayout {
	/** Host height while the panel is mounted (field alone otherwise). */
	hostHeight: number;
	/** Glass box of the field, host-local. */
	field: SmokedSearchBox;
	/** Glass box of the panel, host-local: its full box when open, a sliver inside the field when not. */
	panel: SmokedSearchBox;
}

/**
 * Glass boxes in host-local CSS px. The host stacks the field and, while
 * `mounted`, the panel (below the field, or above it for `side: "top"`).
 * A closed panel is a thin sliver centred in the field: the union with the
 * field hides it, and the layout spring pours it out from there.
 */
export function smokedSearchLayout(options: {
	width: number;
	fieldHeight: number;
	panelHeight: number;
	side: SmokedSearchSide;
	mounted: boolean;
	open: boolean;
	gap?: number;
}): SmokedSearchLayout {
	const gap = options.gap ?? SMOKED_SEARCH_GAP;
	const w = Math.max(options.width, 0);
	const fh = Math.max(options.fieldHeight, 0);
	const ph = options.mounted ? Math.max(options.panelHeight, 0) : 0;
	const top = options.mounted && options.side === "top";
	const fieldY = top ? ph + gap : 0;
	const field = { x: 0, y: fieldY, width: w, height: fh };
	const hostHeight = options.mounted ? fh + gap + ph : fh;
	let panel: SmokedSearchBox;
	if (options.mounted && options.open && ph > 0) {
		panel = { x: 0, y: top ? 0 : fh + gap, width: w, height: ph };
	} else {
		// Inset by the field's half-height so the union never bulges the rim.
		const inset = Math.min(fh / 2 + 2, w / 2);
		panel = { x: inset, y: fieldY + fh / 2 - 1, width: Math.max(w - 2 * inset, 0), height: 2 };
	}
	return { hostHeight, field, panel };
}

/**
 * The lens box for the active row, host-local: the row's box in the scrolled
 * panel, clamped to the panel's visible inside. Null when the row is scrolled
 * out of sight.
 */
export function smokedSearchLensRect(
	row: { x: number; y: number; width: number; height: number },
	panel: SmokedSearchBox,
	scrollTop: number,
	inset = SMOKED_SEARCH_LENS_INSET
): SmokedSearchBox | null {
	const top = panel.y + inset;
	const bottom = panel.y + panel.height - inset;
	const y0 = Math.max(panel.y + row.y - scrollTop, top);
	const y1 = Math.min(panel.y + row.y - scrollTop + row.height, bottom);
	if (y1 - y0 < 4) return null;
	return { x: panel.x + row.x, y: y0, width: row.width, height: y1 - y0 };
}

/** What the live region says: the result count, the empty text, or nothing. */
export function smokedSearchMessage(options: {
	open: boolean;
	count: number;
	query: string;
	loading: boolean;
	emptyText: string;
}): string {
	if (options.loading) return "";
	if (options.open) return options.count === 1 ? "1 result" : `${options.count} results`;
	if (options.query.trim() !== "" && options.count === 0) return options.emptyText;
	return "";
}

/** Where `query` first matches `label`, case-insensitively, for highlighting. */
export function smokedSearchMatch(
	label: string,
	query: string
): { start: number; end: number } | null {
	const q = query.trim().toLowerCase();
	if (!q) return null;
	const start = label.toLowerCase().indexOf(q);
	return start < 0 ? null : { start, end: start + q.length };
}
