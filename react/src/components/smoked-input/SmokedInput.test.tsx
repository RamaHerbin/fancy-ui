import { StrictMode, createRef } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmokedInput } from "./SmokedInput.js";
import { FieldProvider, type FieldContext } from "../../internals/field.js";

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

function parts(container: HTMLElement) {
	const host = container.querySelector<HTMLElement>("[data-glass-host]")!;
	const input = host.querySelector("input")!;
	const clear = host.querySelector<HTMLButtonElement>("button")!;
	return { host, input, clear };
}

describe("SmokedInput", () => {
	beforeEach(() => {
		shapes = [];
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.addShape.mockClear();
		view.update.mockClear();
		view.detach.mockClear();
		setReducedMotion(false);
		vi.useRealTimers();
	});

	afterEach(cleanup);

	it("renders the field, the input and the decorative canvas in SSR markup", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(<SmokedInput defaultValue="x" label="Name" />);
		expect(html).toContain("data-glass-host");
		expect(html).toContain("data-glass-canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain('aria-label="Name"');
		expect(html).toContain('aria-label="Clear"');
		expect(html).not.toContain('data-glass="on"');
		expect(renderToString(<SmokedInput />)).toBe(renderToString(<SmokedInput />));
	});

	it("wraps a native input over a decorative canvas", () => {
		const { container } = render(
			<SmokedInput label="Email" type="email" name="email" placeholder="you@" />
		);
		const { host, input } = parts(container);
		const canvas = host.querySelector("canvas")!;
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(canvas.hasAttribute("data-glass-canvas")).toBe(true);
		expect(input.type).toBe("email");
		expect(input.name).toBe("email");
		expect(input.placeholder).toBe("you@");
		expect(input.getAttribute("aria-label")).toBe("Email");
		expect(attach).toHaveBeenCalledTimes(1);
		const options = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(options.host).toBe(host);
		expect(options.inner).toBeUndefined();
		expect(view.addShape).toHaveBeenCalledWith(
			null,
			expect.objectContaining({ kind: "body", press: false })
		);
	});

	it("passes native attributes to the input and never writes style on the host", () => {
		const { container } = render(
			<SmokedInput data-testid="field" maxLength={8} className="w-64" />
		);
		const { host, input } = parts(container);
		expect(input.dataset.testid).toBe("field");
		expect(input.maxLength).toBe(8);
		expect(host.className).toContain("w-64");
		expect(host.getAttribute("style")).toBeNull();
	});

	it("points ref at the input and reflects a controlled value", () => {
		const ref = createRef<HTMLInputElement>();
		const { container, rerender } = render(
			<SmokedInput ref={ref} value="a" onValueChange={() => {}} />
		);
		const { input } = parts(container);
		expect(ref.current).toBe(input);
		expect(input.value).toBe("a");
		rerender(<SmokedInput ref={ref} value="b" onValueChange={() => {}} />);
		expect(input.value).toBe("b");
	});

	it("shows the clear droplet only while there is something to clear", () => {
		const onValueChange = vi.fn();
		const { container } = render(<SmokedInput onValueChange={onValueChange} />);
		const { input, clear } = parts(container);
		expect(clear.hidden).toBe(true);
		expect(view.addShape).toHaveBeenCalledTimes(1);

		fireEvent.change(input, { target: { value: "hello" } });
		expect(onValueChange).toHaveBeenLastCalledWith("hello");
		expect(clear.hidden).toBe(false);
		expect(clear.getAttribute("aria-label")).toBe("Clear");
		expect(clear.type).toBe("button");
		// The droplet: a lens on the clear button, added at its seed then grown.
		expect(view.addShape).toHaveBeenCalledTimes(2);
		const [el, spec] = view.addShape.mock.calls[1]! as [
			Element,
			{ kind: string; rect: { height: number } },
		];
		expect(el).toBe(clear);
		expect(spec.kind).toBe("lens");
		expect(spec.rect.height).toBeLessThan(0);
		const grown = shapes[1]!.update.mock.calls.at(-1)![0] as { rect: { height: number } };
		expect(grown.rect.height).toBeGreaterThanOrEqual(0);
	});

	it("moves the droplet again when an ancestor changes the writing direction", async () => {
		const { container } = render(<SmokedInput defaultValue="abc" />);
		const drop = shapes[1]!;
		const before = drop.update.mock.calls.length;
		await act(async () => {
			container.setAttribute("dir", "rtl");
			await new Promise((r) => setTimeout(r));
		});
		expect(drop.update.mock.calls.length).toBeGreaterThan(before);
	});

	it("clears, refocuses the input and melts the droplet", () => {
		vi.useFakeTimers();
		const onValueChange = vi.fn();
		const { container } = render(<SmokedInput defaultValue="abc" onValueChange={onValueChange} />);
		const { input, clear } = parts(container);
		const drop = shapes[1]!;
		act(() => clear.click());
		expect(input.value).toBe("");
		expect(onValueChange).toHaveBeenLastCalledWith("");
		expect(document.activeElement).toBe(input);
		expect(clear.hidden).toBe(true);
		const melt = drop.update.mock.calls.at(-1)![0] as { rect: { height: number } };
		expect(melt.rect.height).toBeLessThan(0);
		expect(drop.remove).not.toHaveBeenCalled();
		act(() => {
			vi.advanceTimersByTime(400);
		});
		expect(drop.remove).toHaveBeenCalledTimes(1);
	});

	it("does not offer to clear when disabled, read only or not clearable", () => {
		for (const props of [{ disabled: true }, { readonly: true }, { clearable: false }]) {
			const { container } = render(<SmokedInput defaultValue="x" {...props} />);
			expect(parts(container).clear.hidden).toBe(true);
			cleanup();
		}
	});

	it("sets aria-invalid and shakes once when it turns invalid", () => {
		const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
			cb(0);
			return 1;
		});
		const { container, rerender } = render(<SmokedInput invalid={false} />);
		const { host, input } = parts(container);
		expect(input.hasAttribute("aria-invalid")).toBe(false);
		rerender(<SmokedInput invalid />);
		expect(input.getAttribute("aria-invalid")).toBe("true");
		expect(host.hasAttribute("data-invalid")).toBe(true);
		expect(host.hasAttribute("data-shake")).toBe(true);
		fireEvent.animationEnd(host);
		expect(host.hasAttribute("data-shake")).toBe(false);
		raf.mockRestore();
	});

	it("does not shake under reduced motion, nor on mount", () => {
		setReducedMotion(true);
		const { container, rerender } = render(<SmokedInput invalid />);
		const { host } = parts(container);
		expect(host.hasAttribute("data-shake")).toBe(false);
		rerender(<SmokedInput invalid={false} />);
		rerender(<SmokedInput invalid />);
		expect(host.hasAttribute("data-shake")).toBe(false);
	});

	it("shakes when the form refuses it", () => {
		const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
			cb(0);
			return 1;
		});
		const { container } = render(<SmokedInput required />);
		const { host, input } = parts(container);
		fireEvent.invalid(input);
		expect(host.hasAttribute("data-shake")).toBe(true);
		raf.mockRestore();
	});

	it("brightens the rim while focused", () => {
		const { container } = render(<SmokedInput />);
		const { input } = parts(container);
		const body = shapes[0]!;
		fireEvent.focus(input);
		expect(body.hover).toHaveBeenLastCalledWith(true);
		fireEvent.blur(input);
		expect(body.hover).toHaveBeenLastCalledWith(false);
	});

	it("lets a surrounding FormField override id, invalid, required and disabled", () => {
		const state: FieldContext = {
			controlId: "f-1",
			describedBy: "help-1",
			invalid: true,
			required: true,
			disabled: true,
		};
		const { container } = render(
			<FieldProvider value={state}>
				<SmokedInput id="own" />
			</FieldProvider>
		);
		const { input, host } = parts(container);
		expect(input.id).toBe("f-1");
		expect(input.required).toBe(true);
		expect(input.disabled).toBe(true);
		expect(input.getAttribute("aria-invalid")).toBe("true");
		expect(input.getAttribute("aria-describedby")).toBe("help-1");
		expect(host.hasAttribute("data-disabled")).toBe(true);
	});

	it("forwards a prop change without rebuilding the view", () => {
		const { rerender } = render(<SmokedInput glow="violet" />);
		view.update.mockClear();
		rerender(<SmokedInput glow="amber" backdrop="page" />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ backdrop: "page" }));
		expect(shapes[0]!.update).toHaveBeenLastCalledWith({ glow: "amber", swell: true });
	});

	it("keeps the CSS fallback when the engine is unavailable, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(<SmokedInput />);
		expect(parts(a.container).host.hasAttribute("data-glass")).toBe(false);
		a.unmount();
		attach.mockImplementation(() => view);
		const b = render(<SmokedInput />);
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<SmokedInput defaultValue="x" />
			</StrictMode>
		);
		expect(view.detach.mock.calls.length).toBe(attach.mock.calls.length - 1);
		unmount();
		expect(view.detach.mock.calls.length).toBe(attach.mock.calls.length);
	});

	it("passes the tone to the engine and the fixed tone to the host", () => {
		const { container, rerender } = render(<SmokedInput tone={"auto"} />);
		expect(attach.mock.calls[0]![0]).toMatchObject({ tone: "auto" });
		const host = container.querySelector("[data-glass-host]") as HTMLElement;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		rerender(<SmokedInput tone={"day"} />);
		expect(attach).toHaveBeenCalledTimes(1);
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
		rerender(<SmokedInput tone={"night"} />);
		expect(host.getAttribute("data-glass-tone")).toBe("night");
	});
});
