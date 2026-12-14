import { cleanup, fireEvent, render } from "@testing-library/vue";
import { mount } from "@vue/test-utils";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, h, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedButton from "./SmokedButton.vue";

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

const slots = { default: "<span>Continue</span>" };

describe("SmokedButton", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
		for (const fn of Object.values(shape)) fn.mockClear();
		setReducedMotion(false);
	});

	afterEach(cleanup);

	it("renders a native button with its label over a decorative canvas", () => {
		const { getByRole, container } = render(SmokedButton, { slots });
		const button = getByRole("button", { name: "Continue" });
		expect(button.getAttribute("type")).toBe("button");
		expect(button.hasAttribute("data-glass-host")).toBe(true);
		const canvas = container.querySelector("canvas")!;
		expect(canvas.parentElement).toBe(button);
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
	});

	it("puts the decorative canvas in server markup", async () => {
		const html = await renderToString(createSSRApp(SmokedButton));
		expect(html).toContain("<button");
		expect(html).toContain("data-glass-host");
		expect(html).toContain("<canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain("fancy-smoked-button-inner");
		expect(html).not.toContain('data-glass="on"');
		expect(await renderToString(createSSRApp(SmokedButton, { href: "/a" }))).toMatch(
			/<a [^>]*href="\/a"/
		);
		expect(await renderToString(createSSRApp(SmokedButton))).toBe(html);
	});

	it("attaches one view on the button and one body shape that swells, pulls and presses", () => {
		const { getByRole } = render(SmokedButton, { props: { glow: "cyan" }, slots });
		const button = getByRole("button");
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(button);
		expect(opts.canvas).toBe(button.querySelector("canvas"));
		expect(opts.inner).toBe(button.querySelector(".fancy-smoked-button-inner"));
		expect(opts).toMatchObject({ backdrop: "none", reducedMotion: false });
		expect(view.addShape).toHaveBeenCalledWith(
			button,
			expect.objectContaining({ kind: "body", glow: "cyan", swell: true, pull: true, press: true })
		);
	});

	it("forwards prop changes without re-attaching", async () => {
		const { rerender } = render(SmokedButton, { slots });
		await rerender({ glow: "amber", pull: false });
		await nextTick();
		expect(attach).toHaveBeenCalledTimes(1);
		expect(shape.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ glow: "amber", pull: false, press: true })
		);
	});

	it("renders an anchor when href is set", () => {
		const { getByRole } = render(SmokedButton, { props: { href: "/plans" }, slots });
		const link = getByRole("link", { name: "Continue" });
		expect(link.getAttribute("href")).toBe("/plans");
		expect(link.hasAttribute("type")).toBe(false);
	});

	it("is busy while loading: aria-busy, focusable, refuses clicks, glass inert", async () => {
		const onClick = vi.fn();
		const { getByRole } = render(SmokedButton, { props: { loading: true, onClick }, slots });
		const button = getByRole("button");
		expect(button.getAttribute("aria-busy")).toBe("true");
		expect(button.getAttribute("aria-disabled")).toBe("true");
		expect(button.hasAttribute("disabled")).toBe(false);
		expect(button.querySelector(".fancy-smoked-button-spinner")).not.toBeNull();
		await fireEvent.click(button);
		expect(onClick).not.toHaveBeenCalled();
		await nextTick();
		expect(shape.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ swell: false, pull: false, press: false })
		);
	});

	it("calls onClick when idle, whether it arrives as a prop or a listener", async () => {
		const onClick = vi.fn();
		const a = render(SmokedButton, { props: { onClick }, slots });
		await fireEvent.click(a.getByRole("button"));
		expect(onClick).toHaveBeenCalledTimes(1);
		cleanup();
		const b = mount(SmokedButton, { slots, attrs: { onClick } });
		await b.trigger("click");
		expect(onClick).toHaveBeenCalledTimes(2);
		b.unmount();
	});

	it("never runs a click listener bound with a modifier while loading", async () => {
		const spy = vi.fn();
		const wrapper = mount({
			render: () => h(SmokedButton, { loading: true, onClickCapture: spy }, () => "Continue"),
		});
		await wrapper.find("button").trigger("click");
		expect(spy).not.toHaveBeenCalled();
		wrapper.unmount();
	});

	it("disables a button natively and takes a link out of the tab order", async () => {
		const onClick = vi.fn();
		const a = render(SmokedButton, { props: { disabled: true, onClick }, slots });
		expect((a.getByRole("button") as HTMLButtonElement).disabled).toBe(true);
		cleanup();
		const b = render(SmokedButton, { props: { disabled: true, href: "/x", onClick }, slots });
		const link = b.container.querySelector("a")!;
		expect(link.hasAttribute("href")).toBe(false);
		expect(link.getAttribute("aria-disabled")).toBe("true");
		expect(link.getAttribute("tabindex")).toBe("-1");
		expect(link.getAttribute("role")).toBe("link");
		await fireEvent.click(link);
		expect(onClick).not.toHaveBeenCalled();
	});

	it("passes reduced motion and the backdrop to the engine", async () => {
		setReducedMotion(true);
		const img = document.createElement("img");
		const { rerender } = render(SmokedButton, { slots });
		expect((attach.mock.calls[0]![0] as Record<string, unknown>).reducedMotion).toBe(true);
		await rerender({ backdrop: img });
		await nextTick();
		expect(view.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ backdrop: img, reducedMotion: true })
		);
	});

	it("keeps the CSS glass when the engine cannot start, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(SmokedButton, { slots });
		expect(a.getByRole("button").hasAttribute("data-glass")).toBe(false);
		expect(view.addShape).not.toHaveBeenCalled();
		cleanup();
		attach.mockImplementation(() => view);
		const b = render(SmokedButton, { slots });
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("merges the class prop, sizes, and forwards native attributes", () => {
		const { getByRole } = render(SmokedButton, {
			props: { class: "rounded-xl", size: "lg", id: "go", "aria-label": "Go on" } as Record<
				string,
				unknown
			>,
			slots,
		});
		const button = getByRole("button", { name: "Go on" });
		expect(button.className).toContain("rounded-xl");
		expect(button.className).not.toContain("rounded-full");
		expect(button.className).toContain("h-14");
		expect(button.id).toBe("go");
		expect(button.dataset.size).toBe("lg");
	});

	it("exposes the element as `ref`", () => {
		const wrapper = mount(SmokedButton, { attachTo: document.body, slots });
		const vm = wrapper.vm as unknown as { ref: HTMLElement | null };
		expect(vm.ref).toBe(wrapper.element);
		wrapper.unmount();
	});

	it("forwards tone to the engine and keeps a fixed tone on the host", async () => {
		const { container, rerender } = render(SmokedButton, { props: {} });
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.tone).toBe("auto");
		const host = container.querySelector("[data-glass-host]")!;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
