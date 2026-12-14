import { cleanup, fireEvent, render } from "@testing-library/vue";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, defineComponent, h, nextTick, type PropType } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedGroup from "./SmokedGroup.vue";
import SmokedGroupItem from "./SmokedGroupItem.vue";
import type { SmokedGroupOrientation } from "./smoked-group-core.js";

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

/** Test-only rig: a group with `count` items, one of which can be disabled. */
const Harness = defineComponent({
	props: {
		count: { type: Number, default: 3 },
		disabledIndex: { type: Number, default: -1 },
		toolbar: { type: Boolean, default: false },
		orientation: { type: String as PropType<SmokedGroupOrientation>, default: undefined },
		glow: { type: String, default: undefined },
		tone: { type: String as PropType<"auto" | "night" | "day">, default: undefined },
		rootStyle: { type: String, default: undefined },
	},
	setup(props) {
		return () =>
			h(
				SmokedGroup,
				{
					label: "Transport",
					toolbar: props.toolbar,
					orientation: props.orientation,
					glow: props.glow,
					tone: props.tone,
					style: props.rootStyle,
				},
				{
					default: () =>
						Array.from({ length: props.count }, (_, i) =>
							h(SmokedGroupItem, { key: i, disabled: i === props.disabledIndex }, () => `Item ${i}`)
						),
				}
			);
	},
});

