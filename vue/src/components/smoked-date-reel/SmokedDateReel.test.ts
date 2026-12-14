import { cleanup, fireEvent, render } from "@testing-library/vue";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, h, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedDateReel from "./SmokedDateReel.vue";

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
afterEach(() => cleanup());

const wheel = (c: Element, label: string) =>
	c.querySelector(`[role="spinbutton"][aria-label="${label}"]`) as HTMLElement;

describe("SmokedDateReel", () => {
	it("renders one spinbutton per field in the locale's order", () => {
		const { container } = render(SmokedDateReel, {
			props: { value: "2026-03-09", locale: "en-US" },
		});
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
		const { unmount } = render(SmokedDateReel, { props: { value: "2026-03-09" } });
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

	it("keeps the CSS fallback when the engine is not available", () => {
		attach.mockImplementation(() => null);
		const { container } = render(SmokedDateReel, { props: { value: "2026-03-09" } });
		expect(container.querySelector('[data-glass="on"]')).toBeNull();
		expect(container.querySelector(".fancy-smoked-date-reel-lens")).not.toBeNull();
	});

	it("steps with the arrow keys, pages, and goes to the bounds", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedDateReel, {
			props: {
				value: "2026-03-09",
				locale: "en-GB",
				onValueChange,
			},
		});
		const day = wheel(container, "Day");
		await fireEvent.keyDown(day, { key: "ArrowUp" });
		expect(day.getAttribute("aria-valuenow")).toBe("10");
		await fireEvent.keyDown(day, { key: "PageUp" });
		expect(day.getAttribute("aria-valuenow")).toBe("17");
		await fireEvent.keyDown(day, { key: "ArrowDown" });
		expect(day.getAttribute("aria-valuenow")).toBe("16");
		await fireEvent.keyDown(day, { key: "End" });
		expect(day.getAttribute("aria-valuenow")).toBe("31");
		await fireEvent.keyDown(day, { key: "Home" });
		expect(day.getAttribute("aria-valuenow")).toBe("1");
		const last = onValueChange.mock.calls.at(-1)![0] as Date;
		expect([last.getFullYear(), last.getMonth(), last.getDate()]).toEqual([2026, 2, 1]);
	});

	it("jumps to a typed value", async () => {
		const { container } = render(SmokedDateReel, {
			props: { value: "2026-03-09", locale: "en-GB" },
		});
		const month = wheel(container, "Month");
		await fireEvent.keyDown(month, { key: "1", timeStamp: 1000 });
		await fireEvent.keyDown(month, { key: "1", timeStamp: 1200 });
		expect(month.getAttribute("aria-valuenow")).toBe("11");
		const year = wheel(container, "Year");
		for (const [i, k] of [..."2031"].entries())
			await fireEvent.keyDown(year, { key: k, timeStamp: 5000 + i * 100 });
		expect(year.getAttribute("aria-valuenow")).toBe("2031");
	});

	it("clamps the day when the month gets shorter", async () => {
		const { container } = render(SmokedDateReel, {
			props: { value: "2026-01-31", locale: "en-GB" },
		});
		const month = wheel(container, "Month");
		await fireEvent.keyDown(month, { key: "ArrowUp" });
		expect(wheel(container, "Day").getAttribute("aria-valuenow")).toBe("28");
		expect(wheel(container, "Day").getAttribute("aria-valuemax")).toBe("28");
	});

	it("keeps min and max", async () => {
		const { container } = render(SmokedDateReel, {
			props: {
				value: "2026-03-09",
				min: "2026-03-05",
				max: "2026-04-20",
				locale: "en-GB",
			},
		});
		const day = wheel(container, "Day");
		expect(day.getAttribute("aria-valuemin")).toBe("5");
		await fireEvent.keyDown(day, { key: "Home" });
		expect(day.getAttribute("aria-valuenow")).toBe("5");
		const month = wheel(container, "Month");
		expect(month.getAttribute("aria-valuemax")).toBe("4");
		await fireEvent.keyDown(month, { key: "PageUp" });
		expect(month.getAttribute("aria-valuenow")).toBe("4");
	});

	it("does nothing while disabled", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedDateReel, {
			props: {
				value: "2026-03-09",
				disabled: true,
				onValueChange,
			},
		});
		const day = wheel(container, "Day");
		expect(day.tabIndex).toBe(-1);
		expect(day.getAttribute("aria-disabled")).toBe("true");
		await fireEvent.keyDown(day, { key: "ArrowUp" });
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("runs 12-hour wheels with a period wheel", async () => {
		const { container } = render(SmokedDateReel, {
			props: {
				value: "2026-03-09T14:05",
				mode: "time",
				hour12: true,
				minuteStep: 5,
				locale: "en-US",
				name: "at",
			},
		});
		const hour = wheel(container, "Hour") ?? container.querySelector('[data-reel-field="hour"]');
		expect(hour!.getAttribute("aria-valuenow")).toBe("2");
		const period = container.querySelector('[data-reel-field="period"]') as HTMLElement;
		expect(period.getAttribute("aria-valuetext")).toBe("PM");
		await fireEvent.keyDown(period, { key: "ArrowDown" });
		const input = container.querySelector("input[name='at']") as HTMLInputElement;
		expect(input.value).toBe("02:05");
	});

	it("submits the value as a native input would, and follows a form reset", async () => {
		const form = document.body.appendChild(document.createElement("form"));
		render(SmokedDateReel, {
			container: form,
			props: { value: "2026-03-09T08:15", mode: "datetime", name: "when", locale: "en-GB" },
		});
		const input = form.querySelector("input[name='when']") as HTMLInputElement;
		expect(input.value).toBe("2026-03-09T08:15");
		expect(input.tabIndex).toBe(-1);
		expect(input.getAttribute("aria-hidden")).toBe("true");
		await fireEvent.keyDown(wheel(form, "Day"), { key: "ArrowUp" });
		expect(input.value).toBe("2026-03-10T08:15");
		form.reset();
		await new Promise((r) => setTimeout(r, 0));
		expect(input.value).toBe("2026-03-09T08:15");
		expect(wheel(form, "Day").getAttribute("aria-valuenow")).toBe("9");
		form.remove();
	});

	it("submits nothing and blocks a required submit while there is no value", () => {
		const { container } = render(SmokedDateReel, {
			props: { value: null, name: "d", required: true },
		});
		const input = container.querySelector("input[name='d']") as HTMLInputElement;
		expect(input.value).toBe("");
		expect(input.required).toBe(true);
		expect(input.checkValidity()).toBe(false);
	});

	it("starts a fresh search when typing moves to another wheel", async () => {
		const { container } = render(SmokedDateReel, {
			props: { value: "2026-03-09", locale: "en-GB" },
		});
		await fireEvent.keyDown(wheel(container, "Day"), { key: "1", timeStamp: 1000 });
		const month = wheel(container, "Month");
		await fireEvent.keyDown(month, { key: "2", timeStamp: 1200 });
		expect(month.getAttribute("aria-valuenow")).toBe("2");
	});

	it("puts the minute on the step and submits what it shows", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedDateReel, {
			props: {
				value: "2026-03-09T09:07",
				mode: "time",
				minuteStep: 15,
				name: "at",
				onValueChange,
			},
		});
		await nextTick();
		const input = container.querySelector("input[name='at']") as HTMLInputElement;
		const minute = container.querySelector('[data-reel-field="minute"]') as HTMLElement;
		expect(minute.getAttribute("aria-valuenow")).toBe("0");
		expect(input.value).toBe("09:00");
		await fireEvent.keyDown(container.querySelector('[data-reel-field="hour"]')!, {
			key: "ArrowUp",
		});
		expect(input.value).toBe("10:00");
		expect((onValueChange.mock.calls.at(-1)![0] as Date).getMinutes()).toBe(0);
	});

	it("moves the value onto a new minute step", async () => {
		const { container, rerender } = render(SmokedDateReel, {
			props: { value: "2026-03-09T18:47", mode: "time", name: "at" },
		});
		const input = container.querySelector("input[name='at']") as HTMLInputElement;
		expect(input.value).toBe("18:47");
		await rerender({ minuteStep: 15 });
		await nextTick();
		expect(input.value).toBe("18:45");
	});

	it("numbers a 12-hour wheel so it rises with ArrowUp and Home / End match min / max", async () => {
		const { container } = render(SmokedDateReel, {
			props: { value: "2026-03-09T14:05", mode: "time", hour12: true, locale: "en-US" },
		});
		const hour = container.querySelector('[data-reel-field="hour"]') as HTMLElement;
		expect(hour.getAttribute("aria-valuemin")).toBe("0");
		expect(hour.getAttribute("aria-valuemax")).toBe("11");
		await fireEvent.keyDown(hour, { key: "Home" });
		expect(hour.getAttribute("aria-valuenow")).toBe("0");
		expect(hour.getAttribute("aria-valuetext")).toBe("12");
		await fireEvent.keyDown(hour, { key: "ArrowUp" });
		expect(hour.getAttribute("aria-valuenow")).toBe("1");
		await fireEvent.keyDown(hour, { key: "End" });
		expect(hour.getAttribute("aria-valuenow")).toBe("11");
	});

	it("puts the wheels back on today when a form resets to no value", async () => {
		const form = document.body.appendChild(document.createElement("form"));
		render(SmokedDateReel, {
			container: form,
			props: { value: null, name: "d", required: true, locale: "en-GB" },
		});
		const day = wheel(form, "Day");
		const before = day.getAttribute("aria-valuenow");
		await fireEvent.keyDown(day, { key: "ArrowUp" });
		await fireEvent.keyDown(day, { key: "ArrowUp" });
		expect(day.getAttribute("aria-valuenow")).not.toBe(before);
		form.reset();
		await new Promise((r) => setTimeout(r, 0));
		await nextTick();
		const input = form.querySelector("input[name='d']") as HTMLInputElement;
		expect(input.value).toBe("");
		expect(wheel(form, "Day").getAttribute("aria-valuenow")).toBe(before);
		form.remove();
	});

	it("moves with a mouse wheel notch", async () => {
		const { container } = render(SmokedDateReel, {
			props: { value: "2026-03-09", locale: "en-GB" },
		});
		const day = wheel(container, "Day");
		day.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true }));
		await Promise.resolve();
		await new Promise((r) => setTimeout(r, 0));
		expect(day.getAttribute("aria-valuenow")).toBe("10");
	});
});

