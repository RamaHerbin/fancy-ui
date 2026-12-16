import { StrictMode, createRef } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SlideToConfirm, type SlideToConfirmHandle } from "./SlideToConfirm.js";

/**
 * The jsdom this package runs on has no `PointerEvent`: without it
 * `fireEvent.pointerDown` falls back to a plain `Event` and `pointerId` and
 * the coordinates arrive as `undefined`. File-local, installed only when missing.
 */
class PointerEventPolyfill extends MouseEvent {
	readonly pointerId: number;

	constructor(type: string, init: PointerEventInit = {}) {
		super(type, init);
		this.pointerId = init.pointerId ?? 0;
	}
}
if (typeof window.PointerEvent === "undefined") {
	(window as unknown as { PointerEvent: typeof PointerEventPolyfill }).PointerEvent =
		PointerEventPolyfill;
}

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

/** jsdom lays nothing out: give the track and the thumb real widths. */
function size(el: HTMLElement, width: number, height: number) {
	Object.defineProperty(el, "offsetWidth", { configurable: true, get: () => width });
	Object.defineProperty(el, "offsetHeight", { configurable: true, get: () => height });
}

function parts(container: HTMLElement) {
	const group = container.querySelector<HTMLElement>("[role=group]")!;
	const thumb = group.querySelector<HTMLButtonElement>("button")!;
	const status = group.querySelector<HTMLElement>("[role=status]")!;
	size(group, 320, 56);
	size(thumb, 48, 48);
	return { group, thumb, status };
}

const kb = { detail: 0 };

