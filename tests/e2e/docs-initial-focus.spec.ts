import { expect, test } from "@playwright/test";

// Component pages with a props playground below the fold: loading one must
// leave the page at the top with nothing focused.
const PAGES = ["/docs/components/button", "/docs/components/dialog", "/docs/components/select"];

test.describe("docs pages open at the top", () => {
	for (const path of PAGES) {
		test(`${path} keeps scroll and focus after load`, async ({ page }) => {
			await page.goto(path);
			await page.waitForLoadState("networkidle");
			// The playground footer is in the DOM once the page has hydrated.
			await expect(page.getByRole("button", { name: "Customize" })).toBeAttached();
			// Leave the effects a few frames to settle.
			await page.evaluate(
				() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
			);

			expect(await page.evaluate(() => window.scrollY)).toBe(0);
			expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
		});
	}

	test("closing the playground panel returns focus to Customize", async ({ page }) => {
		await page.goto("/docs/components/button");
		await page.waitForLoadState("networkidle");
		const customize = page.getByRole("button", { name: "Customize" });
		await customize.click();
		const panel = page.getByRole("dialog", { name: "Customize props" });
		await expect(panel.getByRole("button", { name: "Close", exact: true })).toBeFocused();
		await page.keyboard.press("Escape");
		await expect(customize).toBeFocused();
	});
});
