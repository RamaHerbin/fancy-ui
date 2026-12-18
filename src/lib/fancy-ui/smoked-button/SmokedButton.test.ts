import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedButton from "./SmokedButton.svelte";

const shape = {
	update: vi.fn(),
	remove: vi.fn(),
	press: vi.fn(),
	release: vi.fn(),
	hover: vi.fn(),
};
const view = { addShape: vi.fn(() => shape), update: vi.fn(), refresh: vi.fn(), detach: vi.fn() };
const attach = vi.fn<(...args: unknown[]) => typeof view | null>(() => view);

vi.mock("../_internals/glass/glass-engine.js", async (original) => ({
	...(await original<typeof import("../_internals/glass/glass-engine")>()),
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

const label = createRawSnippet(() => ({ render: () => "<span>Continue</span>" }));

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

	afterEach(() => cleanup());

	it("renders a native button with its label over a decorative canvas", () => {
		const { getByRole, container } = render(SmokedButton, { props: { children: label } });
		const button = getByRole("button", { name: "Continue" });
		expect(button.getAttribute("type")).toBe("button");
		expect(button.hasAttribute("data-glass-host")).toBe(true);
		const canvas = container.querySelector("canvas")!;
		expect(canvas.parentElement).toBe(button);
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
	});

	it("attaches one view on the button and one body shape that swells, pulls and presses", () => {
		const { getByRole } = render(SmokedButton, { props: { children: label, glow: "cyan" } });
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
		const { rerender } = render(SmokedButton, { props: { children: label } });
		await rerender({ glow: "amber", pull: false });
		expect(attach).toHaveBeenCalledTimes(1);
		expect(shape.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ glow: "amber", pull: false, press: true })
		);
	});

	it("renders an anchor when href is set", () => {
		const { getByRole } = render(SmokedButton, { props: { children: label, href: "/plans" } });
		const link = getByRole("link", { name: "Continue" });
		expect(link.getAttribute("href")).toBe("/plans");
		expect(link.hasAttribute("type")).toBe(false);
	});

	it("is busy while loading: aria-busy, focusable, refuses clicks, glass inert", async () => {
		const onclick = vi.fn();
		const { getByRole } = render(SmokedButton, {
			props: { children: label, loading: true, onclick },
		});
		const button = getByRole("button");
		expect(button.getAttribute("aria-busy")).toBe("true");
		expect(button.getAttribute("aria-disabled")).toBe("true");
		expect(button.hasAttribute("disabled")).toBe(false);
		expect(button.querySelector(".fancy-smoked-button-spinner")).not.toBeNull();
		await fireEvent.click(button);
		expect(onclick).not.toHaveBeenCalled();
		expect(shape.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ swell: false, pull: false, press: false })
		);
	});

	it("calls onclick when idle", async () => {
		const onclick = vi.fn();
		const { getByRole } = render(SmokedButton, { props: { children: label, onclick } });
		await fireEvent.click(getByRole("button"));
		expect(onclick).toHaveBeenCalledTimes(1);
	});

	it("disables a button natively and takes a link out of the tab order", async () => {
		const onclick = vi.fn();
		const a = render(SmokedButton, { props: { children: label, disabled: true, onclick } });
		expect((a.getByRole("button") as HTMLButtonElement).disabled).toBe(true);
		cleanup();
		const b = render(SmokedButton, {
			props: { children: label, disabled: true, href: "/x", onclick },
		});
		const link = b.container.querySelector("a")!;
		expect(link.hasAttribute("href")).toBe(false);
		expect(link.getAttribute("aria-disabled")).toBe("true");
		expect(link.getAttribute("tabindex")).toBe("-1");
		await fireEvent.click(link);
		expect(onclick).not.toHaveBeenCalled();
	});

	it("passes reduced motion and the backdrop to the engine", async () => {
		setReducedMotion(true);
		const img = document.createElement("img");
		const { rerender } = render(SmokedButton, { props: { children: label } });
		expect((attach.mock.calls[0]![0] as Record<string, unknown>).reducedMotion).toBe(true);
		await rerender({ backdrop: img });
		expect(view.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ backdrop: img, reducedMotion: true })
		);
	});

	it("keeps the CSS glass when the engine cannot start, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(SmokedButton, { props: { children: label } });
		expect(a.getByRole("button").hasAttribute("data-glass")).toBe(false);
		expect(view.addShape).not.toHaveBeenCalled();
		cleanup();
		attach.mockImplementation(() => view);
		const b = render(SmokedButton, { props: { children: label } });
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("merges the class prop, sizes, and forwards native attributes", () => {
		const { getByRole } = render(SmokedButton, {
			props: { children: label, class: "rounded-xl", size: "lg", id: "go", "aria-label": "Go on" },
		});
		const button = getByRole("button", { name: "Go on" });
		expect(button.className).toContain("rounded-xl");
		expect(button.className).not.toContain("rounded-full");
		expect(button.className).toContain("h-14");
		expect(button.id).toBe("go");
		expect(button.dataset.size).toBe("lg");
	});
});

describe("SmokedButton tone", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
	});

	afterEach(() => cleanup());

	it("passes the tone to the engine and the fixed tone to the host", async () => {
		const { container, rerender } = render(SmokedButton, { props: { children: label } });
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ children: label, tone: "day" });
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		await rerender({ children: label, tone: "night" });
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
