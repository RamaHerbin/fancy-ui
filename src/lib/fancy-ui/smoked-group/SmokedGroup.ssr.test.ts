// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedGroupHarness from "./SmokedGroupHarness.test.svelte";

describe("SmokedGroup (SSR)", () => {
	it("renders the group, one decorative canvas and real buttons without the engine", () => {
		const { body } = render(SmokedGroupHarness);
		expect(body).toContain('role="group"');
		expect(body).toContain("data-glass-host");
		expect(body.match(/<canvas/g)).toHaveLength(1);
		expect(body).toContain('aria-hidden="true"');
		expect(body.match(/<button/g)).toHaveLength(3);
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedGroupHarness).body).toBe(render(SmokedGroupHarness).body);
	});
});
