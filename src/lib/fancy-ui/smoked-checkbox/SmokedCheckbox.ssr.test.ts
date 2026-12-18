// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedCheckbox from "./SmokedCheckbox.svelte";

describe("SmokedCheckbox (SSR)", () => {
	it("renders the native checkbox, the canvas and the mark without the engine", () => {
		const { body } = render(SmokedCheckbox, { props: { checked: true, label: "Terms" } });
		expect(body).toContain('type="checkbox"');
		expect(body).toContain('aria-checked="true"');
		expect(body).toContain('data-state="checked"');
		expect(body).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(body).toContain("fancy-smoked-checkbox-check");
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedCheckbox).body).toBe(render(SmokedCheckbox).body);
	});
});
