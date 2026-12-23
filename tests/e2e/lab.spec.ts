import { expect, test, type Page } from "@playwright/test";
import { routeGithubApi } from "./_helpers/console-guard";

/**
 * /lab end to end: URL state, history, the saved store, the player that loads
 * on click only, the redirects from the old addresses, and the layout at three
 * widths. The publisher's player is stubbed: the suite stays offline.
 */

const POST = "holo-card-effect";
const PLAYER = "https://platform.twitter.com/**";

test.beforeEach(async ({ page }) => {
	await routeGithubApi(page);
});

async function open(page: Page, path: string) {
	await page.goto(path);
	await page.locator("main[data-ready]").waitFor();
}

const cards = (page: Page) => page.locator("article.lc");

/** Answers the player's document with one that sends the given messages. */
async function stubPlayer(page: Page, methods: string[]) {
	const calls = methods.map((method) => ({
		"twttr.embed": { method: `twttr.private.${method}`, params: [{ width: 550, height: 640 }] },
	}));
	await page.route(PLAYER, (route) =>
		route.fulfill({
			contentType: "text/html",
			body: `<body>player<script>for (const c of ${JSON.stringify(calls)}) parent.postMessage(c, "*")</script>`,
		})
	);
}

/** Hosts asked for anything, other than the site's own. */
function thirdParties(page: Page): string[] {
	const hosts: string[] = [];
	page.on("request", (request) => {
		const url = new URL(request.url());
		if (!url.protocol.startsWith("http")) return;
		// Site-wide, not this page's: the header's star counter (stubbed), and the
		// analytics script, which only `vite dev` loads from its vendor's host.
		if (["localhost", "api.github.com", "va.vercel-scripts.com"].includes(url.hostname)) return;
		hosts.push(url.hostname);
	});
	return hosts;
}

test.describe("lab gallery", () => {
	test("a deep link applies its filter after hydration", async ({ page }) => {
		await open(page, "/lab?interaction=press");
		const count = await cards(page).count();
		expect(count).toBeGreaterThan(0);
		const lists = await cards(page).evaluateAll((nodes) =>
			nodes.map((node) => (node as HTMLElement).dataset.interactions ?? "")
		);
		for (const list of lists) expect(list.split(" ")).toContain("press");
		await expect(
			page.getByRole("button", { name: /Remove filter Interaction: Press/ })
		).toBeVisible();
		await expect(page.locator('[data-facet-value="press"]')).toHaveAttribute(
			"aria-pressed",
			"true"
		);
		await expect(page.locator("p.count")).toHaveText(new RegExp(`${count} of \\d+ references`));
	});

	test("a facet toggle writes the URL and Back restores it", async ({ page }) => {
		await open(page, "/lab");
		const total = await cards(page).count();
		await page.locator('[data-facet-value="press"]').click();
		await expect(page).toHaveURL(/\/lab\?interaction=press$/);
		await expect.poll(() => cards(page).count()).toBeLessThan(total);
		await page.goBack();
		await expect(page).toHaveURL(/\/lab$/);
		await expect.poll(() => cards(page).count()).toBe(total);
	});

	test("typing updates ?q= with a single history entry", async ({ page }) => {
		await open(page, "/lab");
		const before = await page.evaluate(() => history.length);
		const field = page.getByRole("searchbox", { name: "Search the Lab" });
		await field.click();
		await field.pressSequentially("glass", { delay: 60 });
		await expect(page).toHaveURL(/\?q=glass$/);
		await field.pressSequentially("e", { delay: 60 });
		await expect(page).toHaveURL(/\?q=glasse$/);
		await field.press("Backspace");
		await expect(page).toHaveURL(/\?q=glass$/);
		expect(await page.evaluate(() => history.length)).toBe(before + 1);
		await expect(field).toBeFocused();
		await page.goBack();
		await expect(page).toHaveURL(/\/lab$/);
		await expect(field).toHaveValue("");
	});

	test("a facet toggle while a search is pending makes one history entry", async ({ page }) => {
		await open(page, "/lab");
		const before = await page.evaluate(() => history.length);
		await page.getByRole("searchbox", { name: "Search the Lab" }).fill("glass");
		await page.locator('[data-facet-value="drag"]').click();
		await expect(page).toHaveURL(/\?q=glass&interaction=drag$/);
		await page.waitForTimeout(300); // past the debounce: nothing else may land
		expect(await page.evaluate(() => history.length)).toBe(before + 1);
	});

	test("the home search fills the gallery field, and the header link clears it", async ({
		page,
	}) => {
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		const home = page.getByRole("searchbox", { name: "Search the Lab" }).first();
		await home.fill("glass");
		await home.press("Enter");
		await expect(page).toHaveURL(/\/lab\?q=glass$/);
		await page.locator("main[data-ready]").waitFor();
		const field = page.getByRole("searchbox", { name: "Search the Lab" });
		await expect(field).toHaveValue("glass");
		await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Lab" }).click();
		await expect(page).toHaveURL(/\/lab$/);
		await expect(field).toHaveValue("");
	});

	test("saving a card does not navigate and survives a reload on the saved page", async ({
		page,
	}) => {
		await open(page, "/lab");
		const first = cards(page).first();
		const title = (await first.locator("h3").textContent())!.trim();
		const save = first.getByRole("button", { name: `Save ${title}` });
		await save.click();
		await expect(page).toHaveURL(/\/lab$/);
		await expect(save).toHaveAttribute("aria-pressed", "true");
		await open(page, "/lab/saved");
		await page.reload();
		await page.locator("main[data-ready]").waitFor();
		await expect(page.locator("article.lc h3")).toHaveText([title]);
		await page.getByRole("button", { name: "Clear all" }).click();
		await expect(page.getByText("Nothing saved yet")).toBeVisible();
	});

	test("keyboard: Tab goes save, title, play, and Enter opens the page", async ({ page }) => {
		await open(page, "/lab");
		const card = cards(page).first();
		await card.locator("button.save").focus();
		await page.keyboard.press("Tab");
		await expect(card.locator("h3 a")).toBeFocused();
		const ring = await card.locator(".face").evaluate((el) => getComputedStyle(el).outlineStyle);
		expect(ring).toBe("solid");
		await page.keyboard.press("Tab");
		await expect(card.locator("a.play")).toBeFocused();
		await page.keyboard.press("Shift+Tab");
		await page.keyboard.press("Enter");
		await expect(page).toHaveURL(/\/lab\/[a-z0-9-]+$/);
	});

	for (const [width, height] of [
		[375, 812],
		[768, 1024],
		[1440, 900],
	]) {
		test(`no horizontal overflow at ${width}px`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			for (const path of ["/lab", `/lab/${POST}`, "/lab/number-flow-digit-spin", "/lab/saved"]) {
				await page.goto(path);
				await page.waitForLoadState("networkidle");
				const overflow = await page.evaluate(
					() => document.documentElement.scrollWidth - window.innerWidth
				);
				expect(overflow, path).toBeLessThanOrEqual(0);
			}
		});
	}
});

