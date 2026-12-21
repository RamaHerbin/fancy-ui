import { cleanup, render } from "@testing-library/svelte";
import { isHttpError } from "@sveltejs/kit";
import { afterEach, describe, expect, it } from "vitest";
import { lab } from "$lib/lab/registry.js";
import Index from "./+page.svelte";
import { entries, load as stageLoad } from "./[slug]/+page.js";

afterEach(cleanup);

function statusOf(fn: () => unknown): number | null {
	try {
		fn();
		return null;
	} catch (e) {
		if (isHttpError(e)) return e.status;
		throw e;
	}
}

describe("lab stage route", () => {
	it("404s an unknown experiment", () => {
		const run = (slug: string) => () =>
			stageLoad({ params: { slug } } as Parameters<typeof stageLoad>[0]);
		expect(statusOf(run("does-not-exist"))).toBe(404);
		expect(statusOf(run("koi-ripple-pond"))).toBeNull();
	});

	it("prerenders every real experiment and never a sample", async () => {
		const slugs = (await entries()).map((e) => e.slug);
		expect(slugs).toContain("koi-ripple-pond");
		expect(slugs.length).toBe(lab.entries.filter((e) => !e.sample).length);
		expect(slugs.some((s) => s.startsWith("_"))).toBe(false);
	});
});

describe("lab index", () => {
	it("renders a linked tile per experiment with name, family, technique and credit", () => {
		const { container, getByRole } = render(Index, { data: {} } as never);
		const tiles = [...container.querySelectorAll("[data-lab-tile]")].map((t) =>
			t.getAttribute("data-lab-tile")
		);
		expect(tiles).toEqual(expect.arrayContaining(["koi-ripple-pond", "_sample-css"]));
		const koi = container.querySelector('[data-lab-tile="koi-ripple-pond"]')!;
		expect(koi.textContent).toContain("Koi Ripple Pond");
		expect(koi.textContent).toContain("WebGL2");
		expect(koi.textContent).toMatch(/Inspired by .+ by .+/);
		expect(getByRole("link", { name: "Koi Ripple Pond" }).getAttribute("href")).toBe(
			"/lab/koi-ripple-pond"
		);
		// Samples (dev only) are flagged.
		const css = container.querySelector('[data-lab-tile="_sample-css"]')!;
		expect(css.textContent).toContain("sample");
		// Nothing is mounted until a tile is near the viewport.
		expect(container.querySelector("[data-lab-host]")).toBeNull();
	});

	it("says up front that these are experiments, not components", () => {
		const { getByRole } = render(Index, { data: {} } as never);
		const notice = getByRole("complementary", { name: "About the lab" });
		expect(notice.textContent).toContain("Experiments, not components.");
		expect(notice.textContent).toContain("not part of the npm packages");
	});

	it("filters by style family", async () => {
		const { getByRole, container } = render(Index, { data: {} } as never);
		const all = container.querySelectorAll("[data-lab-tile]").length;
		getByRole("button", { name: "sample" }).click();
		await Promise.resolve();
		const shown = container.querySelectorAll("[data-lab-tile]");
		expect(shown.length).toBeLessThan(all);
		expect([...shown].every((t) => t.getAttribute("data-lab-tile")!.startsWith("_"))).toBe(true);
		expect(getByRole("button", { name: "sample" }).getAttribute("aria-pressed")).toBe("true");
	});
});
