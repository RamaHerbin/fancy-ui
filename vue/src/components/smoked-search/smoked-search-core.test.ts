import { describe, expect, it } from "vitest";
import {
	SMOKED_SEARCH_GAP,
	SMOKED_SEARCH_MAX_HEIGHT,
	SMOKED_SEARCH_PAD,
	SMOKED_SEARCH_ROW,
	SMOKED_SEARCH_ROW_TALL,
	smokedSearchDefaultFilter,
	smokedSearchLayout,
	smokedSearchLensRect,
	smokedSearchMatch,
	smokedSearchMessage,
	smokedSearchPanelHeight,
	smokedSearchResults,
	smokedSearchSide,
} from "./smoked-search-core";

const items = [
	{ value: "a", label: "Apple" },
	{ value: "b", label: "Banana", description: "Yellow" },
	{ value: "c", label: "Cherry", disabled: true },
];

describe("filtering", () => {
	it("matches a contained substring, ignoring case and surrounding space", () => {
		expect(smokedSearchDefaultFilter(items[1]!, "  NAN ")).toBe(true);
		expect(smokedSearchDefaultFilter(items[0]!, "z")).toBe(false);
	});

	it("returns everything for a blank query and the matches otherwise", () => {
		expect(smokedSearchResults(items, "   ")).toHaveLength(3);
		expect(smokedSearchResults(items, "an").map((i) => i.value)).toEqual(["b"]);
		expect(smokedSearchResults(items, "x", () => true)).toHaveLength(3);
	});

	it("finds the first match for highlighting", () => {
		expect(smokedSearchMatch("Banana", "AN")).toEqual({ start: 1, end: 3 });
		expect(smokedSearchMatch("Banana", "")).toBeNull();
		expect(smokedSearchMatch("Banana", "q")).toBeNull();
	});
});

describe("panel geometry", () => {
	it("adds the rows and the padding, and caps at the max height", () => {
		expect(smokedSearchPanelHeight([])).toBe(0);
		expect(smokedSearchPanelHeight(items)).toBe(
			2 * SMOKED_SEARCH_PAD + 2 * SMOKED_SEARCH_ROW + SMOKED_SEARCH_ROW_TALL
		);
		const many = Array.from({ length: 40 }, (_, i) => ({ value: `${i}`, label: `${i}` }));
		expect(smokedSearchPanelHeight(many)).toBe(SMOKED_SEARCH_MAX_HEIGHT);
		expect(smokedSearchPanelHeight(many, 100)).toBe(100);
	});

	it("opens below when it fits, above when only that fits, else on the roomier side", () => {
		expect(smokedSearchSide({ top: 100, bottom: 144 }, 800, 300)).toBe("bottom");
		expect(smokedSearchSide({ top: 600, bottom: 644 }, 800, 300)).toBe("top");
		expect(smokedSearchSide({ top: 200, bottom: 244 }, 400, 300)).toBe("top");
		expect(smokedSearchSide({ top: 100, bottom: 144 }, 300, 300)).toBe("bottom");
	});

	it("lays the open panel under the field, joined across the gap", () => {
		const l = smokedSearchLayout({
			width: 300,
			fieldHeight: 44,
			panelHeight: 200,
			side: "bottom",
			mounted: true,
			open: true,
		});
		expect(l.hostHeight).toBe(44 + SMOKED_SEARCH_GAP + 200);
		expect(l.field).toEqual({ x: 0, y: 0, width: 300, height: 44 });
		expect(l.panel).toEqual({ x: 0, y: 44 + SMOKED_SEARCH_GAP, width: 300, height: 200 });
	});

	it("puts the field under the panel when it opens above", () => {
		const l = smokedSearchLayout({
			width: 300,
			fieldHeight: 44,
			panelHeight: 200,
			side: "top",
			mounted: true,
			open: true,
		});
		expect(l.field.y).toBe(200 + SMOKED_SEARCH_GAP);
		expect(l.panel.y).toBe(0);
	});

	it("keeps a closed panel as a sliver inside the field, deep enough to hide in the union", () => {
		for (const side of ["bottom", "top"] as const) {
			const l = smokedSearchLayout({
				width: 300,
				fieldHeight: 44,
				panelHeight: 200,
				side,
				mounted: true,
				open: false,
			});
			const p = l.panel;
			expect(p.y).toBeGreaterThan(l.field.y);
			expect(p.y + p.height).toBeLessThan(l.field.y + l.field.height);
			expect(p.x).toBeGreaterThanOrEqual(22);
			expect(p.x + p.width).toBeLessThanOrEqual(300 - 22);
		}
		const unmounted = smokedSearchLayout({
			width: 300,
			fieldHeight: 44,
			panelHeight: 200,
			side: "top",
			mounted: false,
			open: false,
		});
		expect(unmounted.hostHeight).toBe(44);
		expect(unmounted.field.y).toBe(0);
	});

	it("clamps the lens to the visible inside of the scrolled panel", () => {
		const panel = { x: 0, y: 52, width: 300, height: 200 };
		const row = { x: 6, y: 46, width: 288, height: 40 };
		expect(smokedSearchLensRect(row, panel, 0)).toEqual({ x: 6, y: 98, width: 288, height: 40 });
		// Scrolled so the row straddles the top: clipped at the inset.
		const clipped = smokedSearchLensRect(row, panel, 60)!;
		expect(clipped.y).toBe(56);
		expect(clipped.height).toBe(52 + 46 - 60 + 40 - 56);
		expect(smokedSearchLensRect(row, panel, 200)).toBeNull();
	});
});

describe("smokedSearchMessage", () => {
	const base = { open: false, count: 0, query: "", loading: false, emptyText: "No results" };
	it("announces the count while open", () => {
		expect(smokedSearchMessage({ ...base, open: true, count: 1 })).toBe("1 result");
		expect(smokedSearchMessage({ ...base, open: true, count: 4 })).toBe("4 results");
	});
	it("announces the empty text for a query with no match, and nothing while loading", () => {
		expect(smokedSearchMessage({ ...base, query: "zz" })).toBe("No results");
		expect(smokedSearchMessage({ ...base, query: "zz", loading: true })).toBe("");
		expect(smokedSearchMessage(base)).toBe("");
	});
});
