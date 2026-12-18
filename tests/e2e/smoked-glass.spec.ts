import { expect, test, type Page } from "@playwright/test";
import { collectConsoleErrors, routeGithubApi } from "./_helpers/console-guard";

/**
 * SmokedGlass over a page backdrop, in a real browser: the engine turns on,
 * the canvas shows the page behind it, a cross-origin image under the glass
 * logs nothing, and without WebGL2 the CSS glass stays.
 */

// Headless Chromium has no WebGL without a software GPU.
test.use({ launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

const PAGE = "/docs/components/smoked-glass";
/** Mean chroma (0..255) above which the canvas shows the coloured page: flat smoke measured 4.3, this page 13.1. */
const CHROMA = 8;
/** The Basic Usage glass: it reads the page behind it. */
const BASIC = "[data-glass-host]:has-text('Night shift')";

/** Share of opaque pixels and mean chroma of a glass canvas (it is 2D, never tainted). */
async function canvasStats(page: Page, selector: string) {
	return page
		.locator(selector)
		.first()
		.evaluate((host) => {
			const c = host.querySelector<HTMLCanvasElement>("canvas[data-glass-canvas]")!;
			const t = document.createElement("canvas");
			t.width = c.width;
			t.height = c.height;
			const x = t.getContext("2d")!;
			x.drawImage(c, 0, 0);
			const d = x.getImageData(0, 0, t.width, t.height).data;
			let opaque = 0;
			let chroma = 0;
			for (let i = 0; i < d.length; i += 4) {
				if (d[i + 3]! < 200) continue;
				opaque++;
				chroma += Math.max(d[i]!, d[i + 1]!, d[i + 2]!) - Math.min(d[i]!, d[i + 1]!, d[i + 2]!);
			}
			// Flat smoke is neutral grey; the page behind brings its hues in.
			return { opaque: opaque / (d.length / 4), chroma: opaque ? chroma / opaque : 0 };
		});
}

test.describe("SmokedGlass over the page", () => {
	test.beforeEach(async ({ page }) => {
		await routeGithubApi(page);
	});

	test("turns the engine on and draws the page behind the glass", async ({ page }) => {
		const { errors } = collectConsoleErrors(page);
		await page.goto(PAGE);
		const glass = page.locator(BASIC).first();
		await glass.scrollIntoViewIfNeeded();
		await expect(glass).toHaveAttribute("data-glass", "on");
		// The backdrop (glows, rings, type) arrives after the first build.
		await expect
			.poll(async () => (await canvasStats(page, BASIC)).chroma, { timeout: 5000 })
			.toBeGreaterThan(CHROMA);
		expect((await canvasStats(page, BASIC)).opaque).toBeGreaterThan(0.5);
		expect(errors).toEqual([]);
	});

	test("logs nothing with a cross-origin image under the glass", async ({ page }) => {
		const { errors } = collectConsoleErrors(page);
		// A cross-origin PNG served without CORS headers: drawing it would taint.
		const png = Buffer.from(
			"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
			"base64"
		);
		await page.route("https://images.example.test/**", (route) =>
			route.fulfill({ status: 200, contentType: "image/png", body: png })
		);
		await page.goto(PAGE);
		const glass = page.locator(BASIC).first();
		await glass.scrollIntoViewIfNeeded();
		await expect(glass).toHaveAttribute("data-glass", "on");
		await glass.evaluate(async (host) => {
			const img = document.createElement("img");
			img.src = "https://images.example.test/stripes.png";
			img.alt = "";
			img.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover";
			host.parentElement!.querySelector("[aria-hidden='true']")!.append(img);
			await img.decode();
		});
		// Let the capture rebuild and the glass repaint over the new image.
		await page.waitForTimeout(800);
		const stats = await canvasStats(page, BASIC);
		expect(stats.opaque).toBeGreaterThan(0.5);
		expect(errors).toEqual([]);
	});

	test("keeps the CSS glass without WebGL2", async ({ page }) => {
		await page.addInitScript(() => {
			const original = HTMLCanvasElement.prototype.getContext;
			HTMLCanvasElement.prototype.getContext = function (
				this: HTMLCanvasElement,
				type: string,
				...rest: unknown[]
			) {
				if (type === "webgl2") return null;
				return (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
			} as typeof original;
		});
		await page.goto(PAGE);
		const glass = page.locator(BASIC).first();
		await glass.scrollIntoViewIfNeeded();
		await page.waitForTimeout(500);
		await expect(glass).not.toHaveAttribute("data-glass", "on");
		const look = await glass.evaluate((host) => {
			const s = getComputedStyle(host);
			const canvas = host.querySelector("canvas[data-glass-canvas]")!;
			return {
				filter: s.backdropFilter || s.getPropertyValue("-webkit-backdrop-filter"),
				canvas: getComputedStyle(canvas).visibility,
			};
		});
		expect(look.filter).toContain("blur");
		expect(look.canvas).toBe("hidden");
	});
});