describe("SmokedDateReel (v-model and SSR)", () => {
	it("writes a Date back through v-model:value", async () => {
		const updates: unknown[] = [];
		const { container } = render(SmokedDateReel, {
			props: {
				value: "2026-03-09",
				locale: "en-GB",
				"onUpdate:value": (v: unknown) => updates.push(v),
			},
		});
		await fireEvent.keyDown(wheel(container, "Day"), { key: "ArrowUp" });
		const last = updates.at(-1) as Date;
		expect(last).toBeInstanceOf(Date);
		expect([last.getFullYear(), last.getMonth(), last.getDate()]).toEqual([2026, 2, 10]);
	});

	it("follows a value changed from outside", async () => {
		const { container, rerender } = render(SmokedDateReel, {
			props: { value: "2026-03-09", locale: "en-GB" },
		});
		await rerender({ value: "2027-11-02" });
		await nextTick();
		expect(wheel(container, "Day").getAttribute("aria-valuenow")).toBe("2");
		expect(wheel(container, "Year").getAttribute("aria-valuenow")).toBe("2027");
	});

	it("passes other attributes to the group and exposes it as ref", () => {
		const { container } = render(SmokedDateReel, {
			props: { value: "2026-03-09", id: "when", class: "extra" } as Record<string, unknown>,
		});
		const group = container.querySelector('[role="group"]') as HTMLElement;
		expect(group.id).toBe("when");
		expect(group.classList.contains("extra")).toBe(true);
		expect(group.dataset.mode).toBe("date");
	});

	it("updates the lens glow when the prop changes", async () => {
		const { rerender } = render(SmokedDateReel, { props: { value: "2026-03-09", glow: "cyan" } });
		await rerender({ glow: "amber" });
		await nextTick();
		expect(shapes[1]!.update).toHaveBeenCalledWith(expect.objectContaining({ glow: "amber" }));
	});

	it("renders the wheels, the canvas and the CSS lens on the server", async () => {
		const html = await renderToString(
			createSSRApp({
				render: () => h(SmokedDateReel, { value: "2026-03-09", locale: "en-GB", name: "when" }),
			})
		);
		expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(html).toContain("data-glass-canvas");
		expect(html.match(/role="spinbutton"/g)).toHaveLength(3);
		expect(html).toContain('aria-valuenow="9"');
		expect(html).toContain('aria-valuetext="March"');
		expect(html).toContain('value="2026-03-09"');
		expect(html).toContain("fancy-smoked-date-reel-lens");
		expect(html).not.toContain('data-glass="on"');
	});

	it("is byte-identical across server renders", async () => {
		const make = () =>
			renderToString(
				createSSRApp({
					render: () => h(SmokedDateReel, { value: "2026-03-09T10:30", mode: "datetime" as const }),
				})
			);
		expect(await make()).toBe(await make());
	});

	it("forwards tone to the engine and keeps a fixed tone on the host", async () => {
		const { container, rerender } = render(SmokedDateReel, { props: { value: "2026-03-09" } });
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.tone).toBe("auto");
		expect(opts.toneFrom).toBe("page");
		const host = container.querySelector("[data-glass-host]")!;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
