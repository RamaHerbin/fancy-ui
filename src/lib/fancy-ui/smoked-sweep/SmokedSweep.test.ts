import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import SmokedSweep from "./SmokedSweep.svelte";

afterEach(() => cleanup());

describe("SmokedSweep", () => {
	it("renders nothing of its own", () => {
		const { container } = render(SmokedSweep);
		expect(container.innerHTML.replace(/<!--.*?-->/g, "").trim()).toBe("");
	});

	it("sweeps with its options and swaps while covered", async () => {
		const { component } = render(SmokedSweep, { duration: 240, direction: "up" });
		const swap = vi.fn();
		await component.sweep(swap);
		expect(swap).toHaveBeenCalledTimes(1);
		expect(document.querySelector("[data-smoked-sweep]")).toBeNull();
	});

	it("cancels a running sweep", async () => {
		const { component } = render(SmokedSweep, { duration: 4000 });
		const run = component.sweep();
		setTimeout(() => component.cancel(), 20);
		await expect(run).rejects.toMatchObject({ name: "AbortError" });
	});

	it("cancels its sweep when unmounted", async () => {
		const { component, unmount } = render(SmokedSweep, { duration: 4000 });
		const run = component.sweep();
		setTimeout(unmount, 20);
		await expect(run).rejects.toMatchObject({ name: "AbortError" });
		expect(document.querySelector("[data-smoked-sweep]")).toBeNull();
	});
});
