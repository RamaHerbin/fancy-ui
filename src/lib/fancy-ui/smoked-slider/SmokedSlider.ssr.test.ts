// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedSlider from "./SmokedSlider.svelte";

describe("SmokedSlider (SSR)", () => {
	it("renders the native range, the canvas and the CSS fill without the engine", () => {
		const { body } = render(SmokedSlider, { props: { value: 40, label: "Volume" } });
		expect(body).toContain('type="range"');
		expect(body).toContain('aria-valuenow="40"');
		expect(body).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(body).toContain("fancy-smoked-slider-fill");
		expect(body).toContain("--fancy-smoked-slider-at: 0.4");
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedSlider).body).toBe(render(SmokedSlider).body);
	});
});
