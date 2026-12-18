import { describe, expect, it } from "vitest";
import {
	SMOKED_DIALOG_EASING_SAMPLES,
	smokedDialogExitTo,
	smokedDialogLandingMs,
	smokedDialogRiseDuration,
	smokedDialogRiseEasing,
	smokedDialogRiseFrom,
	smokedDialogSpring,
} from "./smoked-dialog-core.js";

describe("smokedDialogSpring", () => {
	it("starts at 0 and rests on 1", () => {
		expect(smokedDialogSpring(0, 2, 0.6)).toBe(0);
		expect(smokedDialogSpring(4, 2, 0.6)).toBeCloseTo(1, 4);
		expect(smokedDialogSpring(4, 2, 1)).toBeCloseTo(1, 4);
		expect(smokedDialogSpring(4, 2, 1.4)).toBeCloseTo(1, 3);
	});
});

describe("rise timing", () => {
	it("lands before it settles", () => {
		const landing = smokedDialogLandingMs();
		const total = smokedDialogRiseDuration();
		expect(landing).toBeGreaterThan(0);
		expect(landing).toBeLessThan(total);
		expect(smokedDialogSpring(landing / 1000, 2.1, 0.66)).toBeGreaterThanOrEqual(1);
	});

	it("an overdamped spring never lands early: landing falls back to the duration", () => {
		expect(smokedDialogLandingMs(2, 1.5)).toBe(smokedDialogRiseDuration(2, 1.5));
	});
});

describe("smokedDialogRiseEasing", () => {
	it("is a linear() easing from 0 to 1 that overshoots", () => {
		const easing = smokedDialogRiseEasing();
		expect(easing.startsWith("linear(0 0%, ")).toBe(true);
		expect(easing.endsWith("1 100%)")).toBe(true);
		const values = easing
			.slice(7, -1)
			.split(", ")
			.map((p) => parseFloat(p));
		expect(values).toHaveLength(SMOKED_DIALOG_EASING_SAMPLES);
		expect(Math.max(...values)).toBeGreaterThan(1.02);
		expect(Math.max(...values)).toBeLessThan(1.15);
	});
});

describe("transforms", () => {
	it("rises from below and leaves downward", () => {
		expect(smokedDialogRiseFrom()).toBe("translateY(28px) scale(0.96)");
		expect(smokedDialogExitTo()).toBe("translateY(10px) scale(0.98)");
	});
});