const items = (c: Element) =>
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
		const { container } = render(Harness);
		const root = container.querySelector(".fancy-smoked-group")!;
		expect(root.getAttribute("role")).toBe("group");
		expect(root.getAttribute("aria-label")).toBe("Transport");
		expect(root.hasAttribute("aria-orientation")).toBe(false);
		expect(root.querySelectorAll("canvas")).toHaveLength(1);
		expect(root.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
		expect(root.classList.contains("rounded-full")).toBe(true);
		for (const b of items(container)) {
			expect(b.localName).toBe("button");
			expect(b.getAttribute("type")).toBe("button");
			expect(b.hasAttribute("tabindex")).toBe(false);
		}
	});

	it("keeps a toolbar reachable by Tab in server markup", async () => {
		const html = await renderToString(createSSRApp(Harness, { toolbar: true }));
		expect(html).toContain('role="toolbar"');
		expect(html).toMatch(/<button[^>]*tabindex="0"/);
	});

	it("reads the corner radius again when the orientation changes", async () => {
		const { rerender } = render(Harness);
		await nextTick();
		await rerender({ orientation: "vertical", rootStyle: "border-top-left-radius: 22px" });
		await nextTick();
		for (const s of shapes) {
			expect(s.update).toHaveBeenLastCalledWith(expect.objectContaining({ radius: 22 }));
		}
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
			render(Harness, { props: { rootStyle: "border-top-left-radius: 22px" } });
			await nextTick();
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

	it("puts the decorative canvas in server markup", async () => {
		const html = await renderToString(createSSRApp(Harness));
		expect(html).toContain('role="group"');
		expect(html).toContain("data-glass-host");
		expect(html.match(/<canvas/g)).toHaveLength(1);
		expect(html).toContain('aria-hidden="true"');
		expect(html.match(/<button/g)).toHaveLength(3);
		expect(html).not.toContain('data-glass="on"');
		expect(await renderToString(createSSRApp(Harness))).toBe(html);
	});

	it("attaches one view with a hard union and adds one shape per item", async () => {
		const { container } = render(Harness, { props: { glow: "cyan" } });
		await nextTick();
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
		for (const s of shapes) {
			expect(s.update).toHaveBeenCalledWith(expect.objectContaining({ rect: expect.any(Object) }));
		}
	});

	it("forwards a glow change to every shape without re-attaching", async () => {
		const { rerender } = render(Harness);
		await nextTick();
		await rerender({ glow: "amber" });
		await nextTick();
		expect(attach).toHaveBeenCalledTimes(1);
		for (const s of shapes) {
			expect(s.update).toHaveBeenCalledWith(expect.objectContaining({ glow: "amber" }));
		}
	});

	it("swells the whole body when the pointer enters any part of it", async () => {
		const { container } = render(Harness);
		await nextTick();
		await fireEvent.pointerOver(items(container)[1]!);
		for (const s of shapes) expect(s.hover).toHaveBeenLastCalledWith(true);
		await fireEvent.pointerLeave(container.querySelector(".fancy-smoked-group")!);
		for (const s of shapes) expect(s.hover).toHaveBeenLastCalledWith(false);
	});

	it("relays a press across the other items, nearest first", async () => {
		vi.useFakeTimers();
		const { container } = render(Harness);
		await nextTick();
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
		const { container } = render(Harness);
		await nextTick();
		await fireEvent.keyDown(items(container)[2]!, { key: "Enter" });
		vi.advanceTimersByTime(300);
		expect(shapes[1]!.press).toHaveBeenCalled();
		cleanup();
		shapes = [];
		setReducedMotion(true);
		const second = render(Harness);
		await nextTick();
		await fireEvent.pointerDown(items(second.container)[0]!);
		vi.advanceTimersByTime(300);
		for (const s of shapes.slice(1)) expect(s.press).not.toHaveBeenCalled();
	});

	it("clears the relay timers on unmount", async () => {
		vi.useFakeTimers();
		const { container, unmount } = render(Harness);
		await nextTick();
		await fireEvent.pointerDown(items(container)[0]!, { clientX: 5, clientY: 5 });
		unmount();
		vi.advanceTimersByTime(500);
		for (const s of shapes) expect(s.press).not.toHaveBeenCalled();
	});

	it("keeps a disabled item in the body but out of the press", async () => {
		const { container } = render(Harness, { props: { disabledIndex: 1 } });
		await nextTick();
		expect(items(container)[1]!.disabled).toBe(true);
		expect(view.addShape.mock.calls[1]![1]).toMatchObject({ press: false });
	});

	it("caps the glass at 8 items; the rest draw their own CSS glass and a dev warning is logged", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const { container } = render(Harness, { props: { count: 10 } });
		await nextTick();
		await nextTick();
		expect(view.addShape).toHaveBeenCalledTimes(8);
		const els = items(container);
		expect(els.filter((b) => b.hasAttribute("data-glass-overflow"))).toEqual(els.slice(8));
		expect(warn).toHaveBeenCalledTimes(1);
		expect(String(warn.mock.calls[0]![0])).toContain("[SmokedGroup]");
		warn.mockRestore();
	});

	it("removes the shape of an item that leaves and detaches on unmount", async () => {
		const { rerender, unmount } = render(Harness);
		await nextTick();
		await rerender({ count: 2 });
		await nextTick();
		expect(shapes[2]!.remove).toHaveBeenCalledTimes(1);
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("keeps working as a plain group when the engine cannot start", async () => {
		attach.mockImplementation(() => null);
		const { container } = render(Harness);
		await nextTick();
		expect(container.querySelector(".fancy-smoked-group")!.hasAttribute("data-glass")).toBe(false);
		expect(view.addShape).not.toHaveBeenCalled();
		expect(items(container)).toHaveLength(3);
	});

	describe("toolbar", () => {
		it("is a toolbar with an orientation and a single tab stop", async () => {
			const { container } = render(Harness, {
				props: { toolbar: true, orientation: "vertical" },
			});
			await nextTick();
			const root = container.querySelector(".fancy-smoked-group")!;
			expect(root.getAttribute("role")).toBe("toolbar");
			expect(root.getAttribute("aria-orientation")).toBe("vertical");
			expect(root.classList.contains("rounded-[22px]")).toBe(true);
			expect(items(container).map((b) => b.tabIndex)).toEqual([0, -1, -1]);
		});

		it("moves with the arrows, wraps, jumps with Home / End and skips disabled items", async () => {
			const { container } = render(Harness, {
				props: { toolbar: true, count: 4, disabledIndex: 2 },
			});
			await nextTick();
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
			await nextTick();
			expect(els.map((b) => b.tabIndex)).toEqual([-1, -1, -1, 0]);
		});

		it("ignores the cross-axis arrows", async () => {
			const { container } = render(Harness, { props: { toolbar: true } });
			await nextTick();
			const els = items(container);
			els[0]!.focus();
			await fireEvent.keyDown(els[0]!, { key: "ArrowDown" });
			expect(document.activeElement).toBe(els[0]);
		});

		it("moves the tab stop off an item that becomes disabled", async () => {
			const { container, rerender } = render(Harness, { props: { toolbar: true } });
			await nextTick();
			await rerender({ toolbar: true, disabledIndex: 0 });
			await nextTick();
			expect(items(container).map((b) => b.tabIndex)).toEqual([-1, 0, -1]);
		});
	});

	it("renders an item outside a group as a plain button with its own CSS glass", () => {
		const { container } = render(SmokedGroupItem);
		const b = container.querySelector("button")!;
		expect(b.hasAttribute("data-glass-overflow")).toBe(true);
		expect(b.hasAttribute("tabindex")).toBe(false);
	});

	it("merges the class prop and forwards attributes on the root and the items", () => {
		const { container } = render(
			defineComponent({
				setup: () => () =>
					h(SmokedGroup, { class: "rounded-xl", id: "g" }, () => [
						h(SmokedGroupItem, { "aria-label": "Play", class: "px-2" }, () => "P"),
					]),
			})
		);
		const root = container.querySelector(".fancy-smoked-group")!;
		expect(root.className).toContain("rounded-xl");
		expect(root.className).not.toContain("rounded-full");
		expect(root.id).toBe("g");
		const b = items(container)[0]!;
		expect(b.getAttribute("aria-label")).toBe("Play");
		expect(b.className).toContain("px-2");
	});

	it("forwards tone to the engine and keeps a fixed tone on the root", async () => {
		const { container, rerender } = render(Harness);
		await nextTick();
		expect((attach.mock.calls[0]![0] as { tone: string }).tone).toBe("auto");
		const root = container.querySelector(".fancy-smoked-group")!;
		expect(root.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		await nextTick();
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(root.getAttribute("data-glass-tone")).toBe("day");
	});
});
