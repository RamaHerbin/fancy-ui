// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedActionButton from "./SmokedActionButton.svelte";

describe("SmokedActionButton (SSR)", () => {
	it("renders the host, the canvas, the button and an empty status region without the engine", () => {
		const { body } = render(SmokedActionButton);
		expect(body).toContain("fancy-smoked-action");
		expect(body).toContain("data-glass-host");
		expect(body).toContain("<canvas");
		expect(body).toContain('aria-hidden="true"');
		expect(body).toMatch(/<button[^>]*type="button"/);
		expect(body).toContain('role="status"');
		expect(body).toContain('data-state="idle"');
		expect(body).not.toContain('data-glass="on"');
		expect(body).not.toContain("aria-busy");
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedActionButton).body).toBe(render(SmokedActionButton).body);
	});
});
