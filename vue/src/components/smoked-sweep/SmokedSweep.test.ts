import { cleanup, render } from "@testing-library/vue";
import { mount } from "@vue/test-utils";
import { renderToString } from "vue/server-renderer";
import { createSSRApp } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import SmokedSweep from "./SmokedSweep.vue";

type Exposed = {
	sweep: (onCovered?: () => void | Promise<void>) => Promise<void>;
	cancel: () => void;
};

afterEach(() => cleanup());

describe("SmokedSweep", () => {
	it("renders nothing of its own", () => {
		const { container } = render(SmokedSweep);
		expect(container.innerHTML.replace(/<!--.*?-->/g, "").trim()).toBe("");
	});

	it("renders no markup on the server", async () => {
		const html = await renderToString(createSSRApp(SmokedSweep));
		expect(html.replace(/<!--.*?-->/g, "").trim()).toBe("");
	});

	it("sweeps with its options and swaps while covered", async () => {
		const wrapper = mount(SmokedSweep, { props: { duration: 240, direction: "up" } });
		const swap = vi.fn();
		await (wrapper.vm as unknown as Exposed).sweep(swap);
		expect(swap).toHaveBeenCalledTimes(1);
		expect(document.querySelector("[data-smoked-sweep]")).toBeNull();
		wrapper.unmount();
	});

	it("reports the phase through v-model:phase", async () => {
		const seen: string[] = [];
		const wrapper = mount(SmokedSweep, {
			props: { duration: 240, "onUpdate:phase": (p: string) => seen.push(p) },
		});
		await (wrapper.vm as unknown as Exposed).sweep();
		expect(seen.length).toBeGreaterThan(0);
		expect(seen.at(-1)).toBe("idle");
		wrapper.unmount();
	});

	it("cancels a running sweep", async () => {
		const wrapper = mount(SmokedSweep, { props: { duration: 4000 } });
		const run = (wrapper.vm as unknown as Exposed).sweep();
		setTimeout(() => (wrapper.vm as unknown as Exposed).cancel(), 20);
		await expect(run).rejects.toMatchObject({ name: "AbortError" });
		wrapper.unmount();
	});

	it("cancels its sweep when unmounted", async () => {
		const wrapper = mount(SmokedSweep, { props: { duration: 4000 } });
		const run = (wrapper.vm as unknown as Exposed).sweep();
		setTimeout(() => wrapper.unmount(), 20);
		await expect(run).rejects.toMatchObject({ name: "AbortError" });
		expect(document.querySelector("[data-smoked-sweep]")).toBeNull();
	});
});
