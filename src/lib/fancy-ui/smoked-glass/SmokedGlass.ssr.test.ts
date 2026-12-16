// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedGlass from "./SmokedGlass.svelte";

describe("SmokedGlass (SSR)", () => {
	it("renders the host, the decorative canvas and the inner element without the engine", () => {
		const { body } = render(SmokedGlass, { props: { class: "rounded-3xl" } });
		expect(body).toContain("fancy-smoked-glass");
		expect(body).toContain("data-glass-host");
		expect(body).toContain("<canvas");
		expect(body).toContain('aria-hidden="true"');
		expect(body).toContain("data-glass-canvas");
		expect(body).toContain("fancy-smoked-glass-inner");
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedGlass).body).toBe(render(SmokedGlass).body);
	});
});
