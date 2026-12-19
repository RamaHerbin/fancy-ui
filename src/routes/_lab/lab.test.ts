import { cleanup, render } from "@testing-library/svelte";
import { isHttpError } from "@sveltejs/kit";
import { afterEach, describe, expect, it } from "vitest";
import { labGate } from "$lib/lab/guard.js";
import Index from "./+page.svelte";
import { load as stageServerLoad } from "./[slug]/+page.server.js";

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

describe("lab guard", () => {
	it("answers a real 404 outside dev", () => {
		expect(statusOf(() => labGate(false))).toBe(404);
	});

	it("lets dev through", () => {
		expect(statusOf(() => labGate(true))).toBeNull();
	});

	it("404s an unknown experiment on the stage route", () => {
		const run = (slug: string) => () =>
			stageServerLoad({ params: { slug } } as Parameters<typeof stageServerLoad>[0]);
		expect(statusOf(run("does-not-exist"))).toBe(404);
		expect(statusOf(run("_sample-css"))).toBeNull();
	});
});

describe("lab index", () => {
	it("renders a tile per sample with name, family and technique, samples flagged", () => {
		const { container, getByRole } = render(Index, { data: {} } as never);
		const tiles = container.querySelectorAll("[data-lab-tile]");
		expect([...tiles].map((t) => t.getAttribute("data-lab-tile"))).toEqual(
			expect.arrayContaining(["_sample-css", "_sample-canvas"])
		);
		const css = container.querySelector('[data-lab-tile="_sample-css"]')!;
		expect(css.textContent).toContain("Breathing bars");
		expect(css.textContent).toContain("sample · CSS");
		expect(css.textContent).toContain("sample");
		expect(getByRole("link", { name: "Breathing bars" }).getAttribute("href")).toBe(
			"/_lab/_sample-css"
		);
		// Nothing is mounted until a tile is near the viewport.
		expect(container.querySelector("[data-lab-host]")).toBeNull();
	});

	it("filters by style family", async () => {
		const { getByRole, container } = render(Index, { data: {} } as never);
		getByRole("button", { name: "sample" }).click();
		await Promise.resolve();
		expect(container.querySelectorAll("[data-lab-tile]").length).toBeGreaterThanOrEqual(2);
		expect(getByRole("button", { name: "sample" }).getAttribute("aria-pressed")).toBe("true");
	});
});
