import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, cleanup } from "@testing-library/svelte";
import { afterEach, describe, it, expect } from "vitest";
import Slider from "./Slider.svelte";

/** The component's `<style>` text, whitespace collapsed. jsdom cannot evaluate
 * `:focus-visible` or vendor pseudo-elements, so the focus ring is pinned by
 * the rules that draw it. */
function css(): string {
	const source = readFileSync(resolve(__dirname, "./Slider.svelte"), "utf8");
	return [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
		.map((m) => m[1])
		.join("\n")
		.replace(/\s+/g, " ");
}

afterEach(cleanup);

describe("Slider keyboard focus", () => {
	it("keeps the focus hook class on the range input", () => {
		const { container } = render(Slider, { props: { label: "Volume" } });
		expect(container.querySelector("input[type=range]")?.classList.contains("ft-slider")).toBe(
			true
		);
	});

	it.each(["-webkit-slider-thumb", "-moz-range-thumb"])(
		"outlines the ::%s on :focus-visible, in its own rule",
		(pseudo) => {
			expect(css()).toMatch(
				new RegExp(
					`\\.ft-slider:focus-visible::${pseudo} \\{ outline: 2px solid var\\(--ft-slider-accent\\); outline-offset: 2px; \\}`
				)
			);
		}
	);

	it("never folds both vendor thumbs into one selector list", () => {
		expect(css()).not.toMatch(/::-webkit-slider-thumb\s*,[^{]*::-moz-range-thumb/);
	});
});
