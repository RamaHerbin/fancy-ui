import { describe, expect, it } from "vitest";
import { hasComponent } from "$lib/fancy-ui/registry.js";
import { legacyTarget } from "./legacy.js";

describe("legacyTarget", () => {
	it("sends the gallery, its filters and the saved page to the same place under /lab", () => {
		expect(legacyTarget("")).toBe("/lab");
		expect(legacyTarget("", "?style=glass")).toBe("/lab?style=glass");
		expect(legacyTarget("saved")).toBe("/lab/saved");
	});

	it("keeps the slug of a reference that is still there", () => {
		expect(legacyTarget("auto-animate-list")).toBe("/lab/auto-animate-list");
		expect(legacyTarget("auto-animate-list/")).toBe("/lab/auto-animate-list");
		expect(legacyTarget("external/auto-animate-list.webp")).toBe(
			"/lab/media/auto-animate-list.webp"
		);
	});

	it("sends a former component page to that component's documentation", () => {
		for (const [from, to] of [
			["magnetic-button", "magnetic"],
			["pulse-beam", "pulse-beam"],
			["tabs-indicator", "tabs"],
			["presence-toggle", "presence"],
		]) {
			expect(legacyTarget(from)).toBe(`/docs/components/${to}`);
			expect(hasComponent(to), to).toBe(true);
		}
		expect(legacyTarget("gooey-action-bar")).toBe("/lab");
	});

	it("never leaves the site", () => {
		expect(legacyTarget("/evil.example")).toBe("/lab/evil.example");
		expect(legacyTarget("https://evil.example")).toMatch(/^\/lab\//);
		expect(legacyTarget("constructor")).toBe("/lab/constructor");
	});
});
