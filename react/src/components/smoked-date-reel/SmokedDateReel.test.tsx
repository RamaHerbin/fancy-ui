import { StrictMode } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedDateReel } from "./SmokedDateReel.js";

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

beforeEach(() => {
	shapes = [];
	attach.mockClear();
	attach.mockImplementation(() => view);
	view.addShape.mockClear();
	view.update.mockClear();
	view.detach.mockClear();
	setReducedMotion(true);
});
afterEach(cleanup);

const wheel = (c: HTMLElement, label: string) =>
	c.querySelector(`[role="spinbutton"][aria-label="${label}"]`) as HTMLElement;

describe("SmokedDateReel", () => {
	it("renders the wheels, the canvas and the CSS lens in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const el = <SmokedDateReel value="2026-03-09" locale="en-GB" name="when" />;
		const html = renderToString(el);
		expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(html).toContain("data-glass-canvas");
		expect(html.match(/role="spinbutton"/g)).toHaveLength(3);
		expect(html).toContain('aria-valuenow="9"');
		expect(html).toContain('aria-valuetext="March"');
		expect(html).toContain('value="2026-03-09"');
		expect(html).toContain("fancy-smoked-date-reel-lens");
		expect(html).not.toContain('data-glass="on"');
		expect(renderToString(el)).toBe(html);
	});

	it("renders one spinbutton per field in the locale's order", () => {
		const { container } = render(<SmokedDateReel value="2026-03-09" locale="en-US" />);
		const labels = [...container.querySelectorAll('[role="spinbutton"]')].map((e) =>
			e.getAttribute("aria-label")
		);
		expect(labels).toEqual(["Month", "Day", "Year"]);
		const month = wheel(container, "Month");
		expect(month.getAttribute("aria-valuenow")).toBe("3");
		expect(month.getAttribute("aria-valuetext")).toBe("March");
		expect(month.getAttribute("aria-valuemin")).toBe("1");
		expect(month.getAttribute("aria-valuemax")).toBe("12");
		expect(month.tabIndex).toBe(0);
		expect(container.querySelector('[role="group"]')).not.toBeNull();
	});

	it("attaches one view with a body and a lens, and detaches on unmount", () => {
		const { unmount } = render(<SmokedDateReel value="2026-03-09" />);
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as { canvas: HTMLCanvasElement };
		expect(opts.canvas.getAttribute("aria-hidden")).toBe("true");
		expect(view.addShape.mock.calls.map((c) => (c[1] as { kind: string }).kind)).toEqual([
			"body",
			"lens",
		]);
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		render(
			<StrictMode>
				<SmokedDateReel value="2026-03-09" />
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
	});

	it("keeps the CSS fallback when the engine is not available", () => {
		attach.mockImplementation(() => null);
		const { container } = render(<SmokedDateReel value="2026-03-09" />);
		expect(container.querySelector('[data-glass="on"]')).toBeNull();
		expect(container.querySelector(".fancy-smoked-date-reel-lens")).not.toBeNull();
	});

	it("pushes a glow change to the lens", () => {
		const { rerender } = render(<SmokedDateReel value="2026-03-09" glow="violet" />);
		const lens = shapes[1]!;
		lens.update.mockClear();
		rerender(<SmokedDateReel value="2026-03-09" glow="cyan" />);
		expect(lens.update).toHaveBeenCalledWith({ glow: "cyan" });
		expect(attach).toHaveBeenCalledTimes(1);
	});

	it("steps with the arrow keys, pages, and goes to the bounds", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<SmokedDateReel defaultValue="2026-03-09" locale="en-GB" onValueChange={onValueChange} />
		);
		const day = wheel(container, "Day");
		fireEvent.keyDown(day, { key: "ArrowUp" });
		expect(day.getAttribute("aria-valuenow")).toBe("10");
		fireEvent.keyDown(day, { key: "PageUp" });
		expect(day.getAttribute("aria-valuenow")).toBe("17");
		fireEvent.keyDown(day, { key: "ArrowDown" });
		expect(day.getAttribute("aria-valuenow")).toBe("16");
		fireEvent.keyDown(day, { key: "End" });
		expect(day.getAttribute("aria-valuenow")).toBe("31");
		fireEvent.keyDown(day, { key: "Home" });
		expect(day.getAttribute("aria-valuenow")).toBe("1");
		const last = onValueChange.mock.calls.at(-1)![0] as Date;
		expect([last.getFullYear(), last.getMonth(), last.getDate()]).toEqual([2026, 2, 1]);
	});

	it("jumps to a typed value", () => {
		const { container } = render(<SmokedDateReel defaultValue="2026-03-09" locale="en-GB" />);
		const month = wheel(container, "Month");
		fireEvent.keyDown(month, { key: "1" });
		fireEvent.keyDown(month, { key: "1" });
		expect(month.getAttribute("aria-valuenow")).toBe("11");
		const year = wheel(container, "Year");
		for (const k of "2031") fireEvent.keyDown(year, { key: k });
		expect(year.getAttribute("aria-valuenow")).toBe("2031");
	});

	it("clamps the day when the month gets shorter", () => {
		const { container } = render(<SmokedDateReel defaultValue="2026-01-31" locale="en-GB" />);
		fireEvent.keyDown(wheel(container, "Month"), { key: "ArrowUp" });
		expect(wheel(container, "Day").getAttribute("aria-valuenow")).toBe("28");
		expect(wheel(container, "Day").getAttribute("aria-valuemax")).toBe("28");
	});

	it("keeps min and max", () => {
		const { container } = render(
			<SmokedDateReel defaultValue="2026-03-09" min="2026-03-05" max="2026-04-20" locale="en-GB" />
		);
		const day = wheel(container, "Day");
		expect(day.getAttribute("aria-valuemin")).toBe("5");
		fireEvent.keyDown(day, { key: "Home" });
		expect(day.getAttribute("aria-valuenow")).toBe("5");
		const month = wheel(container, "Month");
		expect(month.getAttribute("aria-valuemax")).toBe("4");
		fireEvent.keyDown(month, { key: "PageUp" });
		expect(month.getAttribute("aria-valuenow")).toBe("4");
	});

	it("does nothing while disabled", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<SmokedDateReel value="2026-03-09" disabled onValueChange={onValueChange} />
		);
		const day = wheel(container, "Day");
		expect(day.tabIndex).toBe(-1);
		expect(day.getAttribute("aria-disabled")).toBe("true");
		fireEvent.keyDown(day, { key: "ArrowUp" });
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("follows a controlled value from outside", () => {
		const { container, rerender } = render(<SmokedDateReel value="2026-03-09" locale="en-GB" />);
		rerender(<SmokedDateReel value="2027-07-21" locale="en-GB" />);
		expect(wheel(container, "Year").getAttribute("aria-valuenow")).toBe("2027");
		expect(wheel(container, "Day").getAttribute("aria-valuenow")).toBe("21");
	});

	it("runs 12-hour wheels with a period wheel", () => {
		const { container } = render(
			<SmokedDateReel
				defaultValue="2026-03-09T14:05"
				mode="time"
				hour12
				minuteStep={5}
				locale="en-US"
				name="at"
			/>
		);
		const hour = container.querySelector('[data-reel-field="hour"]')!;
		expect(hour.getAttribute("aria-valuenow")).toBe("2");
		const period = container.querySelector('[data-reel-field="period"]') as HTMLElement;
		expect(period.getAttribute("aria-valuetext")).toBe("PM");
		fireEvent.keyDown(period, { key: "ArrowDown" });
		const input = container.querySelector("input[name='at']") as HTMLInputElement;
		expect(input.value).toBe("02:05");
	});

	it("submits the value as a native input would, and follows a form reset", async () => {
		const { container } = render(
			<form>
				<SmokedDateReel
					defaultValue="2026-03-09T08:15"
					mode="datetime"
					name="when"
					locale="en-GB"
				/>
			</form>
		);
		const form = container.querySelector("form")!;
		const input = form.querySelector("input[name='when']") as HTMLInputElement;
		expect(input.value).toBe("2026-03-09T08:15");
		expect(input.tabIndex).toBe(-1);
		expect(input.getAttribute("aria-hidden")).toBe("true");
		fireEvent.keyDown(wheel(form, "Day"), { key: "ArrowUp" });
		expect(input.value).toBe("2026-03-10T08:15");
		await act(async () => {
			form.reset();
			await new Promise((r) => setTimeout(r, 10));
		});
		expect(input.value).toBe("2026-03-09T08:15");
		expect(wheel(form, "Day").getAttribute("aria-valuenow")).toBe("9");
	});

	it("submits nothing and blocks a required submit while there is no value", () => {
		const { container } = render(<SmokedDateReel value={null} name="d" required />);
		const input = container.querySelector("input[name='d']") as HTMLInputElement;
		expect(input.value).toBe("");
		expect(input.required).toBe(true);
		expect(input.checkValidity()).toBe(false);
	});

	it("starts a fresh search when typing moves to another wheel", () => {
		const { container } = render(<SmokedDateReel defaultValue="2026-03-09" locale="en-GB" />);
		fireEvent.keyDown(wheel(container, "Day"), { key: "1" });
		const month = wheel(container, "Month");
		fireEvent.keyDown(month, { key: "2" });
		expect(month.getAttribute("aria-valuenow")).toBe("2");
	});

	it("puts the minute on the step and submits what it shows", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<SmokedDateReel
				defaultValue="2026-03-09T09:07"
				mode="time"
				minuteStep={15}
				name="at"
				onValueChange={onValueChange}
			/>
		);
		const input = container.querySelector("input[name='at']") as HTMLInputElement;
		const minute = container.querySelector('[data-reel-field="minute"]')!;
		expect(minute.getAttribute("aria-valuenow")).toBe("0");
		expect(input.value).toBe("09:00");
		fireEvent.keyDown(container.querySelector('[data-reel-field="hour"]')!, { key: "ArrowUp" });
		expect(input.value).toBe("10:00");
		expect((onValueChange.mock.calls.at(-1)![0] as Date).getMinutes()).toBe(0);
	});

	it("moves the value onto a new minute step", () => {
		const { container, rerender } = render(
			<SmokedDateReel defaultValue="2026-03-09T18:47" mode="time" name="at" />
		);
		const input = container.querySelector("input[name='at']") as HTMLInputElement;
		expect(input.value).toBe("18:47");
		rerender(
			<SmokedDateReel defaultValue="2026-03-09T18:47" mode="time" name="at" minuteStep={15} />
		);
		expect(input.value).toBe("18:45");
	});

	it("numbers a 12-hour wheel so it rises with ArrowUp and Home / End match min / max", () => {
		const { container } = render(
			<SmokedDateReel defaultValue="2026-03-09T14:05" mode="time" hour12 locale="en-US" />
		);
		const hour = container.querySelector('[data-reel-field="hour"]')!;
		expect(hour.getAttribute("aria-valuemin")).toBe("0");
		expect(hour.getAttribute("aria-valuemax")).toBe("11");
		fireEvent.keyDown(hour, { key: "Home" });
		expect(hour.getAttribute("aria-valuenow")).toBe("0");
		expect(hour.getAttribute("aria-valuetext")).toBe("12");
		fireEvent.keyDown(hour, { key: "ArrowUp" });
		expect(hour.getAttribute("aria-valuenow")).toBe("1");
		fireEvent.keyDown(hour, { key: "End" });
		expect(hour.getAttribute("aria-valuenow")).toBe("11");
	});

	it("puts the wheels back on today when a form resets to no value", async () => {
		const { container } = render(
			<form>
				<SmokedDateReel defaultValue={null} name="d" required locale="en-GB" />
			</form>
		);
		const form = container.querySelector("form")!;
		const day = wheel(form, "Day");
		const before = day.getAttribute("aria-valuenow");
		fireEvent.keyDown(day, { key: "ArrowUp" });
		fireEvent.keyDown(day, { key: "ArrowUp" });
		expect(day.getAttribute("aria-valuenow")).not.toBe(before);
		await act(async () => {
			form.reset();
			await new Promise((r) => setTimeout(r, 10));
		});
		const input = form.querySelector("input[name='d']") as HTMLInputElement;
		expect(input.value).toBe("");
		expect(wheel(form, "Day").getAttribute("aria-valuenow")).toBe(before);
	});

	it("moves with a mouse wheel notch", () => {
		const { container } = render(<SmokedDateReel defaultValue="2026-03-09" locale="en-GB" />);
		const day = wheel(container, "Day");
		act(() => {
			day.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true }));
		});
		expect(day.getAttribute("aria-valuenow")).toBe("10");
	});

	it("forwards ref to the outer group", () => {
		const ref = { current: null as HTMLDivElement | null };
		render(<SmokedDateReel ref={ref} value="2026-03-09" />);
		expect(ref.current?.getAttribute("role")).toBe("group");
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(
			<SmokedDateReel tone={"auto"} value="2026-03-09" locale="en-US" />
		);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SmokedDateReel tone={"day"} value="2026-03-09" locale="en-US" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<SmokedDateReel tone={"night"} value="2026-03-09" locale="en-US" />);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
