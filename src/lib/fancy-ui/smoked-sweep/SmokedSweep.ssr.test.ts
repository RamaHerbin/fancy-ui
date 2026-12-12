// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { render } from "svelte/server";
import SmokedSweep from "./SmokedSweep.svelte";
import { smokedSweep } from "./smoked-sweep";

describe("SmokedSweep (SSR)", () => {
	it("renders no markup", () => {
		expect(
			render(SmokedSweep)
				.body.replace(/<!--.*?-->/g, "")
				.trim()
		).toBe("");
	});

	it("on the server, only runs the swap", async () => {
		const swap = vi.fn();
		await smokedSweep({ onCovered: swap });
		expect(swap).toHaveBeenCalledTimes(1);
	});
});
