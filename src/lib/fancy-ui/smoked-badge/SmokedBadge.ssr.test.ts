// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedBadge from "./SmokedBadge.svelte";

describe("SmokedBadge (SSR)", () => {
	it("renders the span, the decorative canvas and the fallback band without the engine", () => {
		const { body } = render(SmokedBadge);
		expect(body).toContain("<span");
		expect(body).toContain("fancy-smoked-badge");
		expect(body).toContain("data-glass-host");
		expect(body).toContain("<canvas");
		expect(body).toContain('aria-hidden="true"');
		expect(body).toContain("fancy-smoked-badge-band");
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedBadge).body).toBe(render(SmokedBadge).body);
	});
});
