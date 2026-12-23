import { describe, expect, it } from "vitest";
import { surfaceFor } from "./surface.js";
import { INTERACTIONS } from "./types.js";

describe("surfaceFor", () => {
	it("draws the same surface for the same slug, and another for another", () => {
		const draw = (slug: string) => surfaceFor({ slug, interactionTags: ["press"] });
		expect(draw("a")).toEqual(draw("a"));
		expect(draw("a").strokes).not.toEqual(draw("b").strokes);
	});

	it("draws every pattern with finite numbers and a small path", () => {
		for (const pattern of INTERACTIONS) {
			const surface = surfaceFor({ slug: "sample", interactionTags: [pattern] });
			const path = surface.strokes.map((stroke) => stroke.d).join("");
			expect(surface.pattern).toBe(pattern);
			expect(path, pattern).not.toBe("");
			expect(path, pattern).not.toMatch(/NaN|Infinity|undefined/);
			expect(path.length, pattern).toBeLessThan(8000);
		}
	});
});
