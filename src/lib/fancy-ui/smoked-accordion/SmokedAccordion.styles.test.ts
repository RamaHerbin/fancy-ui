import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function styles() {
	const file = readFileSync(resolve(__dirname, "./SmokedAccordion.svelte"), "utf8");
	return [...file.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
}

describe("SmokedAccordion styles", () => {
	// A pseudo-element written after a multi-line :global( ... ) compiles with a
	// descendant combinator in front of it ("... ::before"): the hairline then
	// lands on every positioned element inside the item, not on the item.
	it("keeps pseudo-elements inside :global(), never after a line-broken one", () => {
		expect(styles()).not.toMatch(/\n\s*\)::?(before|after)/);
	});

	it("draws the hairline on the item that follows a closed item", () => {
		expect(styles()).toMatch(
			/\+ \[data-smoked-accordion-item\]\[data-state="closed"\]::before\s*\)/
		);
	});
});
