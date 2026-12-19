import { StrictMode, useState } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MoltenSlider } from "./MoltenSlider.js";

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
		addListener: () => {},
		removeListener: () => {},
	})) as unknown as typeof window.matchMedia;
}

function firstScene(): Record<string, unknown> {
	const opts = attach.mock.calls[0]![0] as { scene: Record<string, unknown> };
	return opts.scene;
}

function lastScene(): Record<string, unknown> {
	return view.setScene.mock.calls.at(-1)![0] as Record<string, unknown>;
}

function parts(container: HTMLElement) {
	const host = container.querySelector<HTMLElement>(".fancy-molten-slider")!;
	return { host, input: host.querySelector("input")!, canvas: host.querySelector("canvas")! };
}

/** jsdom lays nothing out: the slider sits at left 100, 300 × 36. */
function layout(host: HTMLElement): void {
	host.getBoundingClientRect = () =>
		({ left: 100, top: 0, width: 300, height: 36, right: 400, bottom: 36 }) as DOMRect;
}

function pointer(el: Element, type: string, clientX: number): void {
	const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, button: 0 });
	Object.defineProperty(e, "pointerId", { value: 1 });
	act(() => {
		el.dispatchEvent(e);
	});
}

/**
 * jsdom does not implement `PointerEvent`; without it `fireEvent.pointerDown`
 * falls back to a plain `Event` and drops `button`, `clientX` and `pointerType`.
 * Extending `MouseEvent` keeps them. Test-only, installed only when missing.
 */
class PointerEventPolyfill extends MouseEvent {
	readonly pointerId: number;
	readonly pointerType: string;
	readonly isPrimary: boolean;

	constructor(type: string, init: PointerEventInit = {}) {
		super(type, init);
		this.pointerId = init.pointerId ?? 0;
		this.pointerType = init.pointerType ?? "";
		this.isPrimary = init.isPrimary ?? false;
	}
}

