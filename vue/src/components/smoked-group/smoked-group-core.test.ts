import { describe, expect, it } from "vitest";
import {
	memberRects,
	rovingIndex,
	SMOKED_GROUP_TRAVEL_STEP,
	travelPlan,
	visualOrder,
} from "./smoked-group-core.js";

const row = [
	{ x: 0, y: 0, width: 90, height: 44 },
	{ x: 90, y: 0, width: 70, height: 44 },
	{ x: 160, y: 0, width: 70, height: 44 },
];

describe("visualOrder", () => {
	// A right-to-left row: DOM item 0 is the rightmost box.
	const rtl = [
		{ x: 200, y: 0, width: 100, height: 44 },
		{ x: 100, y: 0, width: 100, height: 44 },
		{ x: 0, y: 0, width: 100, height: 44 },
	];

	it("sorts a right-to-left row left to right", () => {
		expect(visualOrder(rtl, "horizontal")).toEqual([2, 1, 0]);
		expect(visualOrder(row, "horizontal")).toEqual([0, 1, 2]);
	});

	it("sorts a column top to bottom and keeps ties in the given order", () => {
		const col = [
			{ x: 0, y: 44, width: 160, height: 44 },
			{ x: 0, y: 0, width: 160, height: 44 },
			{ x: 0, y: 0, width: 160, height: 44 },
		];
		expect(visualOrder(col, "vertical")).toEqual([1, 2, 0]);
	});

	it("keeps the slab inside the group once a right-to-left row is sorted", () => {
		const order = visualOrder(rtl, "horizontal");
		const r = memberRects(
			order.map((i) => rtl[i]!),
			"horizontal",
			22
		);
		expect(Math.min(...r.map((b) => b.x))).toBe(0);
		expect(Math.max(...r.map((b) => b.x + b.width))).toBe(300);
	});

	it("enters a right-to-left neighbour at its edge nearest the press once sorted", () => {
		const order = visualOrder(rtl, "horizontal");
		const sorted = order.map((i) => rtl[i]!);
		// Press the rightmost box (DOM 0, visual 2) near its left edge.
		const plan = travelPlan(sorted, order.indexOf(0), 250, 22, "horizontal");
		const middle = plan.find((p) => order[p.index] === 1)!;
		expect(middle.x).toBe(194);
	});
});

describe("memberRects", () => {
	it("pushes inner edges into the neighbours and leaves the two ends alone", () => {
		const r = memberRects(row, "horizontal", 22);
		expect(r[0]).toEqual({ x: 0, y: 0, width: 112, height: 44 });
		expect(r[1]).toEqual({ x: 68, y: 0, width: 114, height: 44 });
		expect(r[2]).toEqual({ x: 138, y: 0, width: 92, height: 44 });
	});

	it("works along the vertical axis", () => {
		const col = [
			{ x: 0, y: 0, width: 160, height: 44 },
			{ x: 0, y: 44, width: 160, height: 44 },
		];
		const r = memberRects(col, "vertical", 10);
		expect(r[0]).toEqual({ x: 0, y: 0, width: 160, height: 54 });
		expect(r[1]).toEqual({ x: 0, y: 34, width: 160, height: 54 });
	});

	it("leaves a lone member and a bad overlap untouched", () => {
		expect(memberRects([row[0]!], "horizontal", 22)).toEqual([row[0]]);
		expect(memberRects(row, "horizontal", Number.NaN)).toEqual(row);
		expect(memberRects(row, "horizontal", -5)).toEqual(row);
	});
});

describe("travelPlan", () => {
	it("lights each other member at its edge nearest the press, one step per member crossed", () => {
		const plan = travelPlan(row, 0, 40, 30, "horizontal");
		expect(plan.map((p) => p.index)).toEqual([1, 2]);
		expect(plan[0]).toMatchObject({ x: 96, y: 30, delay: SMOKED_GROUP_TRAVEL_STEP });
		expect(plan[1]).toMatchObject({ x: 166, delay: 2 * SMOKED_GROUP_TRAVEL_STEP });
	});

	it("travels both ways from a middle member and enters from the near side", () => {
		const plan = travelPlan(row, 1, 120, 10, "horizontal", 50);
		expect(plan).toEqual([
			{ index: 0, x: 84, y: 10, delay: 50 },
			{ index: 2, x: 166, y: 10, delay: 50 },
		]);
	});

	it("clamps the cross-axis point inside the member", () => {
		const col = [
			{ x: 0, y: 0, width: 160, height: 44 },
			{ x: 0, y: 44, width: 160, height: 44 },
		];
		const [relay] = travelPlan(col, 0, 400, 20, "vertical");
		expect(relay).toMatchObject({ index: 1, x: 154, y: 50 });
	});

	it("returns nothing for an unknown member", () => {
		expect(travelPlan(row, -1, 0, 0, "horizontal")).toEqual([]);
		expect(travelPlan(row, 3, 0, 0, "horizontal")).toEqual([]);
	});
});

describe("rovingIndex", () => {
	it("moves along the orientation and wraps", () => {
		expect(rovingIndex("ArrowRight", 0, 3, "horizontal")).toBe(1);
		expect(rovingIndex("ArrowRight", 2, 3, "horizontal")).toBe(0);
		expect(rovingIndex("ArrowLeft", 0, 3, "horizontal")).toBe(2);
		expect(rovingIndex("ArrowDown", 1, 3, "vertical")).toBe(2);
		expect(rovingIndex("ArrowUp", 0, 3, "vertical")).toBe(2);
	});

	it("ignores the cross-axis arrows and other keys", () => {
		expect(rovingIndex("ArrowDown", 0, 3, "horizontal")).toBeNull();
		expect(rovingIndex("ArrowRight", 0, 3, "vertical")).toBeNull();
		expect(rovingIndex("a", 0, 3, "horizontal")).toBeNull();
	});

	it("jumps to the ends with Home and End", () => {
		expect(rovingIndex("Home", 2, 4, "horizontal")).toBe(0);
		expect(rovingIndex("End", 0, 4, "vertical")).toBe(3);
	});

	it("swaps Left and Right in a right-to-left toolbar", () => {
		expect(rovingIndex("ArrowLeft", 0, 3, "horizontal", true)).toBe(1);
		expect(rovingIndex("ArrowRight", 0, 3, "horizontal", true)).toBe(2);
	});

	it("moves from the first member when focus is elsewhere, and does nothing when empty", () => {
		expect(rovingIndex("ArrowRight", -1, 3, "horizontal")).toBe(1);
		expect(rovingIndex("ArrowRight", 0, 0, "horizontal")).toBeNull();
	});
});
