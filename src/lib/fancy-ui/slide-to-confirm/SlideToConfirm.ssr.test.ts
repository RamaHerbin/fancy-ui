// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SlideToConfirm from "./SlideToConfirm.svelte";

describe("SlideToConfirm (SSR)", () => {
	it("renders the group, the thumb button, the status region and the canvas", () => {
		const { body } = render(SlideToConfirm, { props: { label: "Slide to send", name: "x" } });
		expect(body).toContain('role="group"');
		expect(body).toContain('aria-label="Slide to send"');
		expect(body).toContain('type="button"');
		expect(body).toContain('role="status"');
		expect(body).toContain("data-glass-canvas");
		expect(body).toContain('data-state="idle"');
		expect(body).not.toContain('type="hidden"');
		expect(body).not.toContain('data-glass="on"');
	});

	it("is byte-identical across renders", () => {
		expect(render(SlideToConfirm).body).toBe(render(SlideToConfirm).body);
	});
});
