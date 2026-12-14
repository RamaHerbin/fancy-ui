import { StrictMode, useState } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedSlider } from "./SmokedSlider.js";
import {
	SLIDER_HEIGHT,
	SLIDER_THUMB,
	SLIDER_THUMB_OPEN,
	sliderThumbOffset,
	sliderThumbRect,
	sliderTrackRect,
} from "./smoked-slider-core.js";
import { FieldProvider } from "../../internals/field.js";
import type { FieldContext } from "../../internals/field.js";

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
		addListener: () => {},
		removeListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

const context: FieldContext = {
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

/**
 * jsdom has no PointerEvent, so `fireEvent.pointerDown` drops `button`; a MouseEvent of the
 * same type carries it through to React's synthetic event.
 */
function pointer(el: Element, type: string, button = 0): void {
	act(() => {
		el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button }));
	});
}

function input(container: HTMLElement): HTMLInputElement {
	return container.querySelector("input")!;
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

function thumbAt(value: number, open = 0) {
	return sliderThumbRect(sliderThumbOffset(value / 100, WIDTH, SLIDER_THUMB.width), open, track);
}

describe("SmokedSlider", () => {
	beforeEach(reset);
	afterEach(cleanup);

	it("renders the native range, the canvas and the CSS fill in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<SmokedSlider value={40} label="Volume" />);
		expect(html).toContain('type="range"');
		expect(html).toContain('aria-valuenow="40"');
		expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(html).toContain("fancy-smoked-slider-fill");
		expect(html).toContain("--fancy-smoked-slider-at:0.4");
		expect(html).not.toContain('data-glass="on"');
		expect(renderToString(<SmokedSlider />)).toBe(renderToString(<SmokedSlider />));
	});

	it("is a native range input over a decorative canvas", () => {
		const { getByRole, container } = render(
			<SmokedSlider label="Volume" value={40} min={0} max={100} step={5} />
		);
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
		const { container } = render(<SmokedSlider label="V" value={25} glow="cyan" />);
		const host = container.querySelector<HTMLElement>("[data-glass-host]")!;
		const canvas = host.querySelector("canvas")!;
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(host);
		expect(opts.canvas).toBe(canvas);
		expect(opts).toMatchObject({ frost: 0, reducedMotion: true });
		expect(typeof (opts.backdrop as { paint?: unknown }).paint).toBe("function");
		// Compared piecewise: a deep equality over a React-owned canvas is very slow.
		const calls = view.addShape.mock.calls as unknown as [Element, Record<string, unknown>][];
		const trackCall = calls[0]!;
		const lensCall = calls[1]!;
		expect(trackCall[0]).toBe(canvas);
		expect(trackCall[1]).toMatchObject({ kind: "body", rect: sliderTrackRect(track) });
		expect(lensCall[0]).toBe(canvas);
		expect(lensCall[1]).toMatchObject({ kind: "lens", glow: "cyan", rect: thumbAt(25) });
	});

	it("follows the native input: state, onValueChange and the lens", () => {
		const onValueChange = vi.fn();
		const { container } = render(<SmokedSlider label="V" onValueChange={onValueChange} />);
		const el = input(container);
		fireEvent.change(el, { target: { value: "70" } });
		expect(onValueChange).toHaveBeenCalledWith(70);
		expect(el.getAttribute("aria-valuenow")).toBe("70");
		expect(shapes[1]!.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ rect: thumbAt(70) })
		);
		expect(
			(container.firstElementChild as HTMLElement).style.getPropertyValue(
				"--fancy-smoked-slider-at"
			)
		).toBe("0.7");
	});

	it("resyncs when a new value prop arrives", () => {
		const { container, rerender } = render(<SmokedSlider label="V" value={10} />);
		rerender(<SmokedSlider label="V" value={60} />);
		expect(input(container).value).toBe("60");
		expect(shapes[1]!.update).toHaveBeenLastCalledWith(
			expect.objectContaining({ rect: thumbAt(60) })
		);
	});

	it("opens the pill into a lens while held, and closes it on release", () => {
		const { container } = render(<SmokedSlider label="V" value={50} />);
		const lens = shapes[1]!;
		pointer(input(container), "pointerdown");
		expect(container.querySelector("[data-held]")).not.toBeNull();
		const open = lens.update.mock.lastCall![0] as { rect: { width: number; height: number } };
		expect(open.rect.width).toBe(SLIDER_THUMB_OPEN.width);
		expect(open.rect.height).toBe(SLIDER_THUMB_OPEN.height);
		expect(lens.hover).toHaveBeenLastCalledWith(true);
		act(() => {
			window.dispatchEvent(new Event("pointerup"));
		});
		expect(container.querySelector("[data-held]")).toBeNull();
		expect(lens.update).toHaveBeenLastCalledWith(expect.objectContaining({ rect: thumbAt(50) }));
	});

	it("mirrors the thumb in a right-to-left page", () => {
		// jsdom does not inherit \`direction\`: answer for the slider as a browser would.
		const spy = vi
			.spyOn(window, "getComputedStyle")
			.mockImplementation(() => ({ direction: "rtl" }) as CSSStyleDeclaration);
		render(<SmokedSlider label="V" value={20} />);
		spy.mockRestore();
		const rect = (view.addShape.mock.calls[1]![1] as { rect: { x: number; width: number } }).rect;
		expect(rect.x + rect.width / 2).toBe(WIDTH - sliderThumbOffset(0.2, WIDTH, SLIDER_THUMB.width));
	});

	it("clamps a value out of range", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<SmokedSlider label="V" value={140} max={100} onValueChange={onValueChange} />
		);
		expect(input(container).getAttribute("aria-valuenow")).toBe("100");
		expect(onValueChange).toHaveBeenCalledWith(100);
	});

	it("snaps a value off the step grid, as the native input does", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<SmokedSlider label="V" value={51} step={25} showValue onValueChange={onValueChange} />
		);
		const el = input(container);
		expect(el.value).toBe("50");
		expect(el.getAttribute("aria-valuenow")).toBe("50");
		expect(container.querySelector(".fancy-smoked-slider-value")!.textContent).toBe("50");
		expect(onValueChange).toHaveBeenCalledWith(50);
	});

	it("follows a form reset back to the authored value", async () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<form>
				<SmokedSlider label="V" name="level" value={70} onValueChange={onValueChange} />
			</form>
		);
		const form = container.querySelector("form")!;
		const el = input(container);
		fireEvent.change(el, { target: { value: "100" } });
		expect(el.getAttribute("aria-valuenow")).toBe("100");
		await act(async () => {
			form.reset();
			await new Promise((r) => setTimeout(r, 0));
		});
		expect(el.value).toBe("70");
		expect(new FormData(form).get("level")).toBe("70");
		expect(el.getAttribute("aria-valuenow")).toBe("70");
		expect(onValueChange).toHaveBeenLastCalledWith(70);
	});

	it("shows the value, hidden from assistive tech", () => {
		const { container } = render(<SmokedSlider label="V" value={3} showValue />);
		const v = container.querySelector(".fancy-smoked-slider-value")!;
		expect(v.textContent).toBe("3");
		expect(v.getAttribute("aria-hidden")).toBe("true");
	});

	it("ignores a synthetic input and does not open while disabled", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<SmokedSlider label="V" disabled value={10} onValueChange={onValueChange} />
		);
		const el = input(container);
		expect(el.disabled).toBe(true);
		fireEvent.change(el, { target: { value: "90" } });
		expect(onValueChange).not.toHaveBeenCalled();
		pointer(el, "pointerdown");
		expect(container.querySelector("[data-held]")).toBeNull();
	});

	it("swells the lens while a moving key is held", () => {
		const { container } = render(<SmokedSlider label="V" value={10} />);
		fireEvent.keyDown(input(container), { key: "ArrowRight" });
		expect(shapes[1]!.hover).toHaveBeenLastCalledWith(true);
		fireEvent.keyUp(input(container), { key: "ArrowRight" });
		expect(shapes[1]!.hover).toHaveBeenLastCalledWith(false);
	});

	it("submits its value through FormData", () => {
		const { container } = render(
			<form>
				<SmokedSlider label="V" name="level" value={30} />
			</form>
		);
		expect(new FormData(container.querySelector("form")!).get("level")).toBe("30");
	});

	it("takes id, disabled and invalid from a surrounding FormField", () => {
		const { container } = render(
			<FieldProvider value={context}>
				<SmokedSlider id="own-id" disabled={false} label="V" />
			</FieldProvider>
		);
		const el = input(container);
		expect(el.id).toBe("ctx-id");
		expect(el.disabled).toBe(true);
		expect(el.getAttribute("aria-invalid")).toBe("true");
		expect(el.getAttribute("aria-describedby")).toBe("ctx-help");
	});

	it("keeps the CSS track when the engine cannot start, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(<SmokedSlider label="V" />);
		expect(a.container.querySelector("[data-glass-host]")!.hasAttribute("data-glass")).toBe(false);
		cleanup();
		attach.mockImplementation(() => view);
		const b = render(<SmokedSlider label="V" />);
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("merges the class onto the wrapper and forwards the ref to the input", () => {
		let node: HTMLInputElement | null = null;
		const { container } = render(
			<SmokedSlider
				label="V"
				className="max-w-sm"
				ref={(n) => {
					node = n;
				}}
			/>
		);
		expect(container.firstElementChild!.className).toContain("max-w-sm");
		expect(node).toBe(input(container));
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<SmokedSlider label="V" />
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(attach.mock.calls.length).toBe(view.detach.mock.calls.length);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(<SmokedSlider tone={"auto"} label="V" value={25} />);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SmokedSlider tone={"day"} label="V" value={25} />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<SmokedSlider tone={"night"} label="V" value={25} />);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
