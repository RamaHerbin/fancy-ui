import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render } from "@testing-library/vue";
import { defineComponent, h } from "vue";
import { afterEach, describe, it, expect } from "vitest";

import NavigationMenu from "./NavigationMenu.vue";
import NavigationMenuList from "./NavigationMenuList.vue";
import NavigationMenuItem from "./NavigationMenuItem.vue";
import NavigationMenuTrigger from "./NavigationMenuTrigger.vue";
import NavigationMenuLink from "./NavigationMenuLink.vue";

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
	["trigger", "./NavigationMenuTrigger.vue", "ft-navigation-menu-trigger"],
	["link", "./NavigationMenuLink.vue", "ft-navigation-menu-link"],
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

	// A `:global(...)` wrapper in a scoped block compiles to a bare global
	// rule, which would put the ring on every matching element of the page.
	it("stays a plain scoped rule", () => {
		expect(css(file)).not.toContain(":global(");
	});
});

describe("NavigationMenu focus hooks", () => {
	it("keeps the classes the focus rules are scoped to on the rendered controls", () => {
		const Menu = defineComponent({
			render: () =>
				h(NavigationMenu, { label: "Site" }, () =>
					h(NavigationMenuList, null, () =>
						h(NavigationMenuItem, { value: "a" }, () => h(NavigationMenuTrigger, null, () => "A"))
					)
				),
		});
		const { container } = render(Menu);
		expect(container.querySelector("button.ft-navigation-menu-trigger")).not.toBeNull();

		const { container: link } = render(NavigationMenuLink, { props: { href: "/x", title: "X" } });
		expect(link.querySelector("a.ft-navigation-menu-link")).not.toBeNull();
	});
});