test.describe("lab reference", () => {
	test("credits the author, links to the original, and an unknown slug is a 404", async ({
		page,
		request,
	}) => {
		expect((await page.goto(`/lab/${POST}`))?.status()).toBe(200);
		await expect(page.getByRole("heading", { level: 1 })).toHaveText("Holo Card Effect");
		const original = page.getByRole("link", { name: /View original/ });
		await expect(original).toHaveAttribute("href", /^https:\/\/x\.com\//);
		await expect(original).toHaveAttribute("target", "_blank");
		await expect(original).toHaveAttribute("rel", "noopener noreferrer");
		expect((await request.get("/lab/nope")).status()).toBe(404);
	});

	test("asks no other site for anything until Play is pressed", async ({ page }) => {
		await stubPlayer(page, ["resize", "rendered"]);
		const asked = thirdParties(page);
		await open(page, "/lab");
		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
		await cards(page).first().hover();
		await page.goto(`/lab/${POST}`);
		await page.waitForLoadState("networkidle");
		expect(asked).toEqual([]);
		await page.getByRole("button", { name: "Play the original post" }).click();
		const frame = page.locator("iframe");
		await expect(page.locator("[data-player]")).toHaveAttribute("data-player", "ready");
		await expect(frame).toHaveCSS("height", "640px");
		expect(new Set(asked)).toEqual(new Set(["platform.twitter.com"]));
	});

	test("Play on a card opens the page with the player loading; a reload rests", async ({
		page,
	}) => {
		await stubPlayer(page, ["rendered"]);
		await open(page, "/lab");
		await cards(page).first().locator("a.play").click();
		await expect(page.locator("[data-player]")).toHaveAttribute("data-player", "ready");
		const shared = page.url();
		await page.goto("about:blank");
		await page.goto(shared);
		await expect(page.locator("[data-player]")).toHaveAttribute("data-player", "idle");
		await expect(page.locator("iframe")).toHaveCount(0);
	});

	test("a post the player cannot find leaves the way to the original", async ({ page }) => {
		await stubPlayer(page, ["no_results"]);
		await page.goto(`/lab/${POST}`);
		await page.waitForLoadState("networkidle");
		await page.getByRole("button", { name: "Play the original post" }).click();
		await expect(page.getByText("The post did not load here.")).toBeVisible();
		await expect(page.getByRole("link", { name: /View it on X/ })).toBeVisible();
	});

	test("Next walks the list and starts at rest", async ({ page }) => {
		await stubPlayer(page, ["rendered"]);
		await page.goto(`/lab/${POST}`);
		await page.waitForLoadState("networkidle");
		await page.getByRole("button", { name: "Play the original post" }).click();
		await expect(page.locator("iframe")).toHaveCount(1);
		await page.locator('a[rel="next"]').click();
		await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Holo Card Effect");
		await expect(page.locator("iframe")).toHaveCount(0);
	});

	test("Copy brief writes the brief to the clipboard", async ({ page, context }) => {
		await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		await page.goto(`/lab/${POST}`);
		await page.waitForLoadState("networkidle");
		await page.getByRole("button", { name: "Copy brief" }).click();
		await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
		const text = await page.evaluate(() => navigator.clipboard.readText());
		expect(text).toContain("Holo Card Effect");
		expect(text).toContain(`/lab/${POST}`);
	});
});

test("the old addresses redirect permanently", async ({ request }) => {
	for (const [from, to] of [
		["/finds", "/lab"],
		["/inspiration", "/lab"],
		["/inspiration?style=glass", "/lab?style=glass"],
		["/inspiration/saved", "/lab/saved"],
		["/inspiration/auto-animate-list", "/lab/auto-animate-list"],
		["/inspiration/pulse-beam", "/docs/components/pulse-beam"],
	]) {
		const response = await request.get(from, { maxRedirects: 0 });
		expect(response.status(), from).toBe(301);
		expect(response.headers()["location"], from).toBe(to);
	}
});
