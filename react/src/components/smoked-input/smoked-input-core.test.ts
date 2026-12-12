import { describe, expect, it } from "vitest";
import {
	SMOKED_INPUT_DROP_RATIO,
	SMOKED_INPUT_DROP_SEED,
	SMOKED_INPUT_EDGE,
	smokedInputDropRect,
} from "./smoked-input-core";

describe("smokedInputDropRect", () => {
	const field = { width: 320, height: 44 };

	it("puts the shown droplet concentric with the trailing rounded end", () => {
		const r = smokedInputDropRect(field, true);
		const d = 44 * SMOKED_INPUT_DROP_RATIO;
		expect(r.width).toBeCloseTo(d);
		expect(r.height).toBeCloseTo(d);
		expect(r.x + r.width / 2).toBeCloseTo(320 - 22);
		expect(r.y + r.height / 2).toBeCloseTo(22);
	});

	it("mirrors to the left end in a right-to-left field", () => {
		const r = smokedInputDropRect(field, true, true);
		expect(r.x + r.width / 2).toBeCloseTo(22);
	});

	it("collapses to an inside-out seed on the trailing edge when hidden", () => {
		const r = smokedInputDropRect(field, false);
		expect(r.width).toBe(SMOKED_INPUT_DROP_SEED.width);
		expect(r.height).toBeLessThan(0);
		expect(r.x + r.width).toBeCloseTo(320 - SMOKED_INPUT_EDGE);
		// The centre stays on the field's midline.
		expect(r.y + r.height / 2).toBeCloseTo(22);
		const rtl = smokedInputDropRect(field, false, true);
		expect(rtl.x).toBeCloseTo(SMOKED_INPUT_EDGE);
	});

	it("never grows wider than the field allows", () => {
		const r = smokedInputDropRect({ width: 10, height: 44 }, true);
		expect(r.width).toBeLessThanOrEqual(10 - 2 * SMOKED_INPUT_EDGE);
		expect(smokedInputDropRect({ width: -5, height: -5 }, true).width).toBe(0);
	});
});
