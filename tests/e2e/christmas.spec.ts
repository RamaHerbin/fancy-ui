import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
	await page.route("https://api.github.com/**", (route) =>
		route.fulfill({ json: { stargazers_count: 0 } })
	);
});

test.describe("/christmas", () => {
	test("one h1, the five components, each linked to its docs", async ({ page }) => {
		const errors: string[] = [];
		page.on("pageerror", (error) => errors.push(error.message));
		page.on("console", (message) => {
			if (message.type() === "error") errors.push(message.text());
		});
		const res = await page.goto("/christmas");
		expect(res?.status()).toBe(200);
		await expect(page.locator("h1")).toHaveCount(1);
		for (const slug of ["snowfall", "string-lights", "frost-glass", "ornament", "gift-reveal"]) {
			await expect(page.locator(`main a[href="/docs/components/${slug}"]`)).toHaveCount(1);
		}
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/christmas$/);
		expect(errors).toEqual([]);
	});

	test("the gift opens onto the three install lines", async ({ page }) => {
		await page.goto("/christmas");
		const gift = page.getByRole("button", { name: "Open the gift" });
		await expect(gift).toHaveAttribute("aria-expanded", "false");
		// A click before hydration is lost on the prerendered button: retry until it takes.
		await expect(async () => {
			await gift.click();
			await expect(gift).toHaveAttribute("aria-expanded", "true", { timeout: 1000 });
		}).toPass();
		for (const pkg of ["fancy-ui-svelte", "fancy-ui-react", "fancy-ui-vue"]) {
			await expect(page.getByText(`pnpm add ${pkg}`, { exact: true }).first()).toBeVisible();
		}
		await expect(page.getByRole("link", { name: "Read the docs" })).toBeVisible();
	});

	test("under reduced motion nothing decorative keeps running", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto("/christmas");
		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
		await page.waitForTimeout(600);
		await page.evaluate(() => window.scrollTo(0, 0));
		await page.waitForTimeout(400);
		const running = await page.evaluate(
			() =>
				document
					.getAnimations()
					.filter((animation) => !(animation instanceof CSSTransition))
					.filter((animation) => animation.playState === "running").length
		);
		expect(running).toBe(0);
	});
});
