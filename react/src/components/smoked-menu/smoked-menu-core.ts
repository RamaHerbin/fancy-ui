/**
 * Pure geometry for SmokedMenu: where a submenu opens beside the row that
 * opened it, the glass of a submenu as it pours out of that row, and the lens
 * box under the active item. The root panel is laid out by
 * `smoked-popover-core.ts` (the same trigger, neck and panel as SmokedPopover).
 *
 * No DOM, no framework, no glass engine. Byte-identical in the three
 * framework trees.
 */

import {
	smokedPopoverPlace,
	type SmokedPopoverBox,
	type SmokedPopoverSize,
} from "../smoked-popover/smoked-popover-core.js";

export type SmokedMenuSubSide = "left" | "right";

/** Padding inside a menu panel, around the items, CSS px. */
export const SMOKED_MENU_PAD = 6;
/** Gap between a panel and the submenu it opens, CSS px. */
export const SMOKED_MENU_SUB_GAP = 6;
/** Corner radius of a menu panel's glass, CSS px. */
export const SMOKED_MENU_RADIUS = 16;
/** Corner radius of the active-item lens, CSS px. */
export const SMOKED_MENU_LENS_RADIUS = 10;
/** Held light of the active-item lens, 0..1. */
export const SMOKED_MENU_LENS_LIGHT = 0.9;
/** Lens light for a destructive item: a rose hue instead of the menu's glow. */
export const SMOKED_MENU_DESTRUCTIVE_HUE = "#fb7185";
/** Active-item lens: quick and nearly critically damped, it follows the keys. */
export const SMOKED_MENU_LENS_FREQUENCY = 5;
export const SMOKED_MENU_LENS_DAMPING = 0.84;
/** Submenu pour. */
export const SMOKED_MENU_SUB_FREQUENCY = 3.4;
export const SMOKED_MENU_SUB_DAMPING = 0.74;
/** How long a submenu stays mounted while its glass draws back into its row, ms. */
export const SMOKED_MENU_SUB_RETRACT_MS = 260;
/** Pointer intent delays for submenus, ms. */
export const SMOKED_MENU_OPEN_INTENT_MS = 150;
export const SMOKED_MENU_CLOSE_INTENT_MS = 200;

export interface SmokedMenuSubPlacement {
	side: SmokedMenuSubSide;
	/** Submenu box relative to the parent panel's top-left corner. */
	box: SmokedPopoverBox;
}

/**
 * Places a submenu beside its parent panel, level with the row that opens it
 * (its first item faces that row): on the reading side (`right`, or `left` in
 * a right-to-left context) when it fits, otherwise on the side with room, and
 * slid up when it would run off the bottom of the viewport.
 *
 * `panel` and `row` are viewport rects; `rowTop` is the row's offset from the
 * top of the parent panel.
 */
export function smokedMenuSubPlace(options: {
	panel: SmokedPopoverBox;
	row: SmokedPopoverBox;
	rowTop: number;
	size: SmokedPopoverSize;
	rtl: boolean;
	viewport: SmokedPopoverSize;
	gap?: number;
	pad?: number;
}): SmokedMenuSubPlacement {
	const gap = options.gap ?? SMOKED_MENU_SUB_GAP;
	const pad = options.pad ?? SMOKED_MENU_PAD;
	const { panel, row, size } = options;
	const place = smokedPopoverPlace({
		trigger: { x: panel.x, width: panel.width, y: row.y - pad, height: row.height + 2 * pad },
		panel: size,
		side: options.rtl ? "left" : "right",
		align: "start",
		offset: gap,
		viewport: options.viewport,
	});
	const side: SmokedMenuSubSide = place.side === "left" ? "left" : "right";
	return {
		side,
		box: {
			x: side === "right" ? panel.width + gap : -gap - size.width,
			y: options.rowTop - pad + place.cross,
			width: size.width,
			height: size.height,
		},
	};
}

/**
 * A submenu's glass, local to its own box: the whole box when open, else a
 * thread on the edge that faces the row, level with the row's middle, which
 * the layout spring pours out from and draws back into.
 */
export function smokedMenuSubGlass(options: {
	side: SmokedMenuSubSide;
	size: SmokedPopoverSize;
	/** The row's middle, relative to the submenu's top. */
	rowMiddle: number;
	rowHeight: number;
	open: boolean;
}): SmokedPopoverBox {
	const { width, height } = options.size;
	if (options.open && width > 0 && height > 0) return { x: 0, y: 0, width, height };
	const h = Math.max(options.rowHeight * 0.6, 2);
	return {
		x: options.side === "right" ? 0 : Math.max(width - 2, 0),
		y: options.rowMiddle - h / 2,
		width: 2,
		height: h,
	};
}

/**
 * The lens under the active item, in the view's host-local px: the item's box
 * offset by where its panel sits in the host. Null without an item.
 */
export function smokedMenuLensRect(
	item: SmokedPopoverBox | null,
	panelOrigin: { x: number; y: number }
): SmokedPopoverBox | null {
	if (!item || item.width <= 0 || item.height <= 0) return null;
	return {
		x: panelOrigin.x + item.x,
		y: panelOrigin.y + item.y,
		width: item.width,
		height: item.height,
	};
}
