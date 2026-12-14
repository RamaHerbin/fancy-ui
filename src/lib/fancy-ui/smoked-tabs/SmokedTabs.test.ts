import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedTabs from "./SmokedTabs.svelte";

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

const options = [
	{ value: "day", label: "Day" },
	{ value: "week", label: "Week" },
	{ value: "month", label: "Month", disabled: true },
	{ value: "year", label: "Year" },
];

function tabs(container: HTMLElement) {
	return [...container.querySelectorAll<HTMLButtonElement>("[role=tab]")];
}

describe("SmokedTabs", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
	});

	afterEach(() => cleanup());

	it("renders a labelled tablist of tabs over a decorative canvas", () => {
		const { container, getByRole } = render(SmokedTabs, {
			props: { options, value: "week", label: "Range" },
		});
		const list = getByRole("tablist");
		expect(list.getAttribute("aria-label")).toBe("Range");
		expect(list.hasAttribute("data-glass-host")).toBe(true);
		const canvas = list.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
		const t = tabs(container);
		expect(t.map((b) => b.getAttribute("aria-selected"))).toEqual([
			"false",
			"true",
			"false",
			"false",
		]);
		expect(t.map((b) => b.tabIndex)).toEqual([-1, 0, -1, -1]);
		expect(t[1]!.dataset.state).toBe("active");
		expect(t[2]!.disabled).toBe(true);
		expect(t.every((b) => b.type === "button")).toBe(true);
	});

	it("writes id and aria-controls from the options", () => {
		const { container } = render(SmokedTabs, {
			props: {
				options: [{ value: "a", label: "A", id: "tab-a", controls: "panel-a" }],
				value: "a",
			},
		});
		const t = tabs(container)[0]!;
		expect(t.id).toBe("tab-a");
		expect(t.getAttribute("aria-controls")).toBe("panel-a");
	});

	it("selects on click and reports the change", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedTabs, { props: { options, value: "day", onValueChange } });
		await fireEvent.click(tabs(container)[3]!);
		expect(onValueChange).toHaveBeenCalledWith("year");
		expect(tabs(container)[3]!.getAttribute("aria-selected")).toBe("true");
		expect(tabs(container)[3]!.tabIndex).toBe(0);
	});

	it("automatic activation: arrows move focus and select, skipping disabled tabs", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedTabs, { props: { options, value: "week", onValueChange } });
		const t = tabs(container);
		t[1]!.focus();
		await fireEvent.keyDown(t[1]!, { key: "ArrowRight" });
		expect(document.activeElement).toBe(t[3]);
		expect(onValueChange).toHaveBeenLastCalledWith("year");
		await fireEvent.keyDown(t[3]!, { key: "ArrowRight" });
		expect(document.activeElement).toBe(t[0]);
		await fireEvent.keyDown(t[0]!, { key: "End" });
		expect(document.activeElement).toBe(t[3]);
		await fireEvent.keyDown(t[3]!, { key: "Home" });
		expect(onValueChange).toHaveBeenLastCalledWith("day");
	});

	it("manual activation: arrows move focus only; Enter (a click) selects", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedTabs, {
			props: { options, value: "day", onValueChange, activation: "manual" },
		});
		const t = tabs(container);
		t[0]!.focus();
		await fireEvent.keyDown(t[0]!, { key: "ArrowRight" });
		expect(document.activeElement).toBe(t[1]);
		expect(onValueChange).not.toHaveBeenCalled();
		expect(t[1]!.tabIndex).toBe(0);
		expect(t[0]!.getAttribute("aria-selected")).toBe("true");
		await fireEvent.click(t[1]!, { detail: 0 });
		expect(onValueChange).toHaveBeenCalledWith("week");
	});

	it("focus that leaves the tablist and comes back lands on the selected tab", async () => {
		const onFocusout = vi.fn();
		const { container } = render(SmokedTabs, {
			props: { options, value: "day", activation: "manual", onfocusout: onFocusout },
		});
		const t = tabs(container);
		t[0]!.focus();
		await fireEvent.keyDown(t[0]!, { key: "ArrowRight" });
		expect(t[1]!.tabIndex).toBe(0);
		// Moving inside the tablist keeps the roving stop.
		await fireEvent.focusOut(t[1]!, { relatedTarget: t[0] });
		expect(t[1]!.tabIndex).toBe(0);
		await fireEvent.focusOut(t[1]!, { relatedTarget: null });
		expect(t[0]!.tabIndex).toBe(0);
		expect(t[1]!.tabIndex).toBe(-1);
		expect(t[0]!.getAttribute("aria-selected")).toBe("true");
		expect(onFocusout).toHaveBeenCalled();
	});

	it("moves the lens when the writing direction changes", async () => {
		const { container } = render(SmokedTabs, { props: { options, value: "day" } });
		const lens = shapes[1]!;
		lens.update.mockClear();
		Object.defineProperty(tabs(container)[0]!, "offsetLeft", {
			configurable: true,
			get: () => 200,
		});
		container.setAttribute("dir", "rtl");
		await vi.waitFor(() =>
			expect(lens.update).toHaveBeenCalledWith(
				expect.objectContaining({ rect: expect.objectContaining({ x: expect.any(Number) }) })
			)
		);
	});

	it("attaches one view with a track body and a lens on the selected tab", () => {
		const { getByRole } = render(SmokedTabs, { props: { options, value: "week", glow: "cyan" } });
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		const list = getByRole("tablist");
		expect(opts.host).toBe(list);
		expect(opts.canvas).toBe(list.querySelector("canvas"));
		expect(opts.backdrop).toBe("none");
		expect(view.addShape).toHaveBeenCalledTimes(2);
		expect(view.addShape.mock.calls[0]![1]).toMatchObject({ kind: "body", press: false });
		expect(view.addShape.mock.calls[1]![1]).toMatchObject({
			kind: "lens",
			glow: "cyan",
			rect: expect.any(Object),
		});
	});

	it("moves the lens on a new selection without re-attaching", async () => {
		const { container } = render(SmokedTabs, { props: { options, value: "day" } });
		const lens = shapes[1]!;
		lens.update.mockClear();
		await fireEvent.click(tabs(container)[1]!);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(lens.update).toHaveBeenCalledWith(expect.objectContaining({ kind: "lens" }));
	});

	it("lights the lens from the keyboard", async () => {
		const { container } = render(SmokedTabs, { props: { options, value: "day" } });
		const t = tabs(container);
		t[0]!.focus();
		await fireEvent.keyDown(t[0]!, { key: "ArrowRight" });
		expect(shapes[1]!.press).toHaveBeenCalled();
	});

	it("has no lens without a selection", () => {
		render(SmokedTabs, { props: { options, value: "nope" } });
		expect(view.addShape).toHaveBeenCalledTimes(1);
	});

	it("detaches on unmount and keeps the CSS glass without the engine", () => {
		const { unmount } = render(SmokedTabs, { props: { options, value: "day" } });
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
		attach.mockImplementation(() => null);
		const { getByRole } = render(SmokedTabs, { props: { options, value: "day" } });
		expect(getByRole("tablist").hasAttribute("data-glass")).toBe(false);
	});

	it("passes reduced motion and backdrop changes to the view", async () => {
		const { rerender } = render(SmokedTabs, { props: { options, value: "day" } });
		view.update.mockClear();
		const img = document.createElement("img");
		await rerender({ backdrop: img });
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ backdrop: img }));
	});

	it("merges the class prop and forwards attributes", () => {
		const { getByRole } = render(SmokedTabs, {
			props: { options, class: "rounded-2xl", id: "range" },
		});
		const list = getByRole("tablist");
		expect(list.className).toContain("rounded-2xl");
		expect(list.className).not.toContain("rounded-full");
		expect(list.id).toBe("range");
	});
});

describe("SmokedTabs tone", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
	});

	afterEach(() => cleanup());

	it("passes the tone to the engine and the fixed tone to the host", async () => {
		const { container, rerender } = render(SmokedTabs, { props: { options, value: "day" } });
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ options, value: "day", tone: "day" });
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		await rerender({ options, value: "day", tone: "night" });
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
