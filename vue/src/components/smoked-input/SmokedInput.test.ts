import { cleanup, fireEvent, render } from "@testing-library/vue";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SmokedInput from "./SmokedInput.vue";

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

function parts(container: Element) {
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

	afterEach(() => cleanup());

	it("wraps a native input over a decorative canvas", () => {
		const { container } = render(SmokedInput, {
			props: { label: "Email", type: "email", name: "email", placeholder: "you@" },
		});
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
		const { container } = render(SmokedInput, {
			props: { "data-testid": "field", maxlength: 8, class: "w-64" } as never,
		});
		const { host, input } = parts(container);
		expect(input.dataset.testid).toBe("field");
		expect(input.maxLength).toBe(8);
		expect(host.className).toContain("w-64");
		expect(host.getAttribute("style")).toBeNull();
	});

	it("shows the clear droplet only while there is something to clear", async () => {
		const onValueChange = vi.fn();
		const { container } = render(SmokedInput, { props: { onValueChange } });
		const { input, clear } = parts(container);
		expect(clear.hidden).toBe(true);
		expect(view.addShape).toHaveBeenCalledTimes(1);

		await fireEvent.update(input, "hello");
		await nextTick();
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
		const { container } = render(SmokedInput, { props: { value: "abc" } });
		await nextTick();
		const drop = shapes[1]!;
		const before = drop.update.mock.calls.length;
		container.setAttribute("dir", "rtl");
		await new Promise((r) => setTimeout(r));
		await nextTick();
		expect(drop.update.mock.calls.length).toBeGreaterThan(before);
	});

	it("clears, refocuses the input and melts the droplet", async () => {
		vi.useFakeTimers();
		const onValueChange = vi.fn();
		const { container } = render(SmokedInput, { props: { value: "abc", onValueChange } });
		const { input, clear } = parts(container);
		await nextTick();
		const drop = shapes[1]!;
		clear.click();
		await nextTick();
		expect(input.value).toBe("");
		expect(onValueChange).toHaveBeenLastCalledWith("");
		expect(document.activeElement).toBe(input);
		expect(clear.hidden).toBe(true);
		const melt = drop.update.mock.calls.at(-1)![0] as { rect: { height: number } };
		expect(melt.rect.height).toBeLessThan(0);
		expect(drop.remove).not.toHaveBeenCalled();
		vi.advanceTimersByTime(400);
		expect(drop.remove).toHaveBeenCalledTimes(1);
	});

	it("does not offer to clear when disabled, read only or not clearable", () => {
		for (const props of [{ disabled: true }, { readonly: true }, { clearable: false }]) {
			const { container } = render(SmokedInput, { props: { value: "x", ...props } });
			expect(parts(container).clear.hidden).toBe(true);
			cleanup();
		}
	});

	it("sets aria-invalid and shakes once when it turns invalid", async () => {
		const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
			cb(0);
			return 1;
		});
		const { container, rerender } = render(SmokedInput, { props: { invalid: false } });
		const { host, input } = parts(container);
		expect(input.hasAttribute("aria-invalid")).toBe(false);
		await rerender({ invalid: true });
		await nextTick();
		expect(input.getAttribute("aria-invalid")).toBe("true");
		expect(host.hasAttribute("data-invalid")).toBe(true);
		expect(host.hasAttribute("data-shake")).toBe(true);
		await fireEvent.animationEnd(host);
		expect(host.hasAttribute("data-shake")).toBe(false);
		raf.mockRestore();
	});

	it("does not shake under reduced motion, nor on mount", async () => {
		setReducedMotion(true);
		const { container, rerender } = render(SmokedInput, { props: { invalid: true } });
		const { host } = parts(container);
		expect(host.hasAttribute("data-shake")).toBe(false);
		await rerender({ invalid: false });
		await rerender({ invalid: true });
		expect(host.hasAttribute("data-shake")).toBe(false);
	});

	it("shakes when the form refuses it", async () => {
		const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
			cb(0);
			return 1;
		});
		const { container } = render(SmokedInput, { props: { required: true } });
		const { host, input } = parts(container);
		await fireEvent(input, new Event("invalid"));
		await nextTick();
		expect(host.hasAttribute("data-shake")).toBe(true);
		raf.mockRestore();
	});

	it("brightens the rim while focused", async () => {
		const { container } = render(SmokedInput);
		const { input } = parts(container);
		const body = shapes[0]!;
		await fireEvent.focus(input);
		expect(body.hover).toHaveBeenLastCalledWith(true);
		await fireEvent.blur(input);
		expect(body.hover).toHaveBeenLastCalledWith(false);
	});

	it("updates the engine when a prop changes", async () => {
		const { rerender } = render(SmokedInput, { props: { glow: "violet" } });
		await rerender({ glow: "cyan" });
		await nextTick();
		expect(shapes[0]!.update).toHaveBeenCalledWith(expect.objectContaining({ glow: "cyan" }));
	});

	it("keeps the CSS fallback when the engine is unavailable, and detaches on unmount", () => {
		attach.mockImplementation(() => null);
		const a = render(SmokedInput);
		expect(parts(a.container).host.hasAttribute("data-glass")).toBe(false);
		a.unmount();
		attach.mockImplementation(() => view);
		const b = render(SmokedInput);
		b.unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});
});

describe("SmokedInput (SSR)", () => {
	it("renders the field, the input and the decorative canvas without the engine", async () => {
		const html = await renderToString(createSSRApp(SmokedInput, { value: "x", label: "Name" }));
		expect(html).toContain("data-glass-host");
		expect(html).toContain("data-glass-canvas");
		expect(html).toContain('aria-hidden="true"');
		expect(html).toContain('aria-label="Name"');
		expect(html).toContain('aria-label="Clear"');
		expect(html).not.toContain('data-glass="on"');
	});

	it("forwards tone to the engine and keeps a fixed tone on the host", async () => {
		const { container, rerender } = render(SmokedInput, { props: {} });
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.tone).toBe("auto");
		const host = container.querySelector("[data-glass-host]")!;
		expect(host.hasAttribute("data-glass-tone")).toBe(false);
		await rerender({ tone: "day" });
		expect(view.update).toHaveBeenLastCalledWith(expect.objectContaining({ tone: "day" }));
		expect(host.getAttribute("data-glass-tone")).toBe("day");
	});
});
