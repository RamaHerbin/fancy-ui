import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";

const sweep = vi.fn((..._args: unknown[]) => Promise.resolve());

vi.mock("./smoked-sweep.js", async (original) => ({
	...(await original<typeof import("./smoked-sweep.js")>()),
	smokedSweep: (...args: unknown[]) => sweep(...args),
}));

import SmokedSweep from "./SmokedSweep.svelte";

afterEach(() => {
	cleanup();
	sweep.mockClear();
});

describe("SmokedSweep tone", () => {
	it("passes auto to smokedSweep by default", async () => {
		const { component } = render(SmokedSweep);
		await component.sweep();
		expect(sweep).toHaveBeenCalledWith(expect.objectContaining({ tone: "auto" }));
	});

	it("passes a fixed tone through", async () => {
		const { component } = render(SmokedSweep, { tone: "day" });
		await component.sweep();
		expect(sweep).toHaveBeenCalledWith(expect.objectContaining({ tone: "day" }));
	});
});
