import { describe, expect, it } from "vitest";
import {
	SMOKED_ACCORDION_GAP,
	SMOKED_ACCORDION_OVERSHOOT_MAX,
	smokedAccordionIdPart,
	smokedAccordionJoined,
	smokedAccordionMove,
	smokedAccordionOpen,
	smokedAccordionOvershoot,
	smokedAccordionShift,
	smokedAccordionStretch,
	smokedAccordionTiles,
	smokedAccordionToggle,
	smokedAccordionValueFor,
} from "./smoked-accordion-core.js";

const box = (y: number, height = 56) => ({ x: 0, y, width: 400, height });

describe("smoked-accordion-core: open state", () => {
	it("reads value as a list for both types", () => {
		expect(smokedAccordionOpen("single", "a")).toEqual(["a"]);
		expect(smokedAccordionOpen("single", "")).toEqual([]);
		expect(smokedAccordionOpen("single", ["a", "b"])).toEqual(["a"]);
		expect(smokedAccordionOpen("multiple", "a")).toEqual(["a"]);
		expect(smokedAccordionOpen("multiple", ["a", "b"])).toEqual(["a", "b"]);
		expect(smokedAccordionOpen("multiple", undefined)).toEqual([]);
	});

	it("emits a string for single and a list for multiple", () => {
		expect(smokedAccordionValueFor("single", [])).toBe("");
		expect(smokedAccordionValueFor("single", ["b"])).toBe("b");
		expect(smokedAccordionValueFor("multiple", ["a", "b"])).toEqual(["a", "b"]);
	});

	it("toggles: single replaces, multiple adds, a locked item stays", () => {
		expect(smokedAccordionToggle("single", false, ["a"], "b")).toEqual(["b"]);
		expect(smokedAccordionToggle("single", false, ["a"], "a")).toBeNull();
		expect(smokedAccordionToggle("single", true, ["a"], "a")).toEqual([]);
		expect(smokedAccordionToggle("multiple", false, ["a"], "b")).toEqual(["a", "b"]);
		expect(smokedAccordionToggle("multiple", false, ["a", "b"], "a")).toEqual(["b"]);
	});
});

describe("smoked-accordion-core: keys", () => {
	it("moves with wrapping arrows and jumps with Home / End", () => {
		expect(smokedAccordionMove(3, 0, "ArrowDown")).toBe(1);
		expect(smokedAccordionMove(3, 2, "ArrowDown")).toBe(0);
		expect(smokedAccordionMove(3, 0, "ArrowUp")).toBe(2);
		expect(smokedAccordionMove(3, 1, "Home")).toBe(0);
		expect(smokedAccordionMove(3, 1, "End")).toBe(2);
		expect(smokedAccordionMove(3, 1, "ArrowRight")).toBe(-1);
		expect(smokedAccordionMove(0, 0, "ArrowDown")).toBe(-1);
	});
});

describe("smoked-accordion-core: geometry", () => {
	it("joins touching closed neighbours, never an open one", () => {
		const boxes = [box(0), box(56), box(112 + SMOKED_ACCORDION_GAP, 120)];
		expect(smokedAccordionJoined(boxes, [false, false, true], 0)).toBe(true);
		expect(smokedAccordionJoined(boxes, [false, false, true], 1)).toBe(false);
		expect(smokedAccordionJoined(boxes, [false, false, false], 2)).toBe(false);
		// Closed but apart: not joined.
		expect(smokedAccordionJoined([box(0), box(80)], [false, false], 0)).toBe(false);
	});

	it("pushes joined edges into each other by the overlap and keeps open tiles to their box", () => {
		const boxes = [box(0), box(56), box(122, 140), box(272)];
		const tiles = smokedAccordionTiles(boxes, [false, false, true, false], 18);
		expect(tiles[0]).toEqual({ x: 0, y: 0, width: 400, height: 56 + 18 });
		expect(tiles[1]).toEqual({ x: 0, y: 56 - 18, width: 400, height: 56 + 18 });
		expect(tiles[2]).toEqual(boxes[2]);
		expect(tiles[3]).toEqual(boxes[3]);
	});

	it("treats a bad overlap as none", () => {
		const tiles = smokedAccordionTiles([box(0), box(56)], [false, false], Number.NaN);
		expect(tiles.map((t) => t.height)).toEqual([56, 56]);
	});

	it("overshoots a share of the growth, capped, and never when shrinking", () => {
		expect(smokedAccordionOvershoot(56, 106)).toBeCloseTo(3);
		expect(smokedAccordionOvershoot(56, 600)).toBe(SMOKED_ACCORDION_OVERSHOOT_MAX);
		expect(smokedAccordionOvershoot(200, 56)).toBe(0);
		expect(smokedAccordionOvershoot(56, Number.POSITIVE_INFINITY)).toBe(0);
	});

	it("stretches only the bottom edge", () => {
		expect(smokedAccordionStretch(box(10, 100), 6)).toEqual({
			x: 0,
			y: 10,
			width: 400,
			height: 106,
		});
		expect(smokedAccordionStretch(box(10, 100), -4).height).toBe(100);
	});

	it("gives each item the offset back to where it was", () => {
		expect(smokedAccordionShift([0, 56, 112], [0, 186, 242])).toEqual([0, -130, -130]);
		expect(smokedAccordionShift([undefined, 56], [0, 56])).toEqual([0, 0]);
	});
});

describe("smoked-accordion-core: ids", () => {
	it("keeps whitespace out of an id and keeps distinct values distinct", () => {
		expect(smokedAccordionIdPart("billing")).toBe("billing");
		expect(smokedAccordionIdPart("billing info")).not.toMatch(/\s/);
		expect(smokedAccordionIdPart("a\tb\nc")).not.toMatch(/\s/);
		expect(smokedAccordionIdPart("a b")).not.toBe(smokedAccordionIdPart("a%20b"));
	});
});
