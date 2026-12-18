import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SlideToConfirm from "./SlideToConfirm.svelte";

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

	it("is a labelled group holding a real button and a status region", () => {
		const { container } = render(SlideToConfirm, { props: { label: "Slide to pay" } });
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

	it("arms on the first activation and announces it, confirms on the second", async () => {
		const onConfirm = vi.fn();
		const { container } = render(SlideToConfirm, {
			props: { onConfirm, armedLabel: "Again to pay", confirmLabel: "Paid" },
		});
		const { group, thumb, status } = parts(container);
		await fireEvent.click(thumb, { detail: 0 });
		expect(group.dataset.state).toBe("armed");
		expect(status.textContent).toBe("Again to pay");
		expect(thumb.getAttribute("aria-label")).toBe("Again to pay");
		expect(onConfirm).not.toHaveBeenCalled();
		await fireEvent.click(thumb, { detail: 0 });
		expect(group.dataset.state).toBe("confirmed");
		expect(status.textContent).toBe("Paid");
		expect(onConfirm).toHaveBeenCalledTimes(1);
		expect(group.getAttribute("aria-disabled")).toBe("true");
		expect(thumb.getAttribute("aria-disabled")).toBe("true");
		// further activations do nothing
		await fireEvent.click(thumb, { detail: 0 });
		expect(onConfirm).toHaveBeenCalledTimes(1);
	});

	it("disarms by itself after about four seconds", async () => {
		vi.useFakeTimers();
		const { container } = render(SlideToConfirm);
		const { group, thumb } = parts(container);
		await fireEvent.click(thumb, { detail: 0 });
		expect(group.dataset.state).toBe("armed");
		vi.advanceTimersByTime(3900);
		flushSync();
		expect(group.dataset.state).toBe("armed");
		vi.advanceTimersByTime(200);
		flushSync();
		expect(group.dataset.state).toBe("idle");
	});

	it("Escape cancels an arm", async () => {
		const { container } = render(SlideToConfirm);
		const { group, thumb, status } = parts(container);
		await fireEvent.click(thumb, { detail: 0 });
		await fireEvent.keyDown(thumb, { key: "Escape" });
		expect(group.dataset.state).toBe("idle");
		expect(status.textContent).toBe("");
	});

	it("a drag past the threshold confirms; the click it ends with is not an activation", async () => {
		const onConfirm = vi.fn();
		const { container } = render(SlideToConfirm, { props: { onConfirm } });
		const { group, thumb } = parts(container);
		await fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 10, button: 0 });
		await fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 150 });
		expect(group.dataset.state).toBe("dragging");
		await fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 400 });
		await fireEvent.pointerUp(thumb, { pointerId: 1, clientX: 400 });
		await fireEvent.click(thumb, { detail: 1 });
		expect(group.dataset.state).toBe("confirmed");
		expect(onConfirm).toHaveBeenCalledTimes(1);
	});

	it("a drag released early returns (reduced motion: the thumb jumps back)", async () => {
		const { container } = render(SlideToConfirm);
		const { group, thumb } = parts(container);
		await fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 10, button: 0 });
		await fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 110 });
		expect(thumb.style.transform).toContain("translate3d(100px");
		await fireEvent.pointerUp(thumb, { pointerId: 1, clientX: 110 });
		expect(group.dataset.state).toBe("idle");
		expect(thumb.style.transform).toBe("");
	});

	it("flips the drag direction in right-to-left", async () => {
		const { container } = render(SlideToConfirm);
		const { group, thumb } = parts(container);
		group.style.direction = "rtl";
		await fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 300, button: 0 });
		await fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 240 });
		expect(thumb.style.transform).toContain("translate3d(-60px");
	});

	it("Escape cancels a drag", async () => {
		const { container } = render(SlideToConfirm);
		const { group, thumb } = parts(container);
		await fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 0, button: 0 });
		await fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 100 });
		await fireEvent.keyDown(thumb, { key: "Escape" });
		expect(group.dataset.state).toBe("idle");
		await fireEvent.pointerUp(thumb, { pointerId: 1, clientX: 400 });
		expect(group.dataset.state).toBe("idle");
	});

	it("renders the hidden input only once confirmed and reset() clears it", async () => {
		const { container, component } = render(SlideToConfirm, {
			props: { name: "ok", value: "yes" },
		});
		const { group, thumb } = parts(container);
		expect(group.querySelector("input")).toBeNull();
		await fireEvent.click(thumb, { detail: 0 });
		expect(group.querySelector("input")).toBeNull();
		await fireEvent.click(thumb, { detail: 0 });
		const input = group.querySelector<HTMLInputElement>("input[type=hidden]")!;
		expect(input.name).toBe("ok");
		expect(input.value).toBe("yes");
		component.reset();
		flushSync();
		expect(group.querySelector("input")).toBeNull();
		expect(group.dataset.state).toBe("idle");
	});

	it("submits its form once confirmed when asked", async () => {
		const form = document.createElement("form");
		document.body.appendChild(form);
		const submit = vi.fn((e: Event) => e.preventDefault());
		form.addEventListener("submit", submit);
		form.requestSubmit = vi.fn();
		const { container } = render(SlideToConfirm, {
			target: form,
			props: { submitOnConfirm: true, name: "go" },
		});
		const { thumb } = parts(container);
		await fireEvent.click(thumb, { detail: 0 });
		await fireEvent.click(thumb, { detail: 0 });
		await vi.waitFor(() => expect(form.requestSubmit).toHaveBeenCalled());
		form.remove();
	});

	it("a double click or a held Enter is one activation, never arm and confirm", async () => {
		const onConfirm = vi.fn();
		const { container } = render(SlideToConfirm, { props: { onConfirm } });
		const { group, thumb } = parts(container);
		await fireEvent.click(thumb, { detail: 1 });
		await fireEvent.click(thumb, { detail: 2 });
		expect(group.dataset.state).toBe("armed");
		expect(onConfirm).not.toHaveBeenCalled();
		// The auto-repeat of a held Enter is cancelled, so it synthesises no click.
		expect(await fireEvent.keyDown(thumb, { key: "Enter", repeat: true })).toBe(false);
		expect(await fireEvent.keyDown(thumb, { key: "Enter" })).toBe(true);
	});

	it("stays armed while the thumb has focus; the timer runs once focus leaves", async () => {
		vi.useFakeTimers();
		const { container } = render(SlideToConfirm);
		const { group, thumb } = parts(container);
		thumb.focus();
		await fireEvent.click(thumb, { detail: 0 });
		vi.advanceTimersByTime(20000);
		flushSync();
		expect(group.dataset.state).toBe("armed");
		thumb.blur();
		vi.advanceTimersByTime(3900);
		flushSync();
		expect(group.dataset.state).toBe("armed");
		vi.advanceTimersByTime(200);
		flushSync();
		expect(group.dataset.state).toBe("idle");
	});

	it("with submitOnConfirm, an invalid form blocks the confirmation", async () => {
		const form = document.createElement("form");
		const field = document.createElement("input");
		field.required = true;
		form.appendChild(field);
		document.body.appendChild(form);
		form.requestSubmit = vi.fn();
		const onConfirm = vi.fn();
		const { container } = render(SlideToConfirm, {
			target: form,
			props: { submitOnConfirm: true, name: "go", onConfirm },
		});
		const { group, thumb, status } = parts(container);
		await fireEvent.click(thumb, { detail: 0 });
		await fireEvent.click(thumb, { detail: 0 });
		expect(group.dataset.state).toBe("idle");
		expect(status.textContent).toBe("");
		expect(onConfirm).not.toHaveBeenCalled();
		expect(group.querySelector("input[type=hidden]")).toBeNull();
		// A drag to the end is blocked the same way.
		await fireEvent.pointerDown(thumb, { pointerId: 1, clientX: 0, button: 0 });
		await fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 400 });
		await fireEvent.pointerUp(thumb, { pointerId: 1, clientX: 400 });
		expect(group.dataset.state).toBe("idle");
		// Once the form is valid, it confirms and submits.
		field.value = "ok";
		await fireEvent.click(thumb, { detail: 0 });
		await fireEvent.click(thumb, { detail: 0 });
		expect(group.dataset.state).toBe("confirmed");
		expect(onConfirm).toHaveBeenCalledTimes(1);
		await vi.waitFor(() => expect(form.requestSubmit).toHaveBeenCalled());
		form.remove();
	});

	it("a native form reset clears the confirmation and its hidden input", async () => {
		const form = document.createElement("form");
		document.body.appendChild(form);
		const { container } = render(SlideToConfirm, {
			target: form,
			props: { name: "delete", value: "project-42" },
		});
		const { group, thumb } = parts(container);
		await fireEvent.click(thumb, { detail: 0 });
		await fireEvent.click(thumb, { detail: 0 });
		expect(new FormData(form).get("delete")).toBe("project-42");
		form.reset();
		flushSync();
		expect(group.dataset.state).toBe("idle");
		expect(new FormData(form).get("delete")).toBeNull();
		form.remove();
	});

	it("puts the lens back on the thumb when the writing direction changes", async () => {
		const { container } = render(SlideToConfirm);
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

	it("does nothing while disabled", async () => {
		const { container } = render(SlideToConfirm, { props: { disabled: true } });
		const { group, thumb } = parts(container);
		expect(thumb.disabled).toBe(true);
		expect(group.getAttribute("aria-disabled")).toBe("true");
		await fireEvent.click(thumb, { detail: 0 });
		expect(group.dataset.state).toBe("idle");
	});

	it("attaches one view: a track body and a thumb lens the wrapper lights itself", async () => {
		const { container } = render(SlideToConfirm, { props: { glow: "green" } });
		const { group, thumb } = parts(container);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(group);
		expect(view.addShape).toHaveBeenCalledTimes(2);
		expect(view.addShape.mock.calls[0]![1]).toMatchObject({ kind: "body", press: false });
		expect(view.addShape.mock.calls[1]![0]).toBe(group.querySelector("canvas"));
		expect(view.addShape.mock.calls[1]![1]).toMatchObject({ kind: "lens", glow: "green" });
		await fireEvent.click(thumb, { detail: 0 });
		expect(shapes[1]!.press).toHaveBeenCalled();
		await fireEvent.keyDown(thumb, { key: "Escape" });
		expect(shapes[1]!.release).toHaveBeenCalled();
	});

	it("detaches on unmount and keeps the CSS glass without the engine", () => {
		const { unmount } = render(SlideToConfirm);
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
		attach.mockImplementation(() => null);
		const { container } = render(SlideToConfirm);
		expect(container.querySelector("[role=group]")!.hasAttribute("data-glass")).toBe(false);
	});
});

describe("SlideToConfirm tone", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.update.mockClear();
	});

	afterEach(() => cleanup());

	it("passes the tone to the engine and the fixed tone to the host", async () => {
		const { container, rerender } = render(SlideToConfirm, { props: { label: "Slide to pay" } });
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ label: "Slide to pay", tone: "day" });
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		await rerender({ label: "Slide to pay", tone: "night" });
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
