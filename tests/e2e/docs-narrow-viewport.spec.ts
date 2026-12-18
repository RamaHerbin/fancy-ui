import { expect, test, type Page } from "@playwright/test";

// The star counter calls the public API; keep the suite off the network.
test.beforeEach(async ({ page }) => {
	await page.route("https://api.github.com/**", (route) =>
		route.fulfill({ json: { stargazers_count: 0 } })
	);
});

async function settle(page: Page) {
	await page.waitForLoadState("networkidle");
	await page.evaluate(() => document.fonts.ready);
	await page.evaluate(
		() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
	);
}

// Pages whose props playground carries the generated code block, the widest
// thing on a component page.
const PLAYGROUND_PAGES = [
	"/docs/components/button",
	"/docs/components/dialog",
	"/docs/components/select",
	"/docs/components/copy-button",
	"/docs/components/toast",
];

test.describe("docs at a 390 px viewport", () => {
	test.use({ viewport: { width: 390, height: 844 } });

	for (const path of PLAYGROUND_PAGES) {
		test(`${path} has no horizontal overflow`, async ({ page }) => {
			await page.goto(path);
			await expect(page.locator("[data-playground-export]")).toBeAttached();
			await settle(page);

			const m = await page.evaluate(() => {
				const main = document.getElementById("main")!.getBoundingClientRect();
				const card = document
					.querySelector("[data-playground-export]")!
					.parentElement!.getBoundingClientRect();
				return {
					scrollWidth: document.documentElement.scrollWidth,
					innerWidth,
					main: { left: main.left, right: main.right },
					card: { left: card.left, right: card.right },
				};
			});
			// The demo frame clips its content, so the page itself may not widen:
			// the card has to stay inside the content column as well.
			expect(m.scrollWidth).toBeLessThanOrEqual(m.innerWidth);
			expect(m.card.left).toBeGreaterThanOrEqual(m.main.left - 0.5);
			expect(m.card.right).toBeLessThanOrEqual(m.main.right + 0.5);
		});
	}
});

test.describe("docs sidebar drawer at 800 px", () => {
	test.use({ viewport: { width: 800, height: 900 } });

	test("Tab goes from the header to the content without visiting the closed sidebar", async ({
		page,
	}) => {
		await page.goto("/docs/components/button");
		await settle(page);
		await expect(page.locator("aside")).toHaveJSProperty("inert", true);

		const toggle = page.locator('[aria-controls="docs-sidebar"]');
		await toggle.focus();
		// The header holds a dozen controls at most; the sidebar alone holds well
		// over a hundred links.
		for (let i = 0; i < 40; i++) {
			await page.keyboard.press("Tab");
			const where = await page.evaluate(() => {
				const active = document.activeElement;
				return {
					inSidebar: !!active?.closest("aside"),
					inMain: !!active?.closest("#main"),
				};
			});
			expect(where.inSidebar).toBe(false);
			if (where.inMain) return;
		}
		throw new Error("Tab never reached the page content");
	});

	test("the drawer takes focus, Escape closes it and focus returns to the toggle", async ({
		page,
	}) => {
		await page.goto("/docs/components/button");
		await settle(page);
		const toggle = page.locator('[aria-controls="docs-sidebar"]');
		const aside = page.locator("#docs-sidebar");
		await expect(toggle).toHaveAttribute("aria-expanded", "false");

		await toggle.focus();
		await page.keyboard.press("Enter");
		await expect(toggle).toHaveAttribute("aria-expanded", "true");
		await expect(aside).toHaveJSProperty("inert", false);
		await expect
			.poll(() => page.evaluate(() => !!document.activeElement?.closest("#docs-sidebar")))
			.toBe(true);

		// Focus stays in the drawer while it is open.
		await page.keyboard.press("Shift+Tab");
		expect(await page.evaluate(() => !!document.activeElement?.closest("#docs-sidebar"))).toBe(
			true
		);

		await page.keyboard.press("Escape");
		await expect(toggle).toHaveAttribute("aria-expanded", "false");
		await expect(toggle).toBeFocused();
		await expect(aside).toHaveJSProperty("inert", true);
	});

	test("a link in the drawer closes it", async ({ page }) => {
		await page.goto("/docs/components/button");
		await settle(page);
		const toggle = page.locator('[aria-controls="docs-sidebar"]');
		await toggle.click();
		await page.locator('#docs-sidebar a[href="/docs/components/dialog"]').click();
		await page.waitForURL(/\/docs\/components\/dialog$/);
		await expect(toggle).toHaveAttribute("aria-expanded", "false");
		await expect(page.locator("#docs-sidebar")).toHaveJSProperty("inert", true);
	});

	test("the sidebar is never inert from 1024 px up, across resizes", async ({ page }) => {
		await page.goto("/docs/components/button");
		await settle(page);
		const aside = page.locator("#docs-sidebar");
		await expect(aside).toHaveJSProperty("inert", true);
		await page.setViewportSize({ width: 1024, height: 900 });
		await expect(aside).toHaveJSProperty("inert", false);
		await page.setViewportSize({ width: 800, height: 900 });
		await expect(aside).toHaveJSProperty("inert", true);
	});
});

for (const skin of ["brutal", "retro-os"]) {
	test.describe(`docs sidebar drawer in the ${skin} skin`, () => {
		test.use({ viewport: { width: 800, height: 900 } });

		test("closed sidebar is inert, the toggle moves focus in, Escape and a link close it", async ({
			page,
		}) => {
			await page.addInitScript((s) => localStorage.setItem("fancy-ui-skin", s), skin);
			await page.goto("/docs/components/button");
			await settle(page);
			const toggle = page.locator('[aria-controls="docs-sidebar"]');
			const aside = page.locator("#docs-sidebar");
			if (skin === "retro-os") await expect(page.locator(".retro-desktop")).toBeAttached();
			await expect(aside).toHaveJSProperty("inert", true);

			await toggle.focus();
			await page.keyboard.press("Enter");
			await expect(toggle).toHaveAttribute("aria-expanded", "true");
			await expect(aside).toHaveJSProperty("inert", false);
			await expect
				.poll(() => page.evaluate(() => !!document.activeElement?.closest("#docs-sidebar")))
				.toBe(true);

			await page.keyboard.press("Escape");
			await expect(toggle).toHaveAttribute("aria-expanded", "false");
			await expect(toggle).toBeFocused();
			await expect(aside).toHaveJSProperty("inert", true);

			await toggle.click();
			await page.locator('#docs-sidebar a[href="/docs/components/dialog"]').click();
			await page.waitForURL(/\/docs\/components\/dialog$/);
			await expect(toggle).toHaveAttribute("aria-expanded", "false");
			await expect(aside).toHaveJSProperty("inert", true);

			await page.setViewportSize({ width: 1024, height: 900 });
			await expect(aside).toHaveJSProperty("inert", false);
			await expect(aside).toBeVisible();
		});
	});
}
