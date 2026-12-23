// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import MoltenButton from "./MoltenButton.svelte";

describe("MoltenButton (SSR)", () => {
	it("renders the button, the decorative canvas and the label without the engine", () => {
		const { body } = render(MoltenButton);
		expect(body).toContain("<button");
		expect(body).toContain("fancy-molten-button");
		expect(body).toContain("data-molten-host");
		expect(body).toContain("<canvas");
		expect(body).toContain('aria-hidden="true"');
		expect(body).toContain("--molten-hue");
		expect(body).not.toContain('data-molten="on"');
	});

	it("renders an anchor with href", () => {
		expect(render(MoltenButton, { props: { href: "/a" } }).body).toMatch(/<a [^>]*href="\/a"/);
	});

	it("is byte-identical across renders", () => {
		expect(render(MoltenButton).body).toBe(render(MoltenButton).body);
	});
});
