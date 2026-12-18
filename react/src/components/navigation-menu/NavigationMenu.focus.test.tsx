import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, it, expect } from "vitest";

import { NavigationMenu } from "./NavigationMenu.js";
import { NavigationMenuList } from "./NavigationMenuList.js";
import { NavigationMenuItem } from "./NavigationMenuItem.js";
import { NavigationMenuTrigger } from "./NavigationMenuTrigger.js";
import { NavigationMenuLink } from "./NavigationMenuLink.js";

/** The stylesheet text, whitespace collapsed. jsdom cannot evaluate
 * `:focus-visible`, so the focus ring is pinned by the rule that draws it. */
function css(file: string): string {
	return readFileSync(resolve(__dirname, file), "utf8").replace(/\s+/g, " ");
}

afterEach(cleanup);

describe.each([
	["trigger", "./navigation-menu-trigger.css", "ft-navigation-menu-trigger"],
	["link", "./navigation-menu-link.css", "ft-navigation-menu-link"],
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
		const { container } = render(
			<NavigationMenu label="Site">
				<NavigationMenuList>
					<NavigationMenuItem value="a">
						<NavigationMenuTrigger>A</NavigationMenuTrigger>
					</NavigationMenuItem>
				</NavigationMenuList>
			</NavigationMenu>
		);
		expect(container.querySelector("button.ft-navigation-menu-trigger")).not.toBeNull();

		const { container: link } = render(<NavigationMenuLink href="/x" title="X" />);
		expect(link.querySelector("a.ft-navigation-menu-link")).not.toBeNull();
	});
});
