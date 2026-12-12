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

	it("keeps a toolbar reachable by Tab before hydration", () => {
		const { body } = render(SmokedGroupHarness, { props: { toolbar: true } });
		expect(body).toContain('role="toolbar"');
		expect(body).toMatch(/<button[^>]*tabindex="0"/);
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedGroupHarness).body).toBe(render(SmokedGroupHarness).body);
	});
});
