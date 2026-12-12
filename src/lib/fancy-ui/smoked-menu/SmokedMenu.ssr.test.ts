// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Harness from "./SmokedMenuHarness.test.svelte";

describe("SmokedMenu (SSR)", () => {
	it("renders a closed menu button and the decorative canvas without the engine", () => {
		const { body } = render(Harness);
		expect(body).toContain('aria-haspopup="menu"');
		expect(body).toContain('aria-expanded="false"');
		expect(body).toContain("data-glass-canvas");
		expect(body).not.toContain('role="menu"');
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(Harness).body).toBe(render(Harness).body);
	});
});
