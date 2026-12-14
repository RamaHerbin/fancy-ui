import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { flushSync, tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Harness from "./SmokedPopoverHarness.test.svelte";

function makeShape() {
	return { update: vi.fn(), remove: vi.fn(), press: vi.fn(), release: vi.fn(), hover: vi.fn() };
}
const view = {
	addShape: vi.fn((..._args: unknown[]) => makeShape()),
	update: vi.fn(),
	refresh: vi.fn(),
	detach: vi.fn(),
};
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

function q(container: HTMLElement) {
	const trigger = container.querySelector<HTMLButtonElement>(".fancy-smoked-popover-trigger")!;
	const panel = () => container.querySelector<HTMLElement>("[role=dialog]");
	const host = container.querySelector<HTMLElement>("[data-glass-host]")!;
	return { trigger, panel, host };
}

describe("SmokedPopover", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.detach.mockClear();
		view.update.mockClear();
		setReducedMotion(true);
	});
	afterEach(() => cleanup());

	it("renders a closed disclosure trigger and a decorative canvas", () => {
		const { container } = render(Harness);
		const { trigger, panel, host } = q(container);
		expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
		expect(trigger.getAttribute("aria-expanded")).toBe("false");
		expect(trigger.hasAttribute("aria-controls")).toBe(false);
		expect(panel()).toBeNull();
		const canvas = host.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
		// The trigger is the view's first body; the engine gets the union for the gap.
		expect((view.addShape.mock.calls[0]![1] as { kind: string }).kind).toBe("body");
		expect((attach.mock.calls[0]![0] as { union: number }).union).toBe(12);
	});

	it("opens a labelled dialog in place, moves focus in, and adds neck and panel", async () => {
		const onOpenChange = vi.fn();
		const { container } = render(Harness, { props: { onOpenChange } });
		const { trigger, panel, host } = q(container);
		await fireEvent.click(trigger);
		flushSync();
		await tick();
		expect(onOpenChange).toHaveBeenCalledWith(true);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		const dialog = panel()!;
		expect(dialog).not.toBeNull();
		expect(host.contains(dialog)).toBe(true); // not portalled
		expect(trigger.getAttribute("aria-controls")).toBe(dialog.id);
		expect(dialog.getAttribute("aria-labelledby")).toBe(trigger.id);
		expect(dialog.contains(document.activeElement)).toBe(true);
	});

	it("names the dialog with label when given", async () => {
		const { container } = render(Harness, { props: { label: "Share settings" } });
		await fireEvent.click(q(container).trigger);
		flushSync();
		const dialog = q(container).panel()!;
		expect(dialog.getAttribute("aria-label")).toBe("Share settings");
		expect(dialog.hasAttribute("aria-labelledby")).toBe(false);
	});

	it("closes on Escape and gives focus back to the trigger", async () => {
		const { container } = render(Harness);
		const { trigger, panel } = q(container);
		await fireEvent.click(trigger);
		flushSync();
		await tick();
		await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
		flushSync();
		await tick();
		expect(panel()).toBeNull();
		expect(document.activeElement).toBe(trigger);
	});

	it("closes on a press outside, but not on a press inside", async () => {
		const { container, getByTestId } = render(Harness);
		const { trigger, panel } = q(container);
		await fireEvent.click(trigger);
		flushSync();
		await fireEvent.pointerDown(getByTestId("inner"));
		flushSync();
		expect(panel()).not.toBeNull();
		await fireEvent.pointerDown(getByTestId("outside"));
		flushSync();
		expect(panel()).toBeNull();
	});

	it("ignores Escape and outside presses when not dismissible", async () => {
		const { container, getByTestId } = render(Harness, { props: { dismissible: false } });
		const { trigger, panel } = q(container);
		await fireEvent.click(trigger);
		flushSync();
		await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
		await fireEvent.pointerDown(getByTestId("outside"));
		flushSync();
		expect(panel()).not.toBeNull();
		await fireEvent.click(trigger);
		flushSync();
		expect(panel()).toBeNull();
	});

	it("follows a bound open written from outside", async () => {
		const { container, rerender } = render(Harness, { props: { open: true } });
		flushSync();
		expect(q(container).panel()).not.toBeNull();
		await rerender({ open: false });
		flushSync();
		expect(q(container).panel()).toBeNull();
	});

	it("keeps the CSS fallback when the engine is absent, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const { container, unmount } = render(Harness);
		expect(q(container).host.hasAttribute("data-glass")).toBe(false);
		unmount();
		attach.mockImplementation(() => view);
		const again = render(Harness);
		again.unmount();
		expect(view.detach).toHaveBeenCalled();
	});
});

describe("SmokedPopover tone", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
		setReducedMotion(true);
	});

	afterEach(() => cleanup());

	it("passes the tone to the engine and the fixed tone to the host", async () => {
		const { container, rerender } = render(Harness);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		await rerender({ tone: "night" });
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
