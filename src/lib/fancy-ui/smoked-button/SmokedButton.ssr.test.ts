// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import SmokedButton from "./SmokedButton.svelte";

describe("SmokedButton (SSR)", () => {
	it("renders the button, the decorative canvas and the inner element without the engine", () => {
		const { body } = render(SmokedButton);
		expect(body).toContain("<button");
		expect(body).toContain("fancy-smoked-button");
		expect(body).toContain("data-glass-host");
		expect(body).toContain("<canvas");
		expect(body).toContain('aria-hidden="true"');
		expect(body).toContain("fancy-smoked-button-inner");
		expect(body).not.toContain('data-glass="on"');
	});

	it("renders an anchor with href", () => {
		expect(render(SmokedButton, { props: { href: "/a" } }).body).toMatch(/<a [^>]*href="\/a"/);
	});

	it("is byte-identical across renders", () => {
		expect(render(SmokedButton).body).toBe(render(SmokedButton).body);
	});
});
