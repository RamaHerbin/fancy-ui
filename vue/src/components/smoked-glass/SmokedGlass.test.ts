import { cleanup, render } from "@testing-library/vue";
import { mount } from "@vue/test-utils";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedGlass from "./SmokedGlass.vue";

const shape = {
	update: vi.fn(),
	remove: vi.fn(),
	press: vi.fn(),
	release: vi.fn(),
	hover: vi.fn(),
};
const view = { addShape: vi.fn(() => shape), update: vi.fn(), refresh: vi.fn(), detach: vi.fn() };
const attach = vi.fn<(...args: unknown[]) => typeof view | null>(() => view);

vi.mock("../../internals/glass/glass-engine.js", async (original) => ({
	...(await original<typeof import("../../internals/glass/glass-engine.js")>()),
	attachGlass: (...args: unknown[]) => attach(...args),
}));

function setReducedMotion(matches: boolean): void {
	window.matchMedia = ((query: string) => ({
		matches: matches && query.includes("reduce"),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

describe("SmokedGlass", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
		shape.update.mockClear();
		setReducedMotion(false);
	});

	afterEach(cleanup);

	it("renders its content over a decorative canvas", () => {
		const { container, getByText } = render(SmokedGlass, {
			slots: { default: "<p>Glass content</p>" },
		});
		expect(getByText("Glass content")).toBeTruthy();
		const canvas = container.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
		expect(container.querySelector(".fancy-smoked-glass")!.hasAttribute("data-glass-host")).toBe(
			true
		);
	});

	it("puts the decorative canvas in server markup", async () => {
		const html = await renderToString(createSSRApp(SmokedGlass));
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain("data-glass-canvas");
		expect(html).not.toContain("data-glass=");
	});

	it("attaches one view on its own elements and adds one shape on the root", () => {
		const { container } = render(SmokedGlass, {
			props: { smoke: 0.7, frost: 0.2, glow: "cyan", interactive: true },
		});
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		const root = container.querySelector(".fancy-smoked-glass")!;
		expect(opts.host).toBe(root);
		expect(opts.canvas).toBe(root.querySelector("canvas"));
		expect(opts.inner).toBe(root.querySelector(".fancy-smoked-glass-inner"));
		expect(opts).toMatchObject({
			smoke: 0.7,
			frost: 0.2,
			backdrop: "none",
			refresh: "settle",
			reducedMotion: false,
		});
		expect(view.addShape).toHaveBeenCalledWith(
			root,
			expect.objectContaining({ glow: "cyan", swell: true, press: true })
		);
	});

	it("forwards prop changes without re-attaching", async () => {
		const { rerender } = render(SmokedGlass, { props: { smoke: 0.6 } });
		await nextTick();
		view.update.mockClear();
		shape.update.mockClear();
		await rerender({ smoke: 0.8, frost: 0.9, glow: "#ff0000", interactive: true });
		await nextTick();
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ smoke: 0.8, frost: 0.9 })
		);
		expect(shape.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ glow: "#ff0000", swell: true, press: true })
		);
	});

	it("reads the page with a refresh mode, and refreshes on demand", async () => {
		const wrapper = mount(SmokedGlass, {
			props: { backdrop: "page", refresh: "live" },
			attachTo: document.body,
		});
		expect(attach.mock.calls[0]![0]).toMatchObject({ backdrop: "page", refresh: "live" });
		view.update.mockClear();
		await wrapper.setProps({ backdrop: "page", refresh: "manual" });
		await nextTick();
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ backdrop: "page", refresh: "manual" })
		);
		view.refresh.mockClear();
		(wrapper.vm as unknown as { refreshBackdrop(): void }).refreshBackdrop();
		expect(view.refresh).toHaveBeenCalledTimes(1);
		wrapper.unmount();
	});

	it("passes reduced motion to the engine", () => {
		setReducedMotion(true);
		render(SmokedGlass);
		expect((attach.mock.calls[0]![0] as Record<string, unknown>).reducedMotion).toBe(true);
	});

	it("detaches on unmount", () => {
		const { unmount } = render(SmokedGlass);
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("keeps the CSS glass when the engine cannot start", () => {
		attach.mockImplementation(() => null);
		const { container } = render(SmokedGlass);
		const root = container.querySelector(".fancy-smoked-glass")!;
		expect(root.hasAttribute("data-glass")).toBe(false);
		expect(view.addShape).not.toHaveBeenCalled();
	});

	it("exposes the root element as `ref`", () => {
		const wrapper = mount(SmokedGlass, { attachTo: document.body });
		const vm = wrapper.vm as unknown as { ref: HTMLDivElement | null };
		expect(vm.ref).toBe(wrapper.element);
		expect(vm.ref?.classList.contains("fancy-smoked-glass")).toBe(true);
		wrapper.unmount();
	});

	it("merges the class prop and passes other attributes to the root", () => {
		const { container } = render(SmokedGlass, {
			props: { class: "rounded-3xl p-6", id: "pane", "aria-label": "Plan" } as Record<
				string,
				unknown
			>,
		});
		const root = container.querySelector(".fancy-smoked-glass")!;
		expect(root.className).toContain("rounded-3xl");
		expect(root.className).not.toContain("rounded-[20px]");
		expect(root.id).toBe("pane");
		expect(root.getAttribute("aria-label")).toBe("Plan");
	});

	it("forwards tone to the engine and keeps a fixed tone on the host", async () => {
		const { container, rerender } = render(SmokedGlass, { props: {} });
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.tone).toBe("auto");
		const host = container.querySelector("[data-glass-host]")!;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
