import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, cleanup } from "@testing-library/svelte";
import { afterEach, describe, it, expect } from "vitest";
import NumberInput from "./NumberInput.svelte";

/** The component's `<style>` text, whitespace collapsed. jsdom cannot evaluate
 * `:focus-visible`, so the focus ring is pinned by the rule that draws it. */
function css(): string {
	const source = readFileSync(resolve(__dirname, "./NumberInput.svelte"), "utf8");
	return [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
		.map((m) => m[1])
		.join("\n")
		.replace(/\s+/g, " ");
}

afterEach(cleanup);

describe("NumberInput step buttons keyboard focus", () => {
	it("keeps the focus hook class on both step buttons", () => {
		const { container } = render(NumberInput, { props: { value: 5 } });
		for (const label of ["Decrease value", "Increase value"]) {
			const button = container.querySelector(`button[aria-label="${label}"]`);
			expect(button?.classList.contains("ft-number-input-step")).toBe(true);
		}
	});

	it("draws the field's inset accent ring on :focus-visible", () => {
		expect(css()).toMatch(
			/\.ft-number-input-step:focus-visible \{[^}]*box-shadow: inset 0 0 0 1px var\(--ft-number-input-accent\);/
		);
	});

	it("falls back to an inward outline under forced colors", () => {
		expect(css()).toMatch(
			/@media \(forced-colors: active\) \{ \.ft-number-input-step:focus-visible \{ outline: 2px solid Highlight; outline-offset: -2px; \}/
		);
	});
});
