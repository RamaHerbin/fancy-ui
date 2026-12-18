import { describe, expect, it } from "vitest";
import {
	SWEEP_DEFAULT_DURATION,
	SWEEP_MARGIN,
	SWEEP_MAX_LAYERS,
	cubicBezier,
	edgeAt,
	parseSweepColor,
	sweepAxis,
	sweepColors,
	sweepCovers,
	sweepDirection,
	sweepEase,
	sweepEdges,
	sweepPoint,
	sweepTiming,
} from "./smoked-sweep-core";

describe("timing", () => {
	it("splits the duration into a cover and a slightly longer reveal", () => {
		const t = sweepTiming(1000);
		expect(t.cover + t.reveal).toBe(1000);
		expect(t.reveal).toBeGreaterThan(t.cover);
		expect(sweepTiming().cover + sweepTiming().reveal).toBe(SWEEP_DEFAULT_DURATION);
	});

	it("clamps silly durations", () => {
		const short = sweepTiming(5);
		expect(short.cover + short.reveal).toBe(240);
		const long = sweepTiming(1e9);
		expect(long.cover + long.reveal).toBe(8000);
		const nan = sweepTiming(Number.NaN);
		expect(nan.cover + nan.reveal).toBe(SWEEP_DEFAULT_DURATION);
	});
});

describe("easing", () => {
	it("is exact at the ends and monotonic", () => {
		expect(sweepEase(0)).toBe(0);
		expect(sweepEase(1)).toBe(1);
		expect(sweepEase(-1)).toBe(0);
		expect(sweepEase(2)).toBe(1);
		let prev = 0;
		for (let i = 1; i <= 100; i++) {
			const v = sweepEase(i / 100);
			expect(v).toBeGreaterThanOrEqual(prev - 1e-9);
			prev = v;
		}
	});

	it("matches a linear curve and a known point", () => {
		const linear = cubicBezier(0.25, 0.25, 0.75, 0.75);
		expect(linear(0.3)).toBeCloseTo(0.3, 5);
		// ease-in-out (0.42, 0, 0.58, 1) is symmetric: 0.5 maps to 0.5.
		expect(cubicBezier(0.42, 0, 0.58, 1)(0.5)).toBeCloseTo(0.5, 5);
	});

	it("starts slow and lands soft", () => {
		expect(sweepEase(0.1)).toBeLessThan(0.05);
		expect(sweepEase(0.9)).toBeGreaterThan(0.95);
	});
});

describe("edges", () => {
	it("starts off screen and covers at the end of the cover phase", () => {
		const a = sweepEdges("covering", 0, 2);
		expect(a.lead).toHaveLength(3);
		expect(a.lead.every((e) => e === -SWEEP_MARGIN)).toBe(true);
		expect(sweepCovers(a)).toBe(false);
		const b = sweepEdges("covering", 1, 2);
		expect(sweepCovers(b)).toBe(true);
		expect(sweepCovers(sweepEdges("covered", 0, 2))).toBe(true);
	});

	it("runs the light layers ahead of the slab while covering", () => {
		const e = sweepEdges("covering", 0.5, 3);
		expect(e.lead[0]).toBeGreaterThan(e.lead[1]!);
		expect(e.lead[1]).toBeGreaterThan(e.lead[2]!);
		expect(e.lead[2]).toBeGreaterThan(e.lead[3]!);
	});

	it("lets the slab leave first and the deepest light last", () => {
		const e = sweepEdges("revealing", 0.5, 3);
		expect(e.trail[3]).toBeGreaterThan(e.trail[2]!);
		expect(e.trail[1]).toBeGreaterThan(e.trail[0]!);
		const done = sweepEdges("revealing", 1, 3);
		expect(done.trail.every((t, i) => t >= done.lead[i]!)).toBe(true);
	});

	it("is monotonic over a phase for every layer", () => {
		for (const phase of ["covering", "revealing"] as const) {
			let prev = sweepEdges(phase, 0, 4);
			for (let i = 1; i <= 50; i++) {
				const next = sweepEdges(phase, i / 50, 4);
				for (let k = 0; k <= 4; k++) {
					expect(next.lead[k]).toBeGreaterThanOrEqual(prev.lead[k]! - 1e-9);
					expect(next.trail[k]).toBeGreaterThanOrEqual(prev.trail[k]! - 1e-9);
				}
				prev = next;
			}
		}
	});

	it("caps the light layers and never leaves the screen covered when idle", () => {
		expect(sweepEdges("covering", 0.5, 12).lead).toHaveLength(SWEEP_MAX_LAYERS + 1);
		expect(sweepEdges("covering", 0.5, 0).lead).toHaveLength(1);
		expect(sweepCovers(sweepEdges("idle", 1, 2))).toBe(false);
	});

	it("slants and bows the edge", () => {
		expect(edgeAt(0.5, 0)).toBeLessThan(edgeAt(0.5, 1));
		const mid = edgeAt(0.5, 0.5);
		const straight = (edgeAt(0.5, 0.25) + edgeAt(0.5, 0.75)) / 2;
		expect(mid).toBeGreaterThan(straight);
	});
});

describe("axes and colours", () => {
	it("maps the viewport onto the travel axis both ways", () => {
		for (const d of ["left", "right", "up", "down"] as const) {
			const [s, q] = sweepAxis(d, 30, 120, 200, 400);
			const [x, y] = sweepPoint(d, s, q, 200, 400);
			expect(x).toBeCloseTo(30, 9);
			expect(y).toBeCloseTo(120, 9);
		}
		expect(sweepAxis("right", 0, 0, 100, 100)[0]).toBe(0);
		expect(sweepAxis("left", 0, 0, 100, 100)[0]).toBe(1);
		expect(sweepAxis("up", 0, 100, 100, 100)[0]).toBe(0);
		expect(sweepDirection("sideways")).toBe("right");
		expect(sweepDirection("up")).toBe("up");
	});

	it("reads house hues, hex and rgb()", () => {
		expect(parseSweepColor("violet")).toEqual(parseSweepColor("#8b5cf6"));
		expect(parseSweepColor("#fff")).toEqual([1, 1, 1]);
		expect(parseSweepColor("#ff000080")).toEqual([1, 0, 0]);
		expect(parseSweepColor("rgb(255, 0, 51)")).toEqual([1, 0, 0.2]);
		expect(parseSweepColor("rgb(255 0 51 / 0.5)")).toEqual([1, 0, 0.2]);
		expect(parseSweepColor("rgba(100%, 0%, 0%, 1)")).toEqual([1, 0, 0]);
		expect(parseSweepColor("tomato")).toBeNull();
	});

	it("keeps at most four colours, defaults when there are none", () => {
		expect(sweepColors(["a", "b", "c", "d", "e"])).toEqual(["a", "b", "c", "d"]);
		expect(sweepColors([])).toEqual(["violet", "blue"]);
		expect(sweepColors(undefined)).toEqual(["violet", "blue"]);
		expect(sweepColors(["", " ", "amber"])).toEqual(["amber"]);
	});
});
