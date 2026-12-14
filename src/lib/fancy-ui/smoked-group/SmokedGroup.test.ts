import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedGroupHarness from "./SmokedGroupHarness.test.svelte";
import SmokedGroupItem from "./SmokedGroupItem.svelte";

function makeShape() {
	return { update: vi.fn(), remove: vi.fn(), press: vi.fn(), release: vi.fn(), hover: vi.fn() };
}
let shapes: ReturnType<typeof makeShape>[] = [];
const view = {
	addShape: vi.fn((..._args: unknown[]) => {
		const s = makeShape();
		shapes.push(s);
		return s;
	}),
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

const items = (c: HTMLElement) =>
	Array.from(c.querySelectorAll<HTMLButtonElement>("[data-smoked-group-item]"));

describe("SmokedGroup", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
		setReducedMotion(false);
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it("is a labelled group with one decorative canvas and every item a tab stop", () => {
		const { container } = render(SmokedGroupHarness);
		const root = container.querySelector(".fancy-smoked-group")!;
		expect(root.getAttribute("role")).toBe("group");
		expect(root.getAttribute("aria-label")).toBe("Transport");
		expect(root.hasAttribute("aria-orientation")).toBe(false);
		expect(root.querySelectorAll("canvas")).toHaveLength(1);
		expect(root.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
		for (const b of items(container)) {
			expect(b.localName).toBe("button");
			expect(b.getAttribute("type")).toBe("button");
			expect(b.hasAttribute("tabindex")).toBe(false);
		}
	});

	it("attaches one view with a hard union and adds one shape per item", async () => {
		const { container } = render(SmokedGroupHarness, { props: { glow: "cyan" } });
		await tick();
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		const root = container.querySelector(".fancy-smoked-group")!;
		expect(opts.host).toBe(root);
		expect(opts.inner).toBe(root.querySelector(".fancy-smoked-group-inner"));
		expect(opts.union).toBe(0);
		expect(view.addShape).toHaveBeenCalledTimes(3);
		const els = items(container);
		for (const [i, call] of view.addShape.mock.calls.entries()) {
			expect(call[0]).toBe(els[i]);
			expect(call[1]).toMatchObject({ kind: "body", glow: "cyan", press: true });
		}
		// every shape got a rect from the group's bookkeeping
		for (const s of shapes) {
			expect(s.update).toHaveBeenCalledWith(expect.objectContaining({ rect: expect.any(Object) }));
		}
	});

	it("swells the whole body when the pointer enters any part of it", async () => {
		const { container } = render(SmokedGroupHarness);
		await tick();
		await fireEvent.pointerOver(items(container)[1]!);
		for (const s of shapes) expect(s.hover).toHaveBeenLastCalledWith(true);
		await fireEvent.pointerLeave(container.querySelector(".fancy-smoked-group")!);
		for (const s of shapes) expect(s.hover).toHaveBeenLastCalledWith(false);
	});

	it("relays a press across the other items, nearest first", async () => {
		vi.useFakeTimers();
		const { container } = render(SmokedGroupHarness);
		await tick();
		await fireEvent.pointerDown(items(container)[0]!, { clientX: 5, clientY: 5 });
		expect(shapes[1]!.press).not.toHaveBeenCalled();
		vi.advanceTimersByTime(80);
		expect(shapes[1]!.press).toHaveBeenCalledTimes(1);
		expect(shapes[2]!.press).not.toHaveBeenCalled();
		vi.advanceTimersByTime(80);
		expect(shapes[2]!.press).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(200);
		expect(shapes[1]!.release).toHaveBeenCalled();
		expect(shapes[2]!.release).toHaveBeenCalled();
	});

	it("relays a keyboard press too, and nothing under reduced motion", async () => {
		vi.useFakeTimers();
		const { container } = render(SmokedGroupHarness);
		await tick();
		await fireEvent.keyDown(items(container)[2]!, { key: "Enter" });
		vi.advanceTimersByTime(300);
		expect(shapes[1]!.press).toHaveBeenCalled();
		cleanup();
		shapes = [];
		setReducedMotion(true);
		const second = render(SmokedGroupHarness);
		await tick();
		await fireEvent.pointerDown(items(second.container)[0]!);
		vi.advanceTimersByTime(300);
		for (const s of shapes.slice(1)) expect(s.press).not.toHaveBeenCalled();
	});

	it("keeps a disabled item in the body but out of the press", async () => {
		const { container } = render(SmokedGroupHarness, { props: { disabledIndex: 1 } });
		await tick();
		expect(items(container)[1]!.disabled).toBe(true);
		expect(view.addShape.mock.calls[1]![1]).toMatchObject({ press: false });
	});

	it("caps the glass at 8 items; the rest draw their own CSS glass and a dev warning is logged", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const { container } = render(SmokedGroupHarness, { props: { count: 10 } });
		await tick();
		expect(view.addShape).toHaveBeenCalledTimes(8);
		const els = items(container);
		expect(els.filter((b) => b.hasAttribute("data-glass-overflow"))).toEqual(els.slice(8));
		expect(warn).toHaveBeenCalledTimes(1);
		expect(String(warn.mock.calls[0]![0])).toContain("[SmokedGroup]");
		warn.mockRestore();
	});

	it("removes the shape of an item that leaves and detaches on unmount", async () => {
		const { rerender, unmount } = render(SmokedGroupHarness);
		await tick();
		await rerender({ count: 2 });
		await tick();
		expect(shapes[2]!.remove).toHaveBeenCalledTimes(1);
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("lays the members out in visual order in a right-to-left row", async () => {
		// "Item i" sits at x = 200 - 100 i: DOM item 0 is the rightmost box.
		const at = (el: HTMLElement) => /^Item (\d)$/.exec(el.textContent?.trim() ?? "")?.[1];
		const left = vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (
			this: HTMLElement
		) {
			const i = at(this);
			return i === undefined ? 0 : 200 - 100 * Number(i);
		});
		const width = vi
			.spyOn(HTMLElement.prototype, "offsetWidth", "get")
			.mockImplementation(function (this: HTMLElement) {
				return at(this) === undefined ? 300 : 100;
			});
		const height = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(44);
		try {
			const { container, rerender } = render(SmokedGroupHarness);
			container.querySelector<HTMLElement>(".fancy-smoked-group")!.style.borderTopLeftRadius =
				"22px";
			// Any prop change lays the shapes out again.
			await rerender({ glow: "cyan" });
			await tick();
			const rect = (s: (typeof shapes)[number]) =>
				s.update.mock.calls
					.map((c) => (c[0] as { rect?: unknown }).rect)
					.filter(Boolean)
					.at(-1);
			expect(rect(shapes[0]!)).toEqual({ x: 178, y: 0, width: 122, height: 44 });
			expect(rect(shapes[2]!)).toEqual({ x: 0, y: 0, width: 122, height: 44 });
		} finally {
			left.mockRestore();
			width.mockRestore();
			height.mockRestore();
		}
	});

	it("reads the corner radius again when the orientation changes", async () => {
		const { container, rerender } = render(SmokedGroupHarness);
		await tick();
		const root = container.querySelector<HTMLElement>(".fancy-smoked-group")!;
		root.style.borderTopLeftRadius = "22px";
		await rerender({ orientation: "vertical" });
		await tick();
		for (const s of shapes) {
			expect(s.update).toHaveBeenLastCalledWith(expect.objectContaining({ radius: 22 }));
		}
	});

	it("keeps working as a plain group when the engine cannot start", async () => {
		attach.mockImplementation(() => null);
		const { container } = render(SmokedGroupHarness);
		await tick();
		expect(container.querySelector(".fancy-smoked-group")!.hasAttribute("data-glass")).toBe(false);
		expect(view.addShape).not.toHaveBeenCalled();
		expect(items(container)).toHaveLength(3);
	});

	describe("toolbar", () => {
		it("is a toolbar with an orientation and a single tab stop", async () => {
			const { container } = render(SmokedGroupHarness, {
				props: { toolbar: true, orientation: "vertical" },
			});
			await tick();
			const root = container.querySelector(".fancy-smoked-group")!;
			expect(root.getAttribute("role")).toBe("toolbar");
			expect(root.getAttribute("aria-orientation")).toBe("vertical");
			expect(items(container).map((b) => b.tabIndex)).toEqual([0, -1, -1]);
		});

		it("moves with the arrows, wraps, jumps with Home / End and skips disabled items", async () => {
			const { container } = render(SmokedGroupHarness, {
				props: { toolbar: true, count: 4, disabledIndex: 2 },
			});
			await tick();
			const els = items(container);
			els[0]!.focus();
			await fireEvent.keyDown(els[0]!, { key: "ArrowRight" });
			expect(document.activeElement).toBe(els[1]);
			await fireEvent.keyDown(els[1]!, { key: "ArrowRight" });
			expect(document.activeElement).toBe(els[3]);
			await fireEvent.keyDown(els[3]!, { key: "ArrowRight" });
			expect(document.activeElement).toBe(els[0]);
			await fireEvent.keyDown(els[0]!, { key: "End" });
			expect(document.activeElement).toBe(els[3]);
			await fireEvent.keyDown(els[3]!, { key: "Home" });
			expect(document.activeElement).toBe(els[0]);
			await fireEvent.keyDown(els[0]!, { key: "ArrowLeft" });
			expect(document.activeElement).toBe(els[3]);
			await tick();
			expect(els.map((b) => b.tabIndex)).toEqual([-1, -1, -1, 0]);
		});

		it("ignores the cross-axis arrows", async () => {
			const { container } = render(SmokedGroupHarness, { props: { toolbar: true } });
			await tick();
			const els = items(container);
			els[0]!.focus();
			await fireEvent.keyDown(els[0]!, { key: "ArrowDown" });
			expect(document.activeElement).toBe(els[0]);
		});

		it("moves the tab stop off an item that becomes disabled", async () => {
			const { container, rerender } = render(SmokedGroupHarness, { props: { toolbar: true } });
			await tick();
			await rerender({ toolbar: true, disabledIndex: 0 });
			await tick();
			expect(items(container).map((b) => b.tabIndex)).toEqual([-1, 0, -1]);
		});
	});

	it("renders an item outside a group as a plain button with its own CSS glass", () => {
		const { container } = render(SmokedGroupItem);
		const b = container.querySelector("button")!;
		expect(b.hasAttribute("data-glass-overflow")).toBe(true);
		expect(b.hasAttribute("tabindex")).toBe(false);
	});
});

describe("SmokedGroup tone", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
		setReducedMotion(true);
	});

	afterEach(() => cleanup());

	it("passes the tone to the engine and the fixed tone to the host", async () => {
		const { container, rerender } = render(SmokedGroupHarness);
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
