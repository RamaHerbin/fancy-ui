import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, cleanup } from "@testing-library/svelte";
import { afterEach, describe, it, expect } from "vitest";
import NavigationMenuLink from "./NavigationMenuLink.svelte";
import Harness from "./NavigationMenuHarness.test.svelte";

/** The component's `<style>` text, whitespace collapsed. jsdom cannot evaluate
 * `:focus-visible`, so the focus ring is pinned by the rule that draws it. */
function css(file: string): string {
	const source = readFileSync(resolve(__dirname, file), "utf8");
	return [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
		.map((m) => m[1])
		.join("\n")
		.replace(/\s+/g, " ");
}

afterEach(cleanup);

describe.each([
	["trigger", "NavigationMenuTrigger.svelte", "ft-navigation-menu-trigger"],
	["link", "NavigationMenuLink.svelte", "ft-navigation-menu-link"],
])("NavigationMenu %s keyboard focus", (_name, file, cls) => {
	it("draws the 3px accent halo on :focus-visible", () => {
		expect(css(file)).toMatch(
			new RegExp(
				`\\.${cls}:focus-visible \\{[^}]*box-shadow: 0 0 0 3px color-mix\\(in oklab, var\\(--ft-navigation-menu-focus-accent\\) 35%, transparent\\)`
			)
		);
	});

	it("falls back to a real outline under forced colors", () => {
		expect(css(file)).toMatch(
			new RegExp(
				`@media \\(forced-colors: active\\) \\{ \\.${cls}:focus-visible \\{ outline: 2px solid Highlight;`
			)
		);
	});
});

describe("NavigationMenu focus hooks", () => {
	it("keeps the classes the focus rules are scoped to on the rendered controls", () => {
		const { container } = render(Harness, {
			props: {
				items: [{ value: "a", label: "A", links: [{ href: "/a", title: "A" }] }],
			},
		});
		expect(container.querySelector("button.ft-navigation-menu-trigger")).not.toBeNull();

		const { container: link } = render(NavigationMenuLink, { props: { href: "/x", title: "X" } });
		expect(link.querySelector("a.ft-navigation-menu-link")).not.toBeNull();
	});
});
