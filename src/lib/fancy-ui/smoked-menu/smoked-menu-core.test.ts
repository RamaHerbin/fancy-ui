import { describe, expect, it } from "vitest";
import {
	SMOKED_MENU_PAD,
	SMOKED_MENU_SUB_GAP,
	smokedMenuLensRect,
	smokedMenuSubGlass,
	smokedMenuSubPlace,
} from "./smoked-menu-core.js";

const viewport = { width: 1200, height: 800 };
const panel = { x: 400, y: 100, width: 220, height: 300 };
const row = { x: 406, y: 180, width: 208, height: 34 };
const size = { width: 180, height: 120 };

describe("smokedMenuSubPlace", () => {
	it("opens on the reading side, first item level with the row", () => {
		const p = smokedMenuSubPlace({ panel, row, rowTop: 80, size, rtl: false, viewport });
		expect(p.side).toBe("right");
		expect(p.box).toEqual({ x: 220 + SMOKED_MENU_SUB_GAP, y: 80 - SMOKED_MENU_PAD, ...size });
		const rtl = smokedMenuSubPlace({ panel, row, rowTop: 80, size, rtl: true, viewport });
		expect(rtl.side).toBe("left");
		expect(rtl.box.x).toBe(-SMOKED_MENU_SUB_GAP - 180);
	});

	it("flips to the other side when the reading side has no room", () => {
		const nearRight = { ...panel, x: 900 };
		expect(
			smokedMenuSubPlace({ panel: nearRight, row, rowTop: 80, size, rtl: false, viewport }).side
		).toBe("left");
	});

	it("slides up when it would run off the bottom", () => {
		const tall = { ...panel, y: 460, height: 330 };
		const low = { ...row, y: 740 };
		const p = smokedMenuSubPlace({
			panel: tall,
			row: low,
			rowTop: 280,
			size,
			rtl: false,
			viewport,
		});
		expect(p.box.y).toBeLessThan(280 - SMOKED_MENU_PAD);
		// Its bottom now lines up with the row's bottom (the "end" alignment).
		expect(460 + p.box.y + 120).toBeCloseTo(740 + 34 + SMOKED_MENU_PAD, 5);
	});
});

describe("smokedMenuSubGlass", () => {
	it("is the whole box when open and a thread on the near edge when not", () => {
		const open = smokedMenuSubGlass({
			side: "right",
			size,
			rowMiddle: 23,
			rowHeight: 34,
			open: true,
		});
		expect(open).toEqual({ x: 0, y: 0, ...size });
		const closed = smokedMenuSubGlass({
			side: "right",
			size,
			rowMiddle: 23,
			rowHeight: 34,
			open: false,
		});
		expect(closed.x).toBe(0);
		expect(closed.width).toBe(2);
		expect(closed.y + closed.height / 2).toBeCloseTo(23, 5);
		const left = smokedMenuSubGlass({
			side: "left",
			size,
			rowMiddle: 23,
			rowHeight: 34,
			open: false,
		});
		expect(left.x).toBe(178);
	});
});

describe("smokedMenuLensRect", () => {
	it("offsets the item by its panel and drops an empty item", () => {
		expect(smokedMenuLensRect({ x: 6, y: 40, width: 200, height: 34 }, { x: 10, y: 52 })).toEqual({
			x: 16,
			y: 92,
			width: 200,
			height: 34,
		});
		expect(smokedMenuLensRect({ x: 0, y: 0, width: 0, height: 0 }, { x: 0, y: 0 })).toBeNull();
		expect(smokedMenuLensRect(null, { x: 0, y: 0 })).toBeNull();
	});
});
