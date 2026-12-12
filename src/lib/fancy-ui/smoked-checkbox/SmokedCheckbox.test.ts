import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedCheckbox from "./SmokedCheckbox.svelte";
import FieldHarness from "./SmokedCheckboxFieldHarness.test.svelte";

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

const text = createRawSnippet(() => ({ render: () => "<span>Remember me</span>" }));

function input(container: HTMLElement): HTMLInputElement {
	return container.querySelector("input")!;
}

function host(container: HTMLElement): HTMLElement {
	return container.querySelector("[data-glass-host]")!;
}

describe("SmokedCheckbox", () => {
	beforeEach(reset);
	afterEach(() => cleanup());

	it("is a native checkbox in a label, over a decorative canvas, with a real SVG mark", () => {
		const { getByRole, container } = render(SmokedCheckbox, { props: { children: text } });
		const box = getByRole("checkbox", { name: "Remember me" }) as HTMLInputElement;
		expect(host(container).contains(box)).toBe(true);
		const canvas = host(container).querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		const svg = host(container).querySelector("svg")!;
		expect(svg.getAttribute("aria-hidden")).toBe("true");
		expect(svg.querySelectorAll("path")).toHaveLength(2);
		expect(host(container).getAttribute("data-state")).toBe("unchecked");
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

	it("toggles, updates the binding and lights the cap while checked", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(SmokedCheckbox, { props: { label: "A", onCheckedChange } });
		const cap = shapes[0]!;
		await fireEvent.click(input(container));
		expect(onCheckedChange).toHaveBeenCalledWith(true);
		expect(host(container).getAttribute("data-state")).toBe("checked");
		expect(cap.press).toHaveBeenCalled();
		await fireEvent.click(input(container));
		expect(host(container).getAttribute("data-state")).toBe("unchecked");
		expect(cap.release).toHaveBeenCalled();
	});

	it("swells the cap while pressed and settles it on release", async () => {
		const { container } = render(SmokedCheckbox, { props: { label: "A" } });
		const cap = shapes[0]!;
		const label = container.querySelector("label")!;
		await fireEvent.pointerDown(label, { button: 0 });
		expect(cap.hover).toHaveBeenLastCalledWith(true);
		await fireEvent.pointerUp(label);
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
		const el = input(container);
		expect(el.indeterminate).toBe(true);
		expect(el.getAttribute("aria-checked")).toBe("mixed");
		expect(host(container).getAttribute("data-state")).toBe("indeterminate");
		expect(shapes[0]!.press).toHaveBeenCalled();
		await fireEvent.click(el);
		expect(el.indeterminate).toBe(false);
		expect(host(container).getAttribute("data-state")).toBe("checked");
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
		await fireEvent.pointerDown(container.querySelector("label")!, { button: 0 });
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
		const { container } = render(FieldHarness, { props: { context } });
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
		expect(attach).toHaveBeenCalledTimes(1);
		expect(shapes[0]!.update).toHaveBeenLastCalledWith({ glow: "amber" });
	});
});