if (typeof window.PointerEvent === "undefined") {
	Object.defineProperty(window, "PointerEvent", {
		writable: true,
		configurable: true,
		value: PointerEventPolyfill,
	});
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
	afterEach(cleanup);

	it("renders the native range, the canvas and the CSS bar in SSR markup, byte-stable", async () => {
		const { renderToString } = await import("react-dom/server");
		const html = renderToString(
			<MoltenSlider value={40} aria-label="Volume" onValueChange={() => {}} />
		);
		expect(html).toContain('type="range"');
		expect(html).toContain('aria-valuenow="40"');
		expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
		expect(html).toContain("fancy-molten-slider-rail");
		expect(html).toContain("--fancy-molten-slider-at:0.4");
		expect(html).not.toContain('data-molten="on"');
		expect(renderToString(<MoltenSlider />)).toBe(renderToString(<MoltenSlider />));
	});

	it("is a native range input under a decorative canvas", () => {
		const { getByRole, container } = render(
			<MoltenSlider aria-label="Volume" defaultValue={40} step={5} name="vol" />
		);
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

	it("takes aria-labelledby and formats aria-valuetext", () => {
		const { getByRole } = render(
			<MoltenSlider aria-labelledby="lbl" defaultValue={3} formatValue={(v) => `${v} stars`} />
		);
		const range = getByRole("slider");
		expect(range.getAttribute("aria-labelledby")).toBe("lbl");
		expect(range.getAttribute("aria-valuetext")).toBe("3 stars");
	});

	it("attaches once with the first scene, the canvas and the thumb overlay", () => {
		const { container } = render(
			<MoltenSlider aria-label="V" defaultValue={25} reflection theme="dark" />
		);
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

	it("pushes prop changes through setScene", () => {
		const { rerender } = render(<MoltenSlider aria-label="V" value={10} theme="dark" />);
		rerender(<MoltenSlider aria-label="V" value={80} theme="light" hue={200} />);
		expect(lastScene()).toMatchObject({ thumb: 0.8, theme: "light", hue: 200 });
		expect(attach).toHaveBeenCalledTimes(1);
	});

	it("hue mode spans 0..360, paints the wheel, tints with the angle and reads degrees", () => {
		const { getByRole } = render(
			<MoltenSlider aria-label="Hue" mode="hue" defaultValue={90} min={5} max={9} />
		);
		const range = getByRole("slider") as HTMLInputElement;
		expect(range.min).toBe("0");
		expect(range.max).toBe("360");
		expect(range.getAttribute("aria-valuetext")).toBe("90 degrees");
		expect(firstScene()).toMatchObject({ thumb: 0.25, huePaint: true, hue: 90 });
	});

	it("moves by keys, reports each change and commits it", () => {
		const onValueChange = vi.fn();
		const onValueCommit = vi.fn();
		const { getByRole } = render(
			<MoltenSlider
				aria-label="V"
				defaultValue={50}
				onValueChange={onValueChange}
				onValueCommit={onValueCommit}
			/>
		);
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
			const notCancelled = fireEvent.keyDown(range, { key });
			expect(notCancelled).toBe(false);
			expect(range.getAttribute("aria-valuenow")).toBe(String(expected));
			expect(onValueChange).toHaveBeenLastCalledWith(expected);
			expect(onValueCommit).toHaveBeenLastCalledWith(expected);
		}
		expect(fireEvent.keyDown(range, { key: "Tab" })).toBe(true);
	});

	it("flips left and right in a right-to-left page", () => {
		const { getByRole, container } = render(
			<MoltenSlider aria-label="V" defaultValue={50} dir="rtl" />
		);
		// jsdom resolves no direction from dir: report it as rtl.
		const { host } = parts(container);
		const real = window.getComputedStyle;
		window.getComputedStyle = ((el: Element) =>
			el === host ? ({ direction: "rtl" } as CSSStyleDeclaration) : real(el)) as typeof real;
		try {
			const range = getByRole("slider");
			fireEvent.keyDown(range, { key: "ArrowRight" });
			expect(range.getAttribute("aria-valuenow")).toBe("49");
			expect(lastScene()).toMatchObject({ thumb: 0.51 });
		} finally {
			window.getComputedStyle = real;
		}
	});

	it("does nothing while disabled", () => {
		const onValueChange = vi.fn();
		const { getByRole, container } = render(
			<MoltenSlider aria-label="V" defaultValue={50} disabled onValueChange={onValueChange} />
		);
		const range = getByRole("slider") as HTMLInputElement;
		expect(range.disabled).toBe(true);
		fireEvent.keyDown(range, { key: "End" });
		const { host } = parts(container);
		layout(host);
		pointer(host, "pointerdown", 380);
		expect(onValueChange).not.toHaveBeenCalled();
		expect(range.getAttribute("aria-valuenow")).toBe("50");
	});

	it("drags: a press on the bar jumps, the move follows, the release commits", () => {
		const onValueChange = vi.fn();
		const onValueCommit = vi.fn();
		const { container } = render(
			<MoltenSlider
				aria-label="V"
				defaultValue={0}
				onValueChange={onValueChange}
				onValueCommit={onValueCommit}
			/>
		);
		const { host, input } = parts(container);
		layout(host);
		// Centre of the travel: 100 + 18 + 132.
		pointer(host, "pointerdown", 250);
		expect(onValueChange).toHaveBeenLastCalledWith(50);
		expect(document.activeElement).toBe(input);
		expect(lastScene()).toMatchObject({ drag: 1, thumb: 0.5 });
		pointer(host, "pointermove", 382);
		expect(onValueChange).toHaveBeenLastCalledWith(100);
		expect(onValueCommit).not.toHaveBeenCalled();
		pointer(host, "pointerup", 382);
		expect(onValueCommit).toHaveBeenCalledWith(100);
		expect(lastScene()).toMatchObject({ drag: 0, thumb: 1 });
	});

	it("follows assistive tech that sets the native input", () => {
		const onValueChange = vi.fn();
		const onValueCommit = vi.fn();
		const { getByRole } = render(
			<MoltenSlider
				aria-label="V"
				defaultValue={10}
				onValueChange={onValueChange}
				onValueCommit={onValueCommit}
			/>
		);
		const range = getByRole("slider") as HTMLInputElement;
		fireEvent.input(range, { target: { value: "30" } });
		expect(onValueChange).toHaveBeenLastCalledWith(30);
		fireEvent.change(range);
		expect(onValueCommit).toHaveBeenLastCalledWith(30);
	});

	it("calls a consumer onChange once, after the internal handling", () => {
		const onChange = vi.fn();
		const { getByRole } = render(
			<MoltenSlider aria-label="V" defaultValue={10} onChange={onChange} />
		);
		const range = getByRole("slider") as HTMLInputElement;
		fireEvent.input(range, { target: { value: "30" } });
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(range.getAttribute("aria-valuenow")).toBe("30");
	});

	it("is controlled when value is supplied", () => {
		function Harness() {
			const [v, setV] = useState(20);
			return <MoltenSlider aria-label="V" value={v} onValueChange={setV} />;
		}
		const { getByRole } = render(<Harness />);
		const range = getByRole("slider");
		fireEvent.keyDown(range, { key: "ArrowRight" });
		expect(range.getAttribute("aria-valuenow")).toBe("21");
		const fixed = render(<MoltenSlider aria-label="F" value={20} onValueChange={() => {}} />);
		const frozen = fixed.getAllByRole("slider").at(-1)!;
		fireEvent.keyDown(frozen, { key: "ArrowRight" });
		expect(frozen.getAttribute("aria-valuenow")).toBe("20");
	});

	it("corrects a value out of range", () => {
		const onValueChange = vi.fn();
		render(<MoltenSlider aria-label="V" value={140} onValueChange={onValueChange} />);
		expect(onValueChange).toHaveBeenCalledWith(100);
	});

	it("follows a form reset back to the authored value", async () => {
		const form = document.body.appendChild(document.createElement("form"));
		const { getByRole } = render(<MoltenSlider aria-label="V" name="v" defaultValue={30} />, {
			container: form,
		});
		const range = getByRole("slider") as HTMLInputElement;
		fireEvent.keyDown(range, { key: "End" });
		expect(range.getAttribute("aria-valuenow")).toBe("100");
		form.reset();
		await act(async () => {
			await new Promise((r) => setTimeout(r, 0));
		});
		expect(range.getAttribute("aria-valuenow")).toBe("30");
		expect(new FormData(form).get("v")).toBe("30");
		form.remove();
	});

	it("detaches on unmount", () => {
		const { unmount } = render(<MoltenSlider aria-label="V" />);
		expect(view.detach).not.toHaveBeenCalled();
		unmount();
		expect(view.detach).toHaveBeenCalledTimes(1);
	});

	it("ends Strict Mode's double mount with exactly one live view", () => {
		const { unmount } = render(
			<StrictMode>
				<MoltenSlider aria-label="V" />
			</StrictMode>
		);
		expect(attach.mock.calls.length - view.detach.mock.calls.length).toBe(1);
		unmount();
		expect(view.detach.mock.calls.length).toBe(attach.mock.calls.length);
	});

	it("keeps the CSS fallback when the engine cannot attach", () => {
		attach.mockImplementation(() => null);
		const onValueChange = vi.fn();
		const { container, getByRole } = render(
			<MoltenSlider aria-label="V" defaultValue={20} onValueChange={onValueChange} />
		);
		const { host } = parts(container);
		expect(host.hasAttribute("data-molten")).toBe(false);
		expect(container.querySelector(".fancy-molten-slider-rail")).not.toBeNull();
		const wrap = container.querySelector<HTMLElement>(".fancy-molten-slider-wrap")!;
		expect(wrap.style.getPropertyValue("--fancy-molten-slider-at")).toBe("0.2");
		fireEvent.keyDown(getByRole("slider"), { key: "ArrowRight" });
		expect(onValueChange).toHaveBeenLastCalledWith(21);
		expect(view.setScene).not.toHaveBeenCalled();
	});

	it("sends reduced motion to the engine", () => {
		setMedia(true);
		render(<MoltenSlider aria-label="V" />);
		const scene = view.setScene.mock.calls.at(-1)?.[0] ?? firstScene();
		expect(scene).toMatchObject({ reducedMotion: true });
	});

	it("follows the page's theme in auto: the root class, then the system", async () => {
		setMedia(false, true);
		const { container } = render(<MoltenSlider aria-label="V" />);
		const wrap = container.querySelector<HTMLElement>(".fancy-molten-slider-wrap")!;
		expect(wrap.dataset.moltenTheme).toBe("dark");
		await act(async () => {
			document.documentElement.classList.add("light");
			await new Promise((r) => setTimeout(r, 0));
		});
		expect(wrap.dataset.moltenTheme).toBe("light");
		expect(lastScene()).toMatchObject({ theme: "light" });
		expect(wrap.style.getPropertyValue("--fancy-molten-slider-hue")).toBe("56");
	});

	it("forwards its ref to the native range input", () => {
		let node: HTMLInputElement | null = null;
		render(
			<MoltenSlider
				aria-label="V"
				ref={(el) => {
					node = el;
				}}
			/>
		);
		expect((node as HTMLInputElement | null)?.type).toBe("range");
	});
});
