import { expect, test } from "@playwright/test";

test.describe("Site footer on the home page", () => {
	test("renders the link columns and the install block without console errors", async ({
		page,
	}) => {
		// Library demos elsewhere may log this when the browser has no WebGL;
		// it is their documented fallback, not a failure.
		const KNOWN_NOISE = ["Unable to initialize WebGL."];
		const consoleErrors: string[] = [];
		page.on("console", (msg) => {
			if (msg.type() === "error" && !KNOWN_NOISE.includes(msg.text())) {
				consoleErrors.push(msg.text());
			}
		});

		// The star counter calls the public API, which answers 403 once a shared
		// runner is rate limited: keep the test off the network.
		await page.route("https://api.github.com/**", (route) =>
			route.fulfill({ json: { stargazers_count: 0 } })
		);

		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto("/");

		const footer = page.locator("footer").last();
		await footer.scrollIntoViewIfNeeded();
		await expect(footer).toBeVisible();

		for (const title of ["Docs", "Resources", "Community"]) {
			await expect(footer.getByText(title, { exact: true })).toBeVisible();
		}
		await expect(footer.getByRole("link", { name: "Components" })).toHaveAttribute(
			"href",
			"/docs/components"
		);
		await expect(footer.getByRole("link", { name: "Inspiration" })).toHaveAttribute(
			"href",
			"/inspiration"
		);

		// The install block follows the framework store, so it carries the switch.
		await expect(footer.getByRole("radiogroup")).toBeVisible();
		await expect(footer.getByText(/pnpm add fancy-ui-/).first()).toBeVisible();

		expect(consoleErrors, `unexpected console errors:\n${consoleErrors.join("\n")}`).toEqual([]);
	});

	test("the wordmark forms on scroll, disperses under the pointer and returns", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto("/?season=off");
		await expect(page.locator("[data-preview-card] .save[aria-pressed]").first()).toBeAttached();
		await page.evaluate(() => document.fonts.ready);

		const mark = page.locator('[data-scroll="wordmark"]');
		const canvas = mark.locator("canvas");
		await expect(canvas).toHaveCount(0);

		// Sample a patch inside the F stem. Compare light across states instead of
		// matching the exact grain, which depends on the platform's font rendering.
		const light = () =>
			canvas.evaluate((node: HTMLCanvasElement) => {
				const size = Math.round(node.width * 0.016);
				const x = Math.round(node.width * 0.085 - size / 2);
				const y = Math.round(node.height / 2 - size / 2);
				const { data } = node.getContext("2d")!.getImageData(x, y, size, size);
				let sum = 0;
				for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
				return sum / (size * size);
			});
		const start = () =>
			mark.evaluate((node) =>
				window.scrollBy(0, node.getBoundingClientRect().top - window.innerHeight + 65)
			);
		const end = () =>
			page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

		await start();
		await expect(canvas).toBeAttached();
		await expect(mark.locator("span")).toHaveCount(0);
		await expect.poll(light).toBeLessThan(20);
		await end();
		await expect(mark).toBeInViewport({ ratio: 1 });
		await expect.poll(light).toBeGreaterThan(90);
		const bounds = await canvas.boundingBox();
		await canvas.hover({ position: { x: bounds!.width * 0.085, y: bounds!.height / 2 } });
		await expect.poll(light).toBeLessThan(75);
		await page.mouse.move(2, 2);
		await expect.poll(light).toBeGreaterThan(90);
		await start();
		await expect.poll(light).toBeLessThan(20);
		await page.evaluate(() => window.scrollTo(0, 0));
		await expect(canvas).toHaveCount(0);
	});

	test("reducing motion on mobile keeps a static wordmark in the same space", async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto("/?season=off");
		await expect(page.locator("[data-preview-card] .save[aria-pressed]").first()).toBeAttached();
		const mark = page.locator('[data-scroll="wordmark"]');
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		await expect(mark.locator("canvas")).toBeInViewport({ ratio: 1 });
		const height = await mark.evaluate((node) => node.clientHeight);
		await page.emulateMedia({ reducedMotion: "reduce" });
		await expect(mark.locator("canvas")).toHaveCount(0);
		await expect(mark.getByText("FancyUI")).toBeVisible();
		expect(await mark.evaluate((node) => node.clientHeight)).toBe(height);
	});
});
