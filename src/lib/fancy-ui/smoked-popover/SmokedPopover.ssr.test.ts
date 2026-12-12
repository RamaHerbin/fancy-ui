// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import Harness from "./SmokedPopoverHarness.test.svelte";

describe("SmokedPopover (SSR)", () => {
	it("renders a closed trigger and the decorative canvas without the engine", () => {
		const { body } = render(Harness);
		expect(body).toContain('aria-haspopup="dialog"');
		expect(body).toContain('aria-expanded="false"');
		expect(body).toContain('aria-hidden="true" data-glass-canvas');
		expect(body).not.toContain('role="dialog"');
		expect(body).not.toContain('data-glass="on"');
	});

	it("renders an open panel in place when open starts true", () => {
		const { body } = render(Harness, { props: { open: true } });
		expect(body).toContain('aria-expanded="true"');
	});

	it("is byte-identical across renders", () => {
		expect(render(Harness).body).toBe(render(Harness).body);
	});
});
