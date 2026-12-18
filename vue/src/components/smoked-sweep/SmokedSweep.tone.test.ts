import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";

const sweep = vi.fn((..._args: unknown[]) => Promise.resolve());
vi.mock("./smoked-sweep.js", () => ({ smokedSweep: (...args: unknown[]) => sweep(...args) }));

import SmokedSweep from "./SmokedSweep.vue";

type Exposed = { sweep: () => Promise<void> };

afterEach(() => sweep.mockClear());

describe("SmokedSweep tone", () => {
	it("passes auto to the function by default", async () => {
		const wrapper = mount(SmokedSweep);
		await (wrapper.vm as unknown as Exposed).sweep();
		expect(sweep).toHaveBeenCalledWith(expect.objectContaining({ tone: "auto" }));
		wrapper.unmount();
	});

	it("passes a fixed tone through", async () => {
		const wrapper = mount(SmokedSweep, { props: { tone: "day" } });
		await (wrapper.vm as unknown as Exposed).sweep();
		expect(sweep).toHaveBeenCalledWith(expect.objectContaining({ tone: "day" }));
		wrapper.unmount();
	});
});
