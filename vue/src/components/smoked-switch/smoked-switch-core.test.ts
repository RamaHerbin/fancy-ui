import { describe, expect, it } from "vitest";
import {
	SMOKED_SWITCH_SIZES,
	SWITCH_INSET,
	SWITCH_STRETCH_MAX,
	switchGlowPoint,
	switchKnobRect,
	switchMetrics,
	switchStretch,
	switchTravel,
} from "./smoked-switch-core";

const md = SMOKED_SWITCH_SIZES.md;

describe("smoked switch geometry", () => {
	it("keeps the knob inset on every size", () => {
		for (const m of Object.values(SMOKED_SWITCH_SIZES)) {
			expect(m.knob).toBe(m.height - 2 * SWITCH_INSET);
			expect(switchTravel(m)).toBe(m.width - 2 * SWITCH_INSET - m.knob);
		}
	});

	it("falls back to md for an unknown size", () => {
		expect(switchMetrics("xl")).toBe(md);
		expect(switchMetrics("lg")).toBe(SMOKED_SWITCH_SIZES.lg);
	});

	it("puts the knob at the start when off and at the end when on", () => {
		expect(switchKnobRect(0, md)).toEqual({
			x: SWITCH_INSET,
			y: SWITCH_INSET,
			width: md.knob,
			height: md.knob,
		});
		const on = switchKnobRect(1, md);
		expect(on.x + on.width).toBe(md.width - SWITCH_INSET);
	});

	it("mirrors in right-to-left", () => {
		const off = switchKnobRect(0, md, true);
		expect(off.x + off.width).toBe(md.width - SWITCH_INSET);
		expect(switchKnobRect(1, md, true).x).toBe(SWITCH_INSET);
	});

	it("follows a spring past the end", () => {
		const past = switchKnobRect(1.1, md);
		expect(past.x).toBeGreaterThan(switchKnobRect(1, md).x);
	});

	it("stretches along the track with speed, keeps its centre, caps the stretch", () => {
		const still = switchKnobRect(0.5, md);
		const moving = switchKnobRect(0.5, md, false, 200);
		expect(moving.width).toBeGreaterThan(still.width);
		expect(moving.height).toBeLessThan(still.height);
		expect(moving.x + moving.width / 2).toBeCloseTo(still.x + still.width / 2);
		expect(switchStretch(1e6, md.knob)).toBe(md.knob * SWITCH_STRETCH_MAX);
		expect(switchStretch(-200, md.knob)).toBe(switchStretch(200, md.knob));
		expect(switchStretch(Number.NaN, md.knob)).toBe(0);
	});

	it("treats a non-finite progress as off", () => {
		expect(switchKnobRect(Number.NaN, md)).toEqual(switchKnobRect(0, md));
	});

	it("lights from the knob's on position", () => {
		expect(switchGlowPoint(md)).toEqual({
			x: md.width - SWITCH_INSET - md.knob / 2,
			y: md.height / 2,
		});
		expect(switchGlowPoint(md, true).x).toBe(SWITCH_INSET + md.knob / 2);
	});
});
