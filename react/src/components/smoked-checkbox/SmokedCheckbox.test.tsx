import { StrictMode, useState } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedCheckbox } from "./SmokedCheckbox.js";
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

function host(container: HTMLElement): HTMLElement {
	return container.querySelector("[data-glass-host]")!;
}

describe("SmokedCheckbox", () => {
	beforeEach(reset);
	afterEach(cleanup);

	it("renders the canvas and the mark in SSR markup, before any effect", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<SmokedCheckbox checked label="Terms" />);
		expect(html).toContain('type="checkbox"');
		expect(html).toContain('aria-checked="true"');
		expect(html).toContain('data-state="checked"');
		expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(html).toContain("fancy-smoked-checkbox-check");
		expect(html).not.toContain('data-glass="on"');
		expect(renderToString(<SmokedCheckbox />)).toBe(renderToString(<SmokedCheckbox />));
	});

	it("is a native checkbox in a label, over a decorative canvas, with a real SVG mark", () => {
		const { getByRole, container } = render(<SmokedCheckbox>Remember me</SmokedCheckbox>);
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
		const { container } = render(<SmokedCheckbox glow="green" label="A" />);
		const canvas = host(container).querySelector("canvas")!;
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(host(container));
		expect(opts.canvas).toBe(canvas);
		expect(view.addShape).toHaveBeenCalledTimes(1);
		const [target, spec] = view.addShape.mock.calls[0] as unknown as [
			Element,
			Record<string, unknown>,
		];
		// Compared piecewise: a deep equality over a React-owned canvas is very slow.
		expect(target).toBe(canvas);
		expect(spec).toMatchObject({
			kind: "body",
			glow: "green",
			rect: { x: 0, y: 0, width: 22, height: 22 },
		});
	});

	it("toggles, calls onCheckedChange and lights the cap while checked", () => {
		const onCheckedChange = vi.fn();
		const { container } = render(<SmokedCheckbox label="A" onCheckedChange={onCheckedChange} />);
		const cap = shapes[0]!;
		fireEvent.click(input(container));
		expect(onCheckedChange).toHaveBeenCalledWith(true);
		expect(host(container).getAttribute("data-state")).toBe("checked");
		expect(cap.press).toHaveBeenCalled();
		fireEvent.click(input(container));
		expect(host(container).getAttribute("data-state")).toBe("unchecked");
		expect(cap.release).toHaveBeenCalled();
	});

	it("swells the cap while pressed and settles it on release", () => {
		const { container } = render(<SmokedCheckbox label="A" />);
		const cap = shapes[0]!;
		const label = container.querySelector("label")!;
		pointer(label, "pointerdown");
		expect(cap.hover).toHaveBeenLastCalledWith(true);
		pointer(label, "pointerup");
		expect(cap.hover).toHaveBeenLastCalledWith(false);
		fireEvent.keyDown(input(container), { key: " " });
		expect(cap.hover).toHaveBeenLastCalledWith(true);
		fireEvent.keyUp(input(container), { key: " " });
		expect(cap.hover).toHaveBeenLastCalledWith(false);
	});

	it("shows the mixed state, and any change clears it", () => {
		const { container } = render(<SmokedCheckbox label="A" indeterminate />);
		const el = input(container);
		expect(el.indeterminate).toBe(true);
		expect(el.getAttribute("aria-checked")).toBe("mixed");
		expect(host(container).getAttribute("data-state")).toBe("indeterminate");
		expect(shapes[0]!.press).toHaveBeenCalled();
		fireEvent.click(el);
		expect(el.indeterminate).toBe(false);
		expect(host(container).getAttribute("data-state")).toBe("checked");
	});

	it("follows a form reset back to the authored state", async () => {
		const onCheckedChange = vi.fn();
		const { container } = render(
			<form>
				<SmokedCheckbox
					label="A"
					name="terms"
					value="yes"
					indeterminate
					onCheckedChange={onCheckedChange}
				/>
			</form>
		);
		const form = container.querySelector("form")!;
		const el = input(container);
		fireEvent.click(el);
		expect(host(container).getAttribute("data-state")).toBe("checked");
		await act(async () => {
			form.reset();
			await new Promise((r) => setTimeout(r, 0));
		});
		expect(el.checked).toBe(false);
		expect(new FormData(form).get("terms")).toBeNull();
		expect(el.indeterminate).toBe(true);
		expect(el.getAttribute("aria-checked")).toBe("mixed");
		expect(onCheckedChange).toHaveBeenLastCalledWith(false);
		fireEvent.click(el);
		expect(el.checked).toBe(true);
		expect(host(container).getAttribute("data-state")).toBe("checked");
	});

	it("resets to a box authored as checked", async () => {
		const { container } = render(
			<form>
				<SmokedCheckbox label="A" defaultChecked />
			</form>
		);
		const el = input(container);
		expect(el.defaultChecked).toBe(true);
		fireEvent.click(el);
		await act(async () => {
			container.querySelector("form")!.reset();
			await new Promise((r) => setTimeout(r, 0));
		});
		expect(el.checked).toBe(true);
		expect(host(container).getAttribute("data-state")).toBe("checked");
	});

	it("marks itself invalid", () => {
		const { container } = render(<SmokedCheckbox label="A" invalid />);
		expect(input(container).getAttribute("aria-invalid")).toBe("true");
		expect(host(container).hasAttribute("data-invalid")).toBe(true);
	});

	it("refuses a synthetic change while disabled", () => {
		const onCheckedChange = vi.fn();
		const { container } = render(
			<SmokedCheckbox label="A" disabled onCheckedChange={onCheckedChange} />
		);
		const el = input(container);
		el.checked = true;
		fireEvent.click(el);
		expect(el.checked).toBe(false);
		expect(onCheckedChange).not.toHaveBeenCalled();
		pointer(container.querySelector("label")!, "pointerdown");
		expect(shapes[0]!.hover).not.toHaveBeenCalledWith(true);
	});

	it("submits its value through FormData when checked and named", () => {
		const { container } = render(
			<form>
				<SmokedCheckbox defaultChecked name="terms" value="accepted" label="Terms" />
			</form>
		);
		expect(new FormData(container.querySelector("form")!).get("terms")).toBe("accepted");
	});

	it("takes id, required, disabled and invalid from a surrounding FormField", () => {
		const { container } = render(
			<FieldProvider value={context}>
				<SmokedCheckbox id="own-id" required={false} disabled={false} label="A" />
			</FieldProvider>
		);
		const el = input(container);
		expect(el.id).toBe("ctx-id");
		expect(el.required).toBe(true);
		expect(el.disabled).toBe(true);
		expect(el.getAttribute("aria-invalid")).toBe("true");
		expect(el.getAttribute("aria-describedby")).toBe("ctx-help");
	});

	it("keeps the CSS glass when the engine cannot start, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(<SmokedCheckbox label="A" />);
		expect(host(a.container).hasAttribute("data-glass")).toBe(false);
		cleanup();
		attach.mockImplementation(() => view);
		const b = render(<SmokedCheckbox label="A" />);
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("passes reduced motion to the engine and forwards prop changes without re-attaching", () => {
		const { rerender } = render(<SmokedCheckbox label="A" />);
		expect(attach.mock.calls[0]![0]).toMatchObject({ reducedMotion: true });
		rerender(<SmokedCheckbox label="A" glow="amber" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(shapes[0]!.update).toHaveBeenLastCalledWith({ glow: "amber" });
	});

	it("forwards the ref to the input", () => {
		let node: HTMLInputElement | null = null;
		const { container } = render(
			<SmokedCheckbox
				label="A"
				ref={(n) => {
					node = n;
				}}
			/>
		);
		expect(node).toBe(input(container));
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<SmokedCheckbox label="A" />
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(attach.mock.calls.length).toBe(view.detach.mock.calls.length);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(<SmokedCheckbox tone={"auto"} label="A" />);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SmokedCheckbox tone={"day"} label="A" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<SmokedCheckbox tone={"night"} label="A" />);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
