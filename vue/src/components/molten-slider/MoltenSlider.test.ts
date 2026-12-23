import { cleanup, fireEvent, render } from "@testing-library/vue";
import { renderToString } from "vue/server-renderer";
import { createSSRApp, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MoltenSlider from "./MoltenSlider.vue";

const view = {
	setScene: vi.fn(),
	pointer: vi.fn(),
	refresh: vi.fn(),
	detach: vi.fn(),
};
const attach = vi.fn<(...args: unknown[]) => typeof view | null>(() => view);

vi.mock("../../internals/molten/molten-engine.js", async (original) => ({
	...(await original<typeof import("../../internals/molten/molten-engine.js")>()),
	attachMolten: (...args: unknown[]) => attach(...args),
}));

function setMedia(reduced: boolean, dark = false): void {
	window.matchMedia = ((query: string) => ({
		matches: (reduced && query.includes("reduce")) || (dark && query.includes("dark")),
		media: query,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

function firstScene(): Record<string, unknown> {
	const opts = attach.mock.calls[0]![0] as { scene: Record<string, unknown> };
	return opts.scene;
}

function lastScene(): Record<string, unknown> {
	return view.setScene.mock.calls.at(-1)![0] as Record<string, unknown>;
}

/** Native attributes (`aria-label`, `dir`, ...) fall through to the range input: not declared props. */
function renderSlider(options: { props?: Record<string, unknown> }) {
	return render(MoltenSlider, options as never) as ReturnType<typeof render> & {
		rerender: (props: Record<string, unknown>) => Promise<void>;
	};
}

function parts(container: Element) {
	const host = container.querySelector<HTMLElement>(".fancy-molten-slider")!;
	return { host, input: host.querySelector("input")!, canvas: host.querySelector("canvas")! };
}

/** jsdom lays nothing out: the slider sits at left 100, 300 × 36. */
function layout(host: HTMLElement): void {
	host.getBoundingClientRect = () =>
		({ left: 100, top: 0, width: 300, height: 36, right: 400, bottom: 36 }) as DOMRect;
}

/** Dispatches a keydown and reports whether the slider took it (cancelled the default). */
async function keydown(el: Element, key: string): Promise<boolean> {
	const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
	el.dispatchEvent(event);
	await nextTick();
	return event.defaultPrevented;
}

function pointer(el: Element, type: string, clientX: number): void {
	const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, button: 0 });
	Object.defineProperty(e, "pointerId", { value: 1 });
	el.dispatchEvent(e);
}

describe("MoltenSlider", () => {
	beforeEach(() => {
		attach.mockClear();
		attach.mockImplementation(() => view);
		view.setScene.mockClear();
		view.detach.mockClear();
		document.documentElement.className = "";
		setMedia(false);
	});
	afterEach(() => cleanup());

	it("is a native range input under a decorative canvas", () => {
		const { getByRole, container } = renderSlider({
			props: { "aria-label": "Volume", value: 40, step: 5, name: "vol" },
		});
		const range = getByRole("slider", { name: "Volume" }) as HTMLInputElement;
		expect(range.type).toBe("range");
		expect(range.value).toBe("40");
		expect(range.step).toBe("5");
		expect(range.name).toBe("vol");
		expect(range.getAttribute("aria-valuenow")).toBe("40");
		expect(range.hasAttribute("aria-valuetext")).toBe(false);
		const { host, canvas } = parts(container);
		expect(canvas.getAttribute("aria-hidden")).toBe("true");
		expect(host.contains(range)).toBe(true);
	});

	it("renders the native range, the canvas and the CSS bar in server markup, byte-stable", async () => {
		const html = await renderToString(
			createSSRApp(MoltenSlider, { value: 40, "aria-label": "Volume" } as never)
		);
		expect(html).toContain('type="range"');
		expect(html).toContain('aria-valuenow="40"');
		expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(html).toContain("fancy-molten-slider-rail");
		expect(html).toContain("--fancy-molten-slider-at:0.4");
		expect(html).not.toContain('data-molten="on"');
		const bare = await renderToString(createSSRApp(MoltenSlider));
		expect(await renderToString(createSSRApp(MoltenSlider))).toBe(bare);
	});

	it("takes aria-labelledby and formats aria-valuetext", () => {
		const { getByRole } = renderSlider({
			props: { "aria-labelledby": "lbl", value: 3, formatValue: (v: number) => `${v} stars` },
		});
		const range = getByRole("slider");
		expect(range.getAttribute("aria-labelledby")).toBe("lbl");
		expect(range.getAttribute("aria-valuetext")).toBe("3 stars");
	});

	it("attaches once with the first scene, the canvas and the thumb overlay", () => {
		const { container } = renderSlider({
			props: { "aria-label": "V", value: 25, reflection: true, theme: "dark" },
		});
		const { host, canvas } = parts(container);
		expect(attach).toHaveBeenCalledTimes(1);
		const opts = attach.mock.calls[0]![0] as Record<string, unknown>;
		expect(opts.host).toBe(host);
		expect(opts.canvas).toBe(canvas);
		expect(opts.inner).toBe(host.querySelector(".fancy-molten-slider-inner"));
		expect(firstScene()).toEqual({
			kind: "slider",
			thumb: 0.25,
			drag: 0,
			huePaint: false,
			hue: null,
			theme: "dark",
			reflection: true,
			reducedMotion: false,
		});
	});

	it("pushes prop changes through setScene", async () => {
		const { rerender } = renderSlider({
			props: { "aria-label": "V", value: 10, theme: "dark" },
		});
		await rerender({ "aria-label": "V", value: 80, theme: "light", hue: 200 });
		await nextTick();
		expect(lastScene()).toMatchObject({ thumb: 0.8, theme: "light", hue: 200 });
	});

	it("hue mode spans 0..360, paints the wheel, tints with the angle and reads degrees", () => {
		const { getByRole } = renderSlider({
			props: { "aria-label": "Hue", mode: "hue", value: 90, min: 5, max: 9 },
		});
		const range = getByRole("slider") as HTMLInputElement;
		expect(range.min).toBe("0");
		expect(range.max).toBe("360");
		expect(range.getAttribute("aria-valuetext")).toBe("90 degrees");
		expect(firstScene()).toMatchObject({ thumb: 0.25, huePaint: true, hue: 90 });
	});

	it("moves by keys, reports each change and commits it", async () => {
		const onValueChange = vi.fn();
		const onValueCommit = vi.fn();
		const { getByRole } = renderSlider({
			props: { "aria-label": "V", value: 50, onValueChange, onValueCommit },
		});
		const range = getByRole("slider") as HTMLInputElement;
		const cases: [string, number][] = [
			["ArrowRight", 51],
			["ArrowUp", 52],
			["ArrowLeft", 51],
			["ArrowDown", 50],
			["PageUp", 60],
			["PageDown", 50],
			["End", 100],
			["Home", 0],
		];
		for (const [key, expected] of cases) {
			expect(await keydown(range, key)).toBe(true);
			expect(range.getAttribute("aria-valuenow")).toBe(String(expected));
			expect(onValueChange).toHaveBeenLastCalledWith(expected);
			expect(onValueCommit).toHaveBeenLastCalledWith(expected);
		}
		expect(await keydown(range, "Tab")).toBe(false);
	});

	it("flips left and right in a right-to-left page", async () => {
		const { getByRole, container } = renderSlider({
			props: { "aria-label": "V", value: 50, dir: "rtl" },
		});
		// jsdom resolves no direction from dir: report it as rtl.
		const { host } = parts(container);
		const real = window.getComputedStyle;
		window.getComputedStyle = ((el: Element) =>
			el === host ? ({ direction: "rtl" } as CSSStyleDeclaration) : real(el)) as typeof real;
		try {
			const range = getByRole("slider");
			await fireEvent.keyDown(range, { key: "ArrowRight" });
			expect(range.getAttribute("aria-valuenow")).toBe("49");
			await nextTick();
			expect(lastScene()).toMatchObject({ thumb: 0.51 });
		} finally {
			window.getComputedStyle = real;
		}
	});

	it("does nothing while disabled", async () => {
		const onValueChange = vi.fn();
		const { getByRole, container } = renderSlider({
			props: { "aria-label": "V", value: 50, disabled: true, onValueChange },
		});
		const range = getByRole("slider") as HTMLInputElement;
		expect(range.disabled).toBe(true);
		await fireEvent.keyDown(range, { key: "End" });
		const { host } = parts(container);
		layout(host);
		pointer(host, "pointerdown", 380);
		expect(onValueChange).not.toHaveBeenCalled();
		expect(range.getAttribute("aria-valuenow")).toBe("50");
	});

	it("drags: a press on the bar jumps, the move follows, the release commits", async () => {
		const onValueChange = vi.fn();
		const onValueCommit = vi.fn();
		const { container } = renderSlider({
			props: { "aria-label": "V", value: 0, onValueChange, onValueCommit },
		});
		const { host, input } = parts(container);
		layout(host);
		// Centre of the travel: 100 + 18 + 132.
		pointer(host, "pointerdown", 250);
		await nextTick();
		expect(onValueChange).toHaveBeenLastCalledWith(50);
		expect(document.activeElement).toBe(input);
		expect(lastScene()).toMatchObject({ drag: 1, thumb: 0.5 });
		pointer(host, "pointermove", 382);
		await nextTick();
		expect(onValueChange).toHaveBeenLastCalledWith(100);
		expect(onValueCommit).not.toHaveBeenCalled();
		pointer(host, "pointerup", 382);
		await nextTick();
		expect(onValueCommit).toHaveBeenCalledWith(100);
		expect(lastScene()).toMatchObject({ drag: 0, thumb: 1 });
	});

	it("follows assistive tech that sets the native input", async () => {
		const onValueChange = vi.fn();
		const onValueCommit = vi.fn();
		const { getByRole } = renderSlider({
			props: { "aria-label": "V", value: 10, onValueChange, onValueCommit },
		});
		const range = getByRole("slider") as HTMLInputElement;
		await fireEvent.input(range, { target: { value: "30" } });
		expect(onValueChange).toHaveBeenLastCalledWith(30);
		await fireEvent.change(range);
		expect(onValueCommit).toHaveBeenLastCalledWith(30);
	});

	it("corrects a bound value out of range", () => {
		const onValueChange = vi.fn();
		renderSlider({ props: { "aria-label": "V", value: 140, onValueChange } });
		expect(onValueChange).toHaveBeenCalledWith(100);
	});

	it("detaches on unmount", () => {
		const { unmount } = renderSlider({ props: { "aria-label": "V" } });
		expect(view.detach).not.toHaveBeenCalled();
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("keeps the CSS fallback when the engine cannot attach", async () => {
		attach.mockImplementation(() => null);
		const onValueChange = vi.fn();
		const { container, getByRole } = renderSlider({
			props: { "aria-label": "V", value: 20, onValueChange },
		});
		const { host } = parts(container);
		expect(host.hasAttribute("data-molten")).toBe(false);
		expect(container.querySelector(".fancy-molten-slider-rail")).not.toBeNull();
		const wrap = container.querySelector<HTMLElement>(".fancy-molten-slider-wrap")!;
		expect(wrap.style.getPropertyValue("--fancy-molten-slider-at")).toBe("0.2");
		await fireEvent.keyDown(getByRole("slider"), { key: "ArrowRight" });
		expect(onValueChange).toHaveBeenLastCalledWith(21);
		expect(view.setScene).not.toHaveBeenCalled();
	});

	it("sends reduced motion to the engine", () => {
		setMedia(true);
		renderSlider({ props: { "aria-label": "V" } });
		const scene = view.setScene.mock.calls.at(-1)?.[0] ?? firstScene();
		expect(scene).toMatchObject({ reducedMotion: true });
	});

	it("follows the page's theme in auto: the root class, then the system", async () => {
		setMedia(false, true);
		const { container } = renderSlider({ props: { "aria-label": "V" } });
		const wrap = container.querySelector<HTMLElement>(".fancy-molten-slider-wrap")!;
		await nextTick();
		expect(wrap.dataset.moltenTheme).toBe("dark");
		document.documentElement.classList.add("light");
		await new Promise((r) => setTimeout(r, 0));
		await nextTick();
		expect(wrap.dataset.moltenTheme).toBe("light");
		expect(lastScene()).toMatchObject({ theme: "light" });
		expect(wrap.style.getPropertyValue("--fancy-molten-slider-hue")).toBe("56");
	});
});
