import { describe, expect, it } from "vitest";
import {
	SLIDE_DEFAULT_THRESHOLD,
	SLIDE_INSET,
	slideDragOffset,
	slideLabelEdge,
	slideProgress,
	slideReduce,
	slideRelease,
	slideThreshold,
	slideThumbRect,
	slideTravel,
} from "./slide-to-confirm-core";

describe("slide maths", () => {
	it("travel is the track minus both insets and the thumb", () => {
		expect(slideTravel(320, 48)).toBe(320 - 2 * SLIDE_INSET - 48);
		expect(slideTravel(40, 48)).toBe(0);
	});

	it("drag offset follows the pointer and clamps to the travel", () => {
		expect(slideDragOffset(0, 50, 200)).toBe(50);
		expect(slideDragOffset(0, -30, 200)).toBe(0);
		expect(slideDragOffset(100, 500, 200)).toBe(200);
		expect(slideDragOffset(20, Number.NaN, 200)).toBe(0);
	});

	it("flips the drag direction in right-to-left", () => {
		expect(slideDragOffset(0, -50, 200, true)).toBe(50);
		expect(slideDragOffset(0, 50, 200, true)).toBe(0);
	});

	it("progress is offset over travel, 0 with no room", () => {
		expect(slideProgress(50, 200)).toBe(0.25);
		expect(slideProgress(250, 200)).toBe(1);
		expect(slideProgress(10, 0)).toBe(0);
	});

	it("confirms at or past the threshold, returns below it", () => {
		expect(slideRelease(0.9, 0.9)).toBe("confirm");
		expect(slideRelease(0.89, 0.9)).toBe("return");
		expect(slideRelease(0.6, 0.6)).toBe("confirm");
	});

	it("keeps the threshold within 0.5..1", () => {
		expect(slideThreshold(0.7)).toBe(0.7);
		expect(slideThreshold(0.2)).toBe(SLIDE_DEFAULT_THRESHOLD);
		expect(slideThreshold(1.5)).toBe(SLIDE_DEFAULT_THRESHOLD);
		expect(slideThreshold("0.7")).toBe(SLIDE_DEFAULT_THRESHOLD);
		expect(slideRelease(0.3, 0.1)).toBe("return");
	});

	it("places the thumb from the start edge, mirrored in right-to-left", () => {
		const track = { width: 320, height: 56 };
		const thumb = { width: 48, height: 48 };
		expect(slideThumbRect(0, track, thumb)).toEqual({ x: 4, y: 4, width: 48, height: 48 });
		expect(slideThumbRect(100, track, thumb).x).toBe(104);
		expect(slideThumbRect(0, track, thumb, true).x).toBe(320 - 4 - 48);
		expect(slideThumbRect(100, track, thumb, true).x).toBe(320 - 4 - 48 - 100);
	});

	it("label edge is the thumb's trailing edge", () => {
		expect(slideLabelEdge(10, 48)).toBe(SLIDE_INSET + 10 + 48);
	});
});

describe("slideReduce", () => {
	it("arms on the first activation and confirms on the second", () => {
		const armed = slideReduce("idle", { type: "activate" });
		expect(armed).toBe("armed");
		expect(slideReduce(armed, { type: "activate" })).toBe("confirmed");
	});

	it("disarms on timeout or Escape", () => {
		expect(slideReduce("armed", { type: "timeout" })).toBe("idle");
		expect(slideReduce("armed", { type: "escape" })).toBe("idle");
	});

	it("drags from idle or armed and ends in confirm or return", () => {
		expect(slideReduce("idle", { type: "drag-start" })).toBe("dragging");
		expect(slideReduce("armed", { type: "drag-start" })).toBe("dragging");
		expect(slideReduce("dragging", { type: "drag-end", confirm: true })).toBe("confirmed");
		expect(slideReduce("dragging", { type: "drag-end", confirm: false })).toBe("idle");
		expect(slideReduce("dragging", { type: "escape" })).toBe("idle");
		expect(slideReduce("dragging", { type: "activate" })).toBe("dragging");
	});

	it("ignores everything but reset once confirmed", () => {
		for (const type of ["activate", "timeout", "escape", "drag-start"] as const) {
			expect(slideReduce("confirmed", { type })).toBe("confirmed");
		}
		expect(slideReduce("confirmed", { type: "reset" })).toBe("idle");
	});

	it("a stray timeout or drag-end does nothing in idle", () => {
		expect(slideReduce("idle", { type: "timeout" })).toBe("idle");
		expect(slideReduce("idle", { type: "drag-end", confirm: true })).toBe("idle");
	});
});
