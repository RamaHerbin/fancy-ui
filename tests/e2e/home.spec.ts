import { expect, test, type Page } from "@playwright/test";

/** The save buttons only carry `aria-pressed` after mount: a hydration signal. */
async function hydrated(page: Page) {
	await expect(page.locator("[data-preview-card] .save[aria-pressed]").first()).toBeAttached();
}

// Position a stationary frame, then let the scroll event and its animation
// frame flush before sampling the actual rendered geometry.
async function position(page: Page, frame: string, top: number) {
	await page
		.locator(`[data-scroll="${frame}"]`)
		.first()
		.evaluate(async (node, top) => {
			window.scrollBy(0, node.getBoundingClientRect().top - top);
			await new Promise<void>((done) =>
				requestAnimationFrame(() => requestAnimationFrame(() => done()))
			);
		}, top);
}

// The crossing follows the ribbon, independent of the width of the layout.
function crossing(page: Page) {
	return page.locator('[data-scroll="ribbon"] .glint').evaluate((node) => {
		const { left, width } = node.getBoundingClientRect();
		return (left + width / 2) / window.innerWidth;
	});
}

test.describe("Home", () => {
	test("the first row of demos is fully visible at 1440×900", async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto("/");
		const posters = page.locator("[data-preview-card] img");
		await expect(posters).toHaveCount(6);
		for (let i = 0; i < 3; i++) {
			const box = await posters.nth(i).boundingBox();
			expect(box).not.toBeNull();
			expect(box!.y + box!.height).toBeLessThanOrEqual(900);
		}
	});

	test("at 390×844 nothing overflows and the first demo starts on screen", async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto("/");
		await hydrated(page);
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - window.innerWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
		const box = await page.locator("[data-preview-card] img").first().boundingBox();
		expect(box!.y).toBeLessThan(844);
	});

	test("the inspiration search submits to the gallery", async ({ page }) => {
		await page.goto("/");
		await hydrated(page);
		const search = page.getByRole("main").getByRole("search");
		await search.getByRole("searchbox").fill("magnetic button");
		await search.getByRole("searchbox").press("Enter");
		await expect(page).toHaveURL(/\/inspiration\?q=magnetic(%20|\+)button$/);
	});

	test("the framework choice persists and drives the install line", async ({ page }) => {
		await page.goto("/");
		await hydrated(page);
		const install = page.locator("[data-install]");
		const line = install.locator("[data-install-line]");
		await expect(line).toContainText("pnpm add fancy-ui-svelte");

		await install.getByRole("radiogroup").getByRole("radio", { name: "React" }).click();
		await expect(line).toContainText("pnpm add fancy-ui-react");
		expect(await page.evaluate(() => localStorage.getItem("fancy-ui-framework"))).toBe("react");

		// The demo toolbar shares the store, including the live install example.
		await expect(page.getByRole("button", { name: "Copy pnpm add fancy-ui-react" })).toBeVisible();
		await expect(
			page
				.getByRole("main")
				.getByRole("radiogroup", { name: "Framework", exact: true })
				.getByRole("radio", {
					name: "React",
				})
		).toHaveAttribute("aria-checked", "true");

		await install.getByRole("radiogroup").getByRole("radio", { name: "Vue" }).click();
		// The Vue package is on npm, so its line is an install command too.
		await expect(line).toContainText("pnpm add fancy-ui-vue");

		await page.reload();
		await hydrated(page);
		await expect(line).toContainText("pnpm add fancy-ui-vue");
	});

	test("the preview controls and their links are separate from saving", async ({ page }) => {
		await page.goto("/");
		await hydrated(page);
		const glass = page.getByRole("article", { name: "Liquid Glass" });
		const landscape = glass.getByRole("button", { name: "Sunrise" });
		await landscape.click();
		await expect(landscape).toHaveAttribute("aria-pressed", "true");
		await expect(glass.locator("img")).toHaveAttribute("src", "/landing/trail/06.webp");
		await glass.getByRole("button", { name: /Save/ }).click();
		await expect(glass.getByRole("button", { name: /Save/ })).toHaveAttribute(
			"aria-pressed",
			"true"
		);
		await expect(glass.getByRole("link", { name: "Liquid Glass", exact: true })).toHaveAttribute(
			"href",
			"/inspiration/liquid-glass"
		);
		await expect(glass.getByRole("link", { name: /Svelte code/ })).toHaveAttribute(
			"href",
			"/docs/components/liquid-glass"
		);

		const counter = page.getByRole("article", { name: "Text Roll" });
		await counter.getByRole("button", { name: "Increase" }).click();
		await expect(counter).toContainText("129");
		const card = page.getByRole("button", { name: "Flip postcard" });
		await card.press("Enter");
		await expect(card).toHaveAttribute("aria-pressed", "true");
	});

	test("the ribbon follows scrolling in both directions without shifting the layout", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto("/");
		await hydrated(page);
		await page.evaluate(() => document.fonts.ready);

		const ribbon = page.locator('[data-scroll="ribbon"]');
		const strand = ribbon.locator("path").first();
		const height = () => page.evaluate(() => document.documentElement.scrollHeight);
		await position(page, "ribbon", 580);
		const x = await crossing(page);
		const curve = await strand.getAttribute("d");
		const initialHeight = await height();

		await position(page, "ribbon", 110);
		expect(await crossing(page)).toBeGreaterThan(x + 0.3);
		expect(await strand.getAttribute("d")).not.toBe(curve);
		await position(page, "ribbon", 580);
		expect(await crossing(page)).toBeCloseTo(x, 3);
		expect(await strand.getAttribute("d")).toBe(curve);
		expect(await height()).toBe(initialHeight);
	});

	test("panels unfold into working controls and the installation settles before the footer", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.goto("/");
		await hydrated(page);
		await page.evaluate(() => document.fonts.ready);

		const chat = page.getByRole("group", { name: "AI chat surface demo" });
		await position(page, "composition", 710);
		const opening = await chat.boundingBox();
		await position(page, "composition", 150);
		const open = await chat.boundingBox();
		expect(open!.height).toBeGreaterThan(opening!.height + 40);
		const grid = page.getByRole("switch", { name: "Show layout grid" });
		await grid.click();
		await expect(grid).toHaveAttribute("aria-checked", "false");
		await position(page, "terminal", 180);
		await expect(page.locator("[data-install]")).toBeInViewport({ ratio: 1 });
	});

	test("the motion toggle pauses the page", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto("/");
		await hydrated(page);
		const title = page.getByRole("heading", { level: 1, name: "Interfaces that feel alive." });
		const shimmering = () =>
			title.evaluate((node) =>
				node
					.getAnimations({ subtree: true })
					.some(
						(animation) => animation instanceof CSSAnimation && animation.playState === "running"
					)
			);
		await expect.poll(shimmering).toBe(true);
		await page.getByRole("banner").getByRole("button", { name: "Pause motion" }).click();
		await expect.poll(shimmering).toBe(false);
		await expect(page.locator("html")).toHaveAttribute("data-motion", "paused");
		await position(page, "ribbon", 500);
		await expect(page.locator('[data-scroll][style*="--enter:"]')).toHaveCount(0);
		expect(await crossing(page)).toBeCloseTo(0.5, 3);
	});
});

