import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedSlider from "./SmokedSlider.svelte";
import FieldHarness from "./SmokedSliderFieldHarness.test.svelte";
import {
	SLIDER_HEIGHT,
	SLIDER_THUMB,
	SLIDER_THUMB_OPEN,
	sliderThumbOffset,
	sliderThumbRect,
	sliderTrackRect,
} from "./smoked-slider-core";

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

const context = {
	controlId: "ctx-id",
	describedBy: "ctx-help",
	invalid: true,
	required: true,
	disabled: true,
};

function reset() {
	shapes = [];
	attach.mockClear();
	attach.mockImplementation(() => view);
	view.addShape.mockClear();
	view.update.mockClear();
	view.detach.mockClear();
	setReducedMotion(true);
}

/** jsdom lays nothing out: the slider box is 300 px wide. */
const WIDTH = 300;
const track = { width: WIDTH, height: SLIDER_HEIGHT };
const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
beforeAll(() => {
	Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
		configurable: true,
		get(this: HTMLElement) {
			return this.classList.contains("fancy-smoked-slider") ? WIDTH : 0;
		},
	});
});
afterAll(() => {
	if (original) Object.defineProperty(HTMLElement.prototype, "offsetWidth", original);
});

function input(container: HTMLElement): HTMLInputElement {
	return container.querySelector("input")!;
}

function thumbAt(value: number, open = 0) {
	return sliderThumbRect(sliderThumbOffset(value / 100, WIDTH, SLIDER_THUMB.width), open, track);
}

