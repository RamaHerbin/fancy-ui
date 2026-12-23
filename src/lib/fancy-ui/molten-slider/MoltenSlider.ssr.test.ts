// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import MoltenSlider from "./MoltenSlider.svelte";

describe("MoltenSlider (SSR)", () => {
	it("renders the native range, the canvas and the CSS bar without the engine", () => {
		const { body } = render(MoltenSlider, { props: { value: 40, "aria-label": "Volume" } });
		expect(body).toContain('type="range"');
		expect(body).toContain('aria-valuenow="40"');
		expect(body).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(body).toContain("fancy-molten-slider-rail");
		expect(body).toContain("--fancy-molten-slider-at: 0.4");
		expect(body).not.toContain('data-molten="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(MoltenSlider).body).toBe(render(MoltenSlider).body);
	});
});