test.describe("Home — reduced motion", () => {
	test("changing the OS setting mid-scroll restores a static, usable mobile layout", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 320, height: 680 });
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto("/");
		await hydrated(page);
		await position(page, "ribbon", 430);
		const first = await crossing(page);
		expect(first).toBeLessThan(0.4);
		await page.emulateMedia({ reducedMotion: "reduce" });
		await expect.poll(() => crossing(page)).toBeCloseTo(0.5, 3);
		await position(page, "ribbon", 120);
		await expect.poll(() => crossing(page)).toBeCloseTo(0.5, 3);
		await expect(page.locator('[data-scroll][style*="--enter:"]')).toHaveCount(0);
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await position(page, "ribbon", 430);
		await expect.poll(() => crossing(page)).toBeCloseTo(first, 3);
		await position(page, "terminal", 100);
		const line = page.locator("[data-install-line] code");
		expect(await line.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
	});

	test("shapes and palettes remain usable by keyboard without WebGL", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto("/");
		await hydrated(page);
		const controls = page.getByRole("group", { name: "Particle playground" });
		const wave = controls.getByRole("button", { name: "Wave" });
		await wave.press("Enter");
		await expect(wave).toHaveAttribute("aria-pressed", "true");
		await expect(controls.getByRole("button", { name: "Spark" })).toHaveAttribute(
			"aria-pressed",
			"false"
		);
		await expect(page.locator(".hero img")).toHaveAttribute("src", "/landing/wave.webp");
		await controls.getByRole("button", { name: "Change colors" }).press("Space");
		await expect(controls).toContainText("Lagoon palette");
		await expect(page.locator("canvas")).toHaveCount(0);
	});

	test("no canvas, and no running decorative animation", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto("/");
		await hydrated(page);
		// Bring every lazy section in, then come back.
		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
		await page.waitForTimeout(600);
		await page.evaluate(() => window.scrollTo(0, 0));
		await page.waitForTimeout(400);

		await expect(page.locator("canvas")).toHaveCount(0);
		const running = await page.evaluate(
			() =>
				[...document.querySelectorAll("[data-decorative]")]
					.flatMap((el) => el.getAnimations({ subtree: true }))
					// Finite hover/fade transitions are not loops; only animations count.
					.filter((animation) => !(animation instanceof CSSTransition))
					.filter((animation) => animation.playState === "running").length
		);
		expect(running).toBe(0);
	});
});
