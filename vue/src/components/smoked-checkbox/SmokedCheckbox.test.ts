import { cleanup, fireEvent, render } from "@testing-library/vue";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedCheckbox from "./SmokedCheckbox.vue";
import { FIELD_KEY, type FieldContext } from "../../internals/field.js";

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
 * jsdom has no `PointerEvent`: a `MouseEvent` carries the same `button` the handlers read.
 */
function pointer(target: EventTarget, type: string, init: MouseEventInit = {}): void {
	target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...init }));
}

function input(container: Element): HTMLInputElement {
	return container.querySelector("input")!;
}

function host(container: Element): HTMLElement {
	return container.querySelector("[data-glass-host]")!;
}

describe("SmokedCheckbox", () => {
	beforeEach(reset);
	afterEach(() => cleanup());

	it("is a native checkbox in a label, over a decorative canvas, with a real SVG mark", () => {
		const { getByRole, container } = render(SmokedCheckbox, {
			slots: { default: "<span>Remember me</span>" },
		});
		const box = getByRole("checkbox", { name: "Remember me" }) as HTMLInputElement;
		expect(host(container).contains(box)).toBe(true);
		const canvas = host(container).querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		const svg = host(container).querySelector("svg")!;
		expect(svg.getAttribute("aria-hidden")).toBe("true");
		expect(svg.querySelectorAll("path")).toHaveLength(2);
		expect(host(container).getAttribute("data-state")).toBe("unchecked");
	});

	it("puts the decorative canvas and the mark in server markup", async () => {
		const html = await renderToString(
			createSSRApp(SmokedCheckbox, { checked: true, label: "Terms" })
		);
		expect(html).toContain('type="checkbox"');
		expect(html).toContain('aria-checked="true"');
		expect(html).toContain('data-state="checked"');
		expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(html).toContain("fancy-smoked-checkbox-check");
		expect(html).not.toContain('data-glass="on"');
		expect(await renderToString(createSSRApp(SmokedCheckbox))).toBe(
			await renderToString(createSSRApp(SmokedCheckbox))
		);
	});

	it("attaches one view with one body shape, the cap, anchored on the canvas", () => {
		const { container } = render(SmokedCheckbox, { props: { glow: "green", label: "A" } });
		const canvas = host(container).querySelector("canvas")!;
		expect(attach).toHaveBeenCalledTimes(1);
		expect(attach.mock.calls[0]![0]).toMatchObject({ host: host(container), canvas });
		expect(view.addShape).toHaveBeenCalledTimes(1);
		expect(view.addShape).toHaveBeenCalledWith(
			canvas,
			expect.objectContaining({
				kind: "body",
				glow: "green",
				rect: { x: 0, y: 0, width: 22, height: 22 },
			})
		);
	});

	it("toggles, updates the model and lights the cap while checked", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(SmokedCheckbox, { props: { label: "A", onCheckedChange } });
		const cap = shapes[0]!;
		await fireEvent.click(input(container));
		await nextTick();
		expect(onCheckedChange).toHaveBeenCalledWith(true);
		expect(host(container).getAttribute("data-state")).toBe("checked");
		expect(cap.press).toHaveBeenCalled();
		await fireEvent.click(input(container));
		await nextTick();
		expect(host(container).getAttribute("data-state")).toBe("unchecked");
		expect(cap.release).toHaveBeenCalled();
	});

	it("swells the cap while pressed and settles it on release", async () => {
		const { container } = render(SmokedCheckbox, { props: { label: "A" } });
		const cap = shapes[0]!;
		const label = container.querySelector("label")!;
		pointer(label, "pointerdown", { button: 0 });
		expect(cap.hover).toHaveBeenLastCalledWith(true);
		pointer(label, "pointerup");
		expect(cap.hover).toHaveBeenLastCalledWith(false);
		await fireEvent.keyDown(input(container), { key: " " });
		expect(cap.hover).toHaveBeenLastCalledWith(true);
		await fireEvent.keyUp(input(container), { key: " " });
		expect(cap.hover).toHaveBeenLastCalledWith(false);
	});

	it("shows the mixed state, and any change clears it", async () => {
		const { container } = render(SmokedCheckbox, {
			props: { label: "A", indeterminate: true },
		});
		await nextTick();
		const el = input(container);
		expect(el.indeterminate).toBe(true);
		expect(el.getAttribute("aria-checked")).toBe("mixed");
		expect(host(container).getAttribute("data-state")).toBe("indeterminate");
		expect(shapes[0]!.press).toHaveBeenCalled();
		await fireEvent.click(el);
		await nextTick();
		expect(el.indeterminate).toBe(false);
		expect(host(container).getAttribute("data-state")).toBe("checked");
	});

	it("follows a form reset back to the authored state", async () => {
		const form = document.body.appendChild(document.createElement("form"));
		const onCheckedChange = vi.fn();
		const { container } = render(SmokedCheckbox, {
			container: form,
			props: { label: "A", name: "terms", value: "yes", indeterminate: true, onCheckedChange },
		});
		await nextTick();
		const el = input(container);
		await fireEvent.click(el);
		await nextTick();
		expect(host(container).getAttribute("data-state")).toBe("checked");
		form.reset();
		await new Promise((r) => setTimeout(r, 0));
		await nextTick();
		expect(el.checked).toBe(false);
		expect(new FormData(form).get("terms")).toBeNull();
		expect(el.indeterminate).toBe(true);
		expect(el.getAttribute("aria-checked")).toBe("mixed");
		expect(onCheckedChange).toHaveBeenLastCalledWith(false);
		await fireEvent.click(el);
		await nextTick();
		expect(el.checked).toBe(true);
		expect(host(container).getAttribute("data-state")).toBe("checked");
		form.remove();
	});

	it("resets to a box authored as checked", async () => {
		const form = document.body.appendChild(document.createElement("form"));
		const { container } = render(SmokedCheckbox, {
			container: form,
			props: { label: "A", checked: true },
		});
		const el = input(container);
		expect(el.defaultChecked).toBe(true);
		await fireEvent.click(el);
		await nextTick();
		form.reset();
		await new Promise((r) => setTimeout(r, 0));
		await nextTick();
		expect(el.checked).toBe(true);
		expect(host(container).getAttribute("data-state")).toBe("checked");
		form.remove();
	});

	it("marks itself invalid", () => {
		const { container } = render(SmokedCheckbox, { props: { label: "A", invalid: true } });
		expect(input(container).getAttribute("aria-invalid")).toBe("true");
		expect(host(container).hasAttribute("data-invalid")).toBe(true);
	});

	it("refuses a synthetic change while disabled", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(SmokedCheckbox, {
			props: { label: "A", disabled: true, onCheckedChange },
		});
		const el = input(container);
		el.checked = true;
		await fireEvent.change(el);
		expect(el.checked).toBe(false);
		expect(onCheckedChange).not.toHaveBeenCalled();
		pointer(container.querySelector("label")!, "pointerdown", { button: 0 });
		expect(shapes[0]!.hover).not.toHaveBeenCalledWith(true);
	});

	it("submits its value through FormData when checked and named", () => {
		const { container } = render(SmokedCheckbox, {
			props: { checked: true, name: "terms", value: "accepted", label: "Terms" },
		});
		const form = document.createElement("form");
		form.appendChild(container.querySelector("label")!);
		expect(new FormData(form).get("terms")).toBe("accepted");
	});

	it("takes id, required, disabled and invalid from a surrounding FormField", () => {
		const { container } = render(SmokedCheckbox, {
			props: { id: "own-id", disabled: false, label: "Field" },
			global: { provide: { [FIELD_KEY as symbol]: context } },
		});
		const el = input(container);
		expect(el.id).toBe("ctx-id");
		expect(el.required).toBe(true);
		expect(el.disabled).toBe(true);
		expect(el.getAttribute("aria-invalid")).toBe("true");
		expect(el.getAttribute("aria-describedby")).toBe("ctx-help");
	});

	it("keeps the CSS glass when the engine cannot start, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(SmokedCheckbox, { props: { label: "A" } });
		expect(host(a.container).hasAttribute("data-glass")).toBe(false);
		cleanup();
		attach.mockImplementation(() => view);
		const b = render(SmokedCheckbox, { props: { label: "A" } });
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("passes reduced motion to the engine and forwards prop changes without re-attaching", async () => {
		const { rerender } = render(SmokedCheckbox, { props: { label: "A" } });
		expect(attach.mock.calls[0]![0]).toMatchObject({ reducedMotion: true });
		await rerender({ glow: "amber" });
		await nextTick();
		expect(attach).toHaveBeenCalledTimes(1);
		expect(shapes[0]!.update).toHaveBeenLastCalledWith({ glow: "amber" });
	});

	it("forwards tone to the engine and keeps a fixed tone on the host", async () => {
		const { container, rerender } = render(SmokedCheckbox, { props: {} });
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.tone).toBe("auto");
		const host = container.querySelector("[data-glass-host]")!;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
