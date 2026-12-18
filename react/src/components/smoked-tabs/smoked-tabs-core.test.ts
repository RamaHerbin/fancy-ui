import { describe, expect, it } from "vitest";
import {
	SMOKED_TABS_LENS_INSET,
	smokedTabsIndexOf,
	smokedTabsLensRect,
	smokedTabsMove,
	smokedTabsTabStop,
	type SmokedTabsOption,
} from "./smoked-tabs-core";

const opts = (...disabled: boolean[]): SmokedTabsOption[] =>
	disabled.map((d, i) => ({ value: `v${i}`, label: `L${i}`, disabled: d }));

describe("smokedTabsLensRect", () => {
	const track = { width: 300, height: 44 };

	it("returns the option's box when it sits inside the track", () => {
		expect(smokedTabsLensRect({ x: 80, y: 4, width: 70, height: 36 }, track)).toEqual({
			x: 80,
			y: 4,
			width: 70,
			height: 36,
		});
	});

	it("clamps an option that touches or overflows an end", () => {
		const r = smokedTabsLensRect({ x: 0, y: 0, width: 60, height: 44 }, track);
		expect(r).toEqual({
			x: SMOKED_TABS_LENS_INSET,
			y: SMOKED_TABS_LENS_INSET,
			width: 60 - SMOKED_TABS_LENS_INSET,
			height: 44 - 2 * SMOKED_TABS_LENS_INSET,
		});
		const end = smokedTabsLensRect({ x: 260, y: 4, width: 80, height: 36 }, track);
		expect(end.x + end.width).toBe(track.width - SMOKED_TABS_LENS_INSET);
	});

	it("works the same in a right-to-left track (boxes are physical)", () => {
		// In RTL the first option sits at the right end: same clamp.
		const r = smokedTabsLensRect({ x: 230, y: 4, width: 70, height: 36 }, track);
		expect(r.x + r.width).toBe(296);
		expect(r.x).toBe(230);
	});

	it("collapses to the centre of a track too small for the inset", () => {
		expect(
			smokedTabsLensRect({ x: 0, y: 0, width: 6, height: 6 }, { width: 6, height: 6 })
		).toEqual({ x: 3, y: 3, width: 0, height: 0 });
	});

	it("never returns a negative size", () => {
		const r = smokedTabsLensRect({ x: 400, y: 4, width: 50, height: 36 }, track);
		expect(r.width).toBe(0);
		expect(r.x).toBe(296);
	});
});

describe("smokedTabsTabStop", () => {
	it("is the selected option when enabled", () => {
		expect(smokedTabsTabStop(opts(false, false, false), "v2")).toBe(2);
	});
	it("falls back to the first enabled option", () => {
		expect(smokedTabsTabStop(opts(true, false, false), "missing")).toBe(1);
		expect(smokedTabsTabStop(opts(false, true), "v1")).toBe(0);
	});
	it("is -1 when nothing is enabled", () => {
		expect(smokedTabsTabStop(opts(true, true), "v0")).toBe(-1);
	});
	it("indexOf finds by value", () => {
		expect(smokedTabsIndexOf(opts(false, false), "v1")).toBe(1);
		expect(smokedTabsIndexOf(opts(false), undefined)).toBe(-1);
	});
});

describe("smokedTabsMove", () => {
	const o = opts(false, true, false, false);

	it("moves right and left, skipping disabled options and wrapping", () => {
		expect(smokedTabsMove(o, 0, "ArrowRight")).toBe(2);
		expect(smokedTabsMove(o, 3, "ArrowRight")).toBe(0);
		expect(smokedTabsMove(o, 2, "ArrowLeft")).toBe(0);
		expect(smokedTabsMove(o, 0, "ArrowLeft")).toBe(3);
	});

	it("flips the arrows in a right-to-left track", () => {
		expect(smokedTabsMove(o, 0, "ArrowLeft", true)).toBe(2);
		expect(smokedTabsMove(o, 2, "ArrowRight", true)).toBe(0);
	});

	it("goes to the first and last enabled options on Home and End", () => {
		const e = opts(true, false, false, true);
		expect(smokedTabsMove(e, 2, "Home")).toBe(1);
		expect(smokedTabsMove(e, 1, "End")).toBe(2);
	});

	it("ignores other keys and lists with nothing enabled", () => {
		expect(smokedTabsMove(o, 0, "ArrowDown")).toBe(-1);
		expect(smokedTabsMove(opts(true, true), 0, "ArrowRight")).toBe(-1);
	});

	it("starts from an end when the origin is unknown", () => {
		expect(smokedTabsMove(o, -1, "ArrowRight")).toBe(0);
		expect(smokedTabsMove(o, -1, "ArrowLeft")).toBe(3);
	});
});