describe("SmokedSlider", () => {
	beforeEach(reset);
	afterEach(() => cleanup());

	it("is a native range input over a decorative canvas", () => {
		const { getByRole, container } = render(SmokedSlider, {
			props: { label: "Volume", value: 40, min: 0, max: 100, step: 5 },
		});
		const range = getByRole("slider", { name: "Volume" }) as HTMLInputElement;
		expect(range.type).toBe("range");
		expect(range.value).toBe("40");
		expect(range.step).toBe("5");
		expect(range.getAttribute("aria-valuenow")).toBe("40");
		const host = container.querySelector("[data-glass-host]")!;
		expect(host.contains(range)).toBe(true);
		expect(host.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
	});

	it("attaches one view: the fill as the backdrop, a track body and a thumb lens", () => {
		const { container } = render(SmokedSlider, { props: { label: "V", value: 25, glow: "cyan" } });
		const host = container.querySelector<HTMLElement>("[data-glass-host]")!;
		const canvas = host.querySelector("canvas")!;
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts).toMatchObject({ host, canvas, frost: 0, reducedMotion: true });
		expect(typeof (opts.backdrop as { paint?: unknown }).paint).toBe("function");
		expect(view.addShape.mock.calls[0]).toEqual([
			canvas,
			expect.objectContaining({ kind: "body", rect: sliderTrackRect(track) }),
		]);
		expect(view.addShape.mock.calls[1]).toEqual([
			canvas,
			expect.objectContaining({ kind: "lens", glow: "cyan", rect: thumbAt(25) }),
		]);
	});

	it("follows the native input: binding, onValueChange and the lens", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedSlider, { props: { label: "V", onValueChange } });
		const el = input(container);
		el.value = "70";
		await fireEvent.input(el);
		expect(onValueChange).toHaveBeenCalledWith(70);
		expect(el.getAttribute("aria-valuenow")).toBe("70");
		expect(shapes[1]!.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ rect: thumbAt(70) })
		);
	});

	it("opens the pill into a lens while held, and closes it on release", async () => {
		const { container } = render(SmokedSlider, { props: { label: "V", value: 50 } });
		const lens = shapes[1]!;
		await fireEvent.pointerDown(input(container), { button: 0 });
		expect(container.querySelector("[data-held]")).not.toBeNull();
		const open = lens.update.mock.lastCall![0] as { rect: { width: number; height: number } };
		expect(open.rect.width).toBe(SLIDER_THUMB_OPEN.width);
		expect(open.rect.height).toBe(SLIDER_THUMB_OPEN.height);
		expect(lens.hover).toHaveBeenLastCalledWith(true);
		await fireEvent.pointerUp(window);
		expect(container.querySelector("[data-held]")).toBeNull();
		expect(lens.update).toHaveBeenLastCalledWith(expect.objectContaining({ rect: thumbAt(50) }));
	});

	it("mirrors the thumb in a right-to-left page", () => {
		// jsdom does not inherit `direction`: answer for the slider as a browser would.
		const spy = vi
			.spyOn(window, "getComputedStyle")
			.mockImplementation(() => ({ direction: "rtl" }) as CSSStyleDeclaration);
		render(SmokedSlider, { props: { label: "V", value: 20 } });
		spy.mockRestore();
		const rect = (view.addShape.mock.calls[1]![1] as { rect: { x: number; width: number } }).rect;
		expect(rect.x + rect.width / 2).toBe(WIDTH - sliderThumbOffset(0.2, WIDTH, SLIDER_THUMB.width));
	});

	it("clamps a bound value out of range", () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedSlider, {
			props: { label: "V", value: 140, max: 100, onValueChange },
		});
		expect(input(container).getAttribute("aria-valuenow")).toBe("100");
		expect(onValueChange).toHaveBeenCalledWith(100);
	});

	it("snaps a value off the step grid, as the native input does", () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedSlider, {
			props: { label: "V", value: 51, step: 25, showValue: true, onValueChange },
		});
		const el = input(container);
		expect(el.value).toBe("50");
		expect(el.getAttribute("aria-valuenow")).toBe("50");
		expect(container.querySelector(".fancy-smoked-slider-value")!.textContent).toBe("50");
		expect(onValueChange).toHaveBeenCalledWith(50);
		expect(shapes[1]!.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ rect: thumbAt(50) })
		);
	});

	it("follows a form reset back to the authored value", async () => {
		const form = document.createElement("form");
		document.body.appendChild(form);
		const onValueChange = vi.fn();
		const { container } = render(SmokedSlider, {
			target: form,
			props: { label: "V", name: "level", value: 70, onValueChange },
		});
		const el = input(container);
		el.value = "100";
		await fireEvent.input(el);
		expect(el.getAttribute("aria-valuenow")).toBe("100");
		form.reset();
		await new Promise((r) => setTimeout(r, 0));
		await Promise.resolve();
		expect(el.value).toBe("70");
		expect(new FormData(form).get("level")).toBe("70");
		expect(el.getAttribute("aria-valuenow")).toBe("70");
		expect(onValueChange).toHaveBeenLastCalledWith(70);
		form.remove();
	});

	it("shows the value, hidden from assistive tech", () => {
		const { container } = render(SmokedSlider, {
			props: { label: "V", value: 3, showValue: true },
		});
		const v = container.querySelector(".fancy-smoked-slider-value")!;
		expect(v.textContent).toBe("3");
		expect(v.getAttribute("aria-hidden")).toBe("true");
	});

	it("ignores a synthetic input and does not open while disabled", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedSlider, {
			props: { label: "V", disabled: true, value: 10, onValueChange },
		});
		const el = input(container);
		expect(el.disabled).toBe(true);
		el.value = "90";
		await fireEvent.input(el);
		expect(onValueChange).not.toHaveBeenCalled();
		await fireEvent.pointerDown(el, { button: 0 });
		expect(container.querySelector("[data-held]")).toBeNull();
	});

	it("submits its value through FormData", () => {
		const { container } = render(SmokedSlider, { props: { label: "V", name: "level", value: 30 } });
		const form = document.createElement("form");
		form.appendChild(container.firstElementChild!);
		expect(new FormData(form).get("level")).toBe("30");
	});

	it("takes id, disabled and invalid from a surrounding FormField", () => {
		const { container } = render(FieldHarness, { props: { context } });
		const el = input(container);
		expect(el.id).toBe("ctx-id");
		expect(el.disabled).toBe(true);
		expect(el.getAttribute("aria-invalid")).toBe("true");
		expect(el.getAttribute("aria-describedby")).toBe("ctx-help");
	});

	it("keeps the CSS track when the engine cannot start, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(SmokedSlider, { props: { label: "V" } });
		expect(a.container.querySelector("[data-glass-host]")!.hasAttribute("data-glass")).toBe(false);
		cleanup();
		attach.mockImplementation(() => view);
		const b = render(SmokedSlider, { props: { label: "V" } });
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("merges the class onto the wrapper", () => {
		const { container } = render(SmokedSlider, { props: { label: "V", class: "max-w-sm" } });
		expect(container.firstElementChild!.className).toContain("max-w-sm");
	});
});

describe("SmokedSlider tone", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
	});

	afterEach(() => cleanup());

	it("passes the tone to the engine and the fixed tone to the host", async () => {
		const { container, rerender } = render(SmokedSlider, { props: { label: "V", value: 25 } });
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ label: "V", value: 25, tone: "day" });
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		await rerender({ label: "V", value: 25, tone: "night" });
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