describe("SlideToConfirm", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.detach.mockClear();
		view.update.mockClear();
		setReducedMotion(true);
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it("renders the group, the thumb and the decorative canvas in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<SlideToConfirm name="x" />);
		expect(html).toContain('role="group"');
		expect(html).toContain('role="status"');
		expect(html).toContain("data-glass-canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).not.toContain('data-glass="on"');
		expect(html).not.toContain("<input");
	});

	it("is a labelled group holding a real button and a status region", () => {
		const { container } = render(<SlideToConfirm label="Slide to pay" />);
		const { group, thumb, status } = parts(container);
		expect(group.getAttribute("aria-label")).toBe("Slide to pay");
		expect(group.querySelector("[role=slider]")).toBeNull();
		expect(thumb.type).toBe("button");
		expect(thumb.getAttribute("aria-label")).toBe("Slide to pay");
		expect(status.textContent).toBe("");
		expect(group.dataset.state).toBe("idle");
		const canvas = group.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
	});

	it("arms on the first activation and announces it, confirms on the second", () => {
		const onConfirm = vi.fn();
		const { container } = render(
			<SlideToConfirm onConfirm={onConfirm} armedLabel="Again to pay" confirmLabel="Paid" />
		);
		const { group, thumb, status } = parts(container);
		fireEvent.click(thumb, kb);
		expect(group.dataset.state).toBe("armed");
		expect(status.textContent).toBe("Again to pay");
		expect(thumb.getAttribute("aria-label")).toBe("Again to pay");
		expect(onConfirm).not.toHaveBeenCalled();
		fireEvent.click(thumb, kb);
		expect(group.dataset.state).toBe("confirmed");
		expect(status.textContent).toBe("Paid");
		expect(onConfirm).toHaveBeenCalledTimes(1);
		expect(group.getAttribute("aria-disabled")).toBe("true");
		expect(thumb.getAttribute("aria-disabled")).toBe("true");
		// further activations do nothing
		fireEvent.click(thumb, kb);
		expect(onConfirm).toHaveBeenCalledTimes(1);
	});

	it("disarms by itself after about four seconds", () => {
		vi.useFakeTimers();
		const { container } = render(<SlideToConfirm />);
		const { group, thumb } = parts(container);
		fireEvent.click(thumb, kb);
		expect(group.dataset.state).toBe("armed");
		act(() => {
			vi.advanceTimersByTime(3900);
		});
		expect(group.dataset.state).toBe("armed");
		act(() => {
			vi.advanceTimersByTime(200);
		});
		expect(group.dataset.state).toBe("idle");
	});

	it("Escape cancels an arm", () => {
		const { container } = render(<SlideToConfirm />);
		const { group, thumb, status } = parts(container);
		fireEvent.click(thumb, kb);
		fireEvent.keyDown(thumb, { key: "Escape" });
		expect(group.dataset.state).toBe("idle");
		expect(status.textContent).toBe("");
	});

	it("a drag past the threshold confirms; the click it ends with is not an activation", () => {
		const onConfirm = vi.fn();
		const { container } = render(<SlideToConfirm onConfirm={onConfirm} />);
		const { group, thumb } = parts(container);
		fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 10, button: 0 });
		fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 150 });
		expect(group.dataset.state).toBe("dragging");
		fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 400 });
		fireEvent.pointerUp(thumb, { pointerId: 1, clientX: 400 });
		fireEvent.click(thumb, { detail: 1 });
		expect(group.dataset.state).toBe("confirmed");
		expect(onConfirm).toHaveBeenCalledTimes(1);
	});

	it("a drag released early returns (reduced motion: the thumb jumps back)", () => {
		const { container } = render(<SlideToConfirm />);
		const { group, thumb } = parts(container);
		fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 10, button: 0 });
		fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 110 });
		expect(thumb.style.transform).toContain("translate3d(100px");
		fireEvent.pointerUp(thumb, { pointerId: 1, clientX: 110 });
		expect(group.dataset.state).toBe("idle");
		expect(thumb.style.transform).toBe("");
	});

	it("flips the drag direction in right-to-left", () => {
		const { container } = render(<SlideToConfirm />);
		const { group, thumb } = parts(container);
		group.style.direction = "rtl";
		fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 300, button: 0 });
		fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 240 });
		expect(thumb.style.transform).toContain("translate3d(-60px");
	});

	it("Escape cancels a drag", () => {
		const { container } = render(<SlideToConfirm />);
		const { group, thumb } = parts(container);
		fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 0, button: 0 });
		fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 100 });
		fireEvent.keyDown(thumb, { key: "Escape" });
		expect(group.dataset.state).toBe("idle");
		fireEvent.pointerUp(thumb, { pointerId: 1, clientX: 400 });
		expect(group.dataset.state).toBe("idle");
	});

	it("renders the hidden input only once confirmed and reset() clears it", () => {
		const handle = createRef<SlideToConfirmHandle>();
		const { container } = render(<SlideToConfirm ref={handle} name="ok" value="yes" />);
		const { group, thumb } = parts(container);
		expect(handle.current!.element).toBe(group);
		expect(group.querySelector("input")).toBeNull();
		fireEvent.click(thumb, kb);
		expect(group.querySelector("input")).toBeNull();
		fireEvent.click(thumb, kb);
		const input = group.querySelector<HTMLInputElement>("input[type=hidden]")!;
		expect(input.name).toBe("ok");
		expect(input.value).toBe("yes");
		act(() => handle.current!.reset());
		expect(group.querySelector("input")).toBeNull();
		expect(group.dataset.state).toBe("idle");
	});

	it("submits its form once confirmed, after the hidden input rendered", () => {
		const form = document.createElement("form");
		document.body.appendChild(form);
		let fieldSeen: string | null = null;
		form.requestSubmit = vi.fn(() => {
			fieldSeen = form.querySelector<HTMLInputElement>("input[name=go]")?.value ?? null;
		});
		const { container } = render(<SlideToConfirm submitOnConfirm name="go" />, {
			container: form,
		});
		const { thumb } = parts(container);
		fireEvent.click(thumb, kb);
		fireEvent.click(thumb, kb);
		expect(form.requestSubmit).toHaveBeenCalledTimes(1);
		expect(fieldSeen).toBe("on");
		form.remove();
	});

	it("a double click or a held Enter is one activation, never arm and confirm", () => {
		const onConfirm = vi.fn();
		const { container } = render(<SlideToConfirm onConfirm={onConfirm} />);
		const { group, thumb } = parts(container);
		fireEvent.click(thumb, { detail: 1 });
		fireEvent.click(thumb, { detail: 2 });
		expect(group.dataset.state).toBe("armed");
		expect(onConfirm).not.toHaveBeenCalled();
		// The auto-repeat of a held Enter is cancelled, so it synthesises no click.
		expect(fireEvent.keyDown(thumb, { key: "Enter", repeat: true })).toBe(false);
		expect(fireEvent.keyDown(thumb, { key: "Enter" })).toBe(true);
	});

	it("stays armed while the thumb has focus; the timer runs once focus leaves", () => {
		vi.useFakeTimers();
		const { container } = render(<SlideToConfirm />);
		const { group, thumb } = parts(container);
		act(() => thumb.focus());
		fireEvent.click(thumb, kb);
		act(() => {
			vi.advanceTimersByTime(20000);
		});
		expect(group.dataset.state).toBe("armed");
		act(() => thumb.blur());
		act(() => {
			vi.advanceTimersByTime(3900);
		});
		expect(group.dataset.state).toBe("armed");
		act(() => {
			vi.advanceTimersByTime(200);
		});
		expect(group.dataset.state).toBe("idle");
	});

	it("with submitOnConfirm, an invalid form blocks the confirmation", () => {
		const form = document.createElement("form");
		const field = document.createElement("input");
		field.required = true;
		form.appendChild(field);
		const host = document.createElement("div");
		form.appendChild(host);
		document.body.appendChild(form);
		form.requestSubmit = vi.fn();
		const onConfirm = vi.fn();
		const { container } = render(
			<SlideToConfirm submitOnConfirm name="go" onConfirm={onConfirm} />,
			{ container: host }
		);
		const { group, thumb, status } = parts(container);
		fireEvent.click(thumb, kb);
		fireEvent.click(thumb, kb);
		expect(group.dataset.state).toBe("idle");
		expect(status.textContent).toBe("");
		expect(onConfirm).not.toHaveBeenCalled();
		expect(group.querySelector("input[type=hidden]")).toBeNull();
		// A drag to the end is blocked the same way.
		fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 0, button: 0 });
		fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 400 });
		fireEvent.pointerUp(thumb, { pointerId: 1, clientX: 400 });
		expect(group.dataset.state).toBe("idle");
		// Once the form is valid, it confirms and submits.
		field.value = "ok";
		fireEvent.click(thumb, kb);
		fireEvent.click(thumb, kb);
		expect(group.dataset.state).toBe("confirmed");
		expect(onConfirm).toHaveBeenCalledTimes(1);
		expect(form.requestSubmit).toHaveBeenCalledTimes(1);
		form.remove();
	});

	it("a native form reset clears the confirmation and its hidden input", () => {
		const form = document.createElement("form");
		document.body.appendChild(form);
		const { container } = render(<SlideToConfirm name="delete" value="project-42" />, {
			container: form,
		});
		const { group, thumb } = parts(container);
		fireEvent.click(thumb, kb);
		fireEvent.click(thumb, kb);
		expect(new FormData(form).get("delete")).toBe("project-42");
		act(() => form.reset());
		expect(group.dataset.state).toBe("idle");
		expect(new FormData(form).get("delete")).toBeNull();
		form.remove();
	});

	it("puts the lens back on the thumb when the writing direction changes", async () => {
		const { container } = render(<SlideToConfirm />);
		const { group } = parts(container);
		const lens = shapes[1]!;
		lens.update.mockClear();
		container.setAttribute("dir", "rtl");
		group.style.direction = "rtl";
		await vi.waitFor(() =>
			expect(lens.update).toHaveBeenCalledWith({
				rect: { x: 320 - 4 - 48, y: 4, width: 48, height: 48 },
			})
		);
	});

	it("does nothing while disabled", () => {
		const { container } = render(<SlideToConfirm disabled />);
		const { group, thumb } = parts(container);
		expect(thumb.disabled).toBe(true);
		expect(group.getAttribute("aria-disabled")).toBe("true");
		fireEvent.click(thumb, kb);
		expect(group.dataset.state).toBe("idle");
	});

	it("attaches one view: a track body and a thumb lens the wrapper lights itself", () => {
		const { container } = render(<SlideToConfirm glow="green" />);
		const { group, thumb } = parts(container);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(group);
		expect(opts).not.toHaveProperty("inner");
		expect(view.addShape).toHaveBeenCalledTimes(2);
		expect(view.addShape.mock.calls[0]![1]).toMatchObject({ kind: "body", press: false });
		expect(view.addShape.mock.calls[1]![0]).toBe(group.querySelector("canvas"));
		expect(view.addShape.mock.calls[1]![1]).toMatchObject({ kind: "lens", glow: "green" });
		fireEvent.click(thumb, kb);
		expect(shapes[1]!.press).toHaveBeenCalled();
		fireEvent.keyDown(thumb, { key: "Escape" });
		expect(shapes[1]!.release).toHaveBeenCalled();
	});

	it("passes backdrop and glow changes on without rebuilding the view", () => {
		const { rerender } = render(<SlideToConfirm />);
		view.update.mockClear();
		const img = document.createElement("img");
		rerender(<SlideToConfirm backdrop={img} glow="amber" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ backdrop: img }));
		expect(shapes[1]!.update).toHaveBeenLastCalledWith({ glow: "amber" });
	});

	it("detaches on unmount and keeps the CSS glass without the engine", () => {
		const { unmount } = render(<SlideToConfirm />);
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
		attach.mockImplementation(() => null);
		const { container } = render(<SlideToConfirm />);
		expect(container.querySelector("[role=group]")!.hasAttribute("data-glass")).toBe(false);
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<SlideToConfirm />
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(attach.mock.calls.length).toBe(view.detach.mock.calls.length);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(<SlideToConfirm tone={"auto"} label="Slide to pay" />);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SlideToConfirm tone={"day"} label="Slide to pay" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<SlideToConfirm tone={"night"} label="Slide to pay" />);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
