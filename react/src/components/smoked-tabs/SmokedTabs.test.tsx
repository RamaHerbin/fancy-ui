import { StrictMode } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedTabs } from "./SmokedTabs.js";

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

	afterEach(cleanup);

	it("renders the tablist, the tabs and the decorative canvas in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<SmokedTabs options={options} value="week" label="Pick" />);
		expect(html).toContain('role="tablist"');
		expect(html).toContain('role="tab"');
		expect(html).toContain('aria-selected="true"');
		expect(html).toContain("data-glass-canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).not.toContain('data-glass="on"');
		expect(renderToString(<SmokedTabs options={options} />)).toBe(
			renderToString(<SmokedTabs options={options} />)
		);
	});

	it("renders a labelled tablist of tabs over a decorative canvas", () => {
		const { container, getByRole } = render(
			<SmokedTabs options={options} value="week" label="Range" />
		);
		const list = getByRole("tablist");
		expect(list.getAttribute("aria-label")).toBe("Range");
		expect(list.getAttribute("aria-orientation")).toBe("horizontal");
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
		const { container } = render(
			<SmokedTabs
				options={[{ value: "a", label: "A", id: "tab-a", controls: "panel-a" }]}
				value="a"
			/>
		);
		const t = tabs(container)[0]!;
		expect(t.id).toBe("tab-a");
		expect(t.getAttribute("aria-controls")).toBe("panel-a");
	});

	it("selects on click and reports the change (uncontrolled)", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<SmokedTabs options={options} defaultValue="day" onValueChange={onValueChange} />
		);
		fireEvent.click(tabs(container)[3]!);
		expect(onValueChange).toHaveBeenCalledWith("year");
		expect(tabs(container)[3]!.getAttribute("aria-selected")).toBe("true");
		expect(tabs(container)[3]!.tabIndex).toBe(0);
	});

	it("stays on the controlled value until the parent changes it", () => {
		const onValueChange = vi.fn();
		const { container, rerender } = render(
			<SmokedTabs options={options} value="day" onValueChange={onValueChange} />
		);
		fireEvent.click(tabs(container)[1]!);
		expect(onValueChange).toHaveBeenCalledWith("week");
		expect(tabs(container)[0]!.getAttribute("aria-selected")).toBe("true");
		rerender(<SmokedTabs options={options} value="week" onValueChange={onValueChange} />);
		expect(tabs(container)[1]!.getAttribute("aria-selected")).toBe("true");
	});

	it("automatic activation: arrows move focus and select, skipping disabled tabs", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<SmokedTabs options={options} defaultValue="week" onValueChange={onValueChange} />
		);
		const t = tabs(container);
		act(() => t[1]!.focus());
		fireEvent.keyDown(t[1]!, { key: "ArrowRight" });
		expect(document.activeElement).toBe(t[3]);
		expect(onValueChange).toHaveBeenLastCalledWith("year");
		fireEvent.keyDown(t[3]!, { key: "ArrowRight" });
		expect(document.activeElement).toBe(t[0]);
		fireEvent.keyDown(t[0]!, { key: "End" });
		expect(document.activeElement).toBe(t[3]);
		fireEvent.keyDown(t[3]!, { key: "Home" });
		expect(onValueChange).toHaveBeenLastCalledWith("day");
	});

	it("manual activation: arrows move focus only; Enter (a click) selects", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<SmokedTabs
				options={options}
				defaultValue="day"
				onValueChange={onValueChange}
				activation="manual"
			/>
		);
		const t = tabs(container);
		act(() => t[0]!.focus());
		fireEvent.keyDown(t[0]!, { key: "ArrowRight" });
		expect(document.activeElement).toBe(t[1]);
		expect(onValueChange).not.toHaveBeenCalled();
		expect(tabs(container)[1]!.tabIndex).toBe(0);
		expect(tabs(container)[0]!.getAttribute("aria-selected")).toBe("true");
		fireEvent.click(t[1]!, { detail: 0 });
		expect(onValueChange).toHaveBeenCalledWith("week");
	});

	it("focus that leaves the tablist and comes back lands on the selected tab", () => {
		const onBlur = vi.fn();
		const { container } = render(
			<SmokedTabs options={options} defaultValue="day" activation="manual" onBlur={onBlur} />
		);
		const t = tabs(container);
		act(() => t[0]!.focus());
		fireEvent.keyDown(t[0]!, { key: "ArrowRight" });
		expect(tabs(container)[1]!.tabIndex).toBe(0);
		// Moving inside the tablist keeps the roving stop.
		fireEvent.blur(t[1]!, { relatedTarget: t[0] });
		expect(tabs(container)[1]!.tabIndex).toBe(0);
		fireEvent.blur(t[1]!, { relatedTarget: null });
		expect(tabs(container)[0]!.tabIndex).toBe(0);
		expect(tabs(container)[1]!.tabIndex).toBe(-1);
		expect(tabs(container)[0]!.getAttribute("aria-selected")).toBe("true");
		expect(onBlur).toHaveBeenCalled();
	});

	it("moves the lens when the writing direction changes", async () => {
		const { container } = render(<SmokedTabs options={options} defaultValue="day" />);
		const lens = shapes[1]!;
		lens.update.mockClear();
		Object.defineProperty(tabs(container)[0]!, "offsetLeft", {
			configurable: true,
			get: () => 200,
		});
		await act(async () => {
			container.setAttribute("dir", "rtl");
		});
		expect(lens.update).toHaveBeenCalledWith(
			expect.objectContaining({ rect: expect.objectContaining({ x: expect.any(Number) }) })
		);
	});

	it("attaches one view with a track body and a lens on the selected tab", () => {
		const { getByRole } = render(<SmokedTabs options={options} value="week" glow="cyan" />);
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		const list = getByRole("tablist");
		expect(opts.host).toBe(list);
		expect(opts.canvas).toBe(list.querySelector("canvas"));
		expect(opts.backdrop).toBe("none");
		expect(opts).not.toHaveProperty("inner");
		expect(view.addShape).toHaveBeenCalledTimes(2);
		expect(view.addShape.mock.calls[0]![1]).toMatchObject({ kind: "body", press: false });
		expect(view.addShape.mock.calls[1]![1]).toMatchObject({
			kind: "lens",
			glow: "cyan",
			rect: expect.any(Object),
		});
	});

	it("moves the lens on a new selection without re-attaching", () => {
		const { container } = render(<SmokedTabs options={options} defaultValue="day" />);
		const lens = shapes[1]!;
		lens.update.mockClear();
		fireEvent.click(tabs(container)[1]!);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(lens.update).toHaveBeenCalledWith(expect.objectContaining({ kind: "lens" }));
	});

	it("lights the lens from the keyboard", () => {
		const { container } = render(<SmokedTabs options={options} defaultValue="day" />);
		const t = tabs(container);
		act(() => t[0]!.focus());
		fireEvent.keyDown(t[0]!, { key: "ArrowRight" });
		expect(shapes[1]!.press).toHaveBeenCalled();
	});

	it("has no lens without a selection", () => {
		render(<SmokedTabs options={options} value="nope" />);
		expect(view.addShape).toHaveBeenCalledTimes(1);
	});

	it("detaches on unmount and keeps the CSS glass without the engine", () => {
		const { unmount } = render(<SmokedTabs options={options} defaultValue="day" />);
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
		attach.mockImplementation(() => null);
		const { getByRole } = render(<SmokedTabs options={options} defaultValue="day" />);
		expect(getByRole("tablist").hasAttribute("data-glass")).toBe(false);
	});

	it("passes backdrop and glow changes to the engine without rebuilding it", () => {
		const { rerender } = render(<SmokedTabs options={options} defaultValue="day" />);
		view.update.mockClear();
		const img = document.createElement("img");
		rerender(<SmokedTabs options={options} defaultValue="day" backdrop={img} glow="amber" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ backdrop: img }));
		expect(shapes[0]!.update).toHaveBeenLastCalledWith({ glow: "amber" });
	});

	it("merges the class and forwards attributes and the ref", () => {
		const ref = { current: null as HTMLDivElement | null };
		const { getByRole } = render(
			<SmokedTabs ref={ref} options={options} className="rounded-2xl" id="range" />
		);
		const list = getByRole("tablist");
		expect(ref.current).toBe(list);
		expect(list.className).toContain("rounded-2xl");
		expect(list.id).toBe("range");
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<SmokedTabs options={options} defaultValue="day" />
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(attach.mock.calls.length).toBe(view.detach.mock.calls.length);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(
			<SmokedTabs tone={"auto"} options={options} defaultValue="day" />
		);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SmokedTabs tone={"day"} options={options} defaultValue="day" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<SmokedTabs tone={"night"} options={options} defaultValue="day" />);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
