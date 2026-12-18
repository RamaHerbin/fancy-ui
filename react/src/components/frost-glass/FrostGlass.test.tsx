import { StrictMode } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FrostGlass } from "./FrostGlass.js";

const engine = { setOptions: vi.fn(), getState: vi.fn(), destroy: vi.fn() };
const create = vi.fn<(...args: unknown[]) => typeof engine | null>(() => engine);

vi.mock("./frost-glass-core.js", async (original) => ({
	...(await original<typeof import("./frost-glass-core.js")>()),
	createFrostGlass: (...args: unknown[]) => create(...args),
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

describe("FrostGlass", () => {
	beforeEach(() => {
		create.mockClear();
		create.mockImplementation(() => engine);
		engine.setOptions.mockClear();
		engine.destroy.mockClear();
		setReducedMotion(false);
	});

	afterEach(cleanup);

	it("renders its content and creates one engine on its own elements, keeping the context", () => {
		const { container, getByText } = render(
			<FrostGlass coverage={0.3} seed={4} sparkle={0}>
				<p>Pane content</p>
			</FrostGlass>
		);
		expect(getByText("Pane content")).toBeTruthy();
		expect(create).toHaveBeenCalledTimes(1);
		const [elements, options] = create.mock.calls[0] as [
			{ canvas: HTMLCanvasElement; root: HTMLElement; blurLayer: HTMLElement },
			Record<string, unknown>,
		];
		const root = container.querySelector(".fancy-frost-glass")!;
		expect(elements.root).toBe(root);
		expect(elements.canvas).toBe(root.querySelector("canvas"));
		expect(elements.blurLayer).toBe(root.querySelector(".fancy-frost-glass-blur"));
		expect(options).toMatchObject({
			coverage: 0.3,
			seed: 4,
			sparkle: 0,
			reducedMotion: false,
			releaseContext: false,
		});
		expect(root.hasAttribute("data-ready")).toBe(true);
		expect(root.querySelector(".fancy-frost-glass-fallback")).toBeNull();
	});

	it("forwards a prop change without rebuilding the engine", () => {
		const { rerender } = render(<FrostGlass coverage={0.4} />);
		engine.setOptions.mockClear();
		rerender(<FrostGlass coverage={0.6} melt={false} tint="#abcdef" seed={99} />);
		expect(create).toHaveBeenCalledTimes(1);
		expect(engine.setOptions).toHaveBeenLastCalledWith(
			expect.objectContaining({ coverage: 0.6, melt: false, tint: "#abcdef" })
		);
	});

	it("passes reduced motion to the engine", () => {
		setReducedMotion(true);
		render(<FrostGlass />);
		const last = create.mock.calls[create.mock.calls.length - 1]![1] as Record<string, unknown>;
		const forwarded = engine.setOptions.mock.calls.at(-1)?.[0] as Record<string, unknown>;
		expect(last.reducedMotion === true || forwarded.reducedMotion === true).toBe(true);
	});

	it("destroys the engine on unmount", () => {
		const { unmount } = render(<FrostGlass />);
		unmount();
		expect(engine.destroy).toHaveBeenCalledTimes(1);
	});

	it("ends Strict Mode's double mount with exactly one live engine", () => {
		const { unmount } = render(
			<StrictMode>
				<FrostGlass />
			</StrictMode>
		);
		expect(create.mock.calls.length - engine.destroy.mock.calls.length).toBe(1);
		unmount();
		expect(create.mock.calls.length).toBe(engine.destroy.mock.calls.length);
	});

	it("keeps the CSS frost when the engine cannot start", () => {
		create.mockImplementation(() => null);
		const { container } = render(<FrostGlass coverage={0.5} />);
		const root = container.querySelector(".fancy-frost-glass")!;
		expect(root.hasAttribute("data-ready")).toBe(false);
		const fallback = root.querySelector<HTMLElement>(".fancy-frost-glass-fallback")!;
		expect(fallback).not.toBeNull();
		expect(fallback.style.background).toContain("radial-gradient");
	});

	it("hides its layers from assistive tech and the pointer, and merges a class", () => {
		const { container } = render(<FrostGlass className="rounded-2xl p-8" aria-label="Offer" />);
		const root = container.querySelector(".fancy-frost-glass")!;
		expect(root.classList.contains("rounded-2xl")).toBe(true);
		expect(root.classList.contains("relative")).toBe(true);
		expect(root.getAttribute("aria-label")).toBe("Offer");
		expect(root.getAttribute("aria-hidden")).toBeNull();
		for (const layer of [
			root.querySelector("canvas")!,
			root.querySelector(".fancy-frost-glass-blur")!,
		]) {
			expect(layer.getAttribute("aria-hidden")).toBe("true");
			expect(layer.classList.contains("pointer-events-none")).toBe(true);
		}
	});

	it("turns the blur layer off at 0", () => {
		const { container, rerender } = render(<FrostGlass blur={6} />);
		const layer = container.querySelector<HTMLElement>(".fancy-frost-glass-blur")!;
		// jsdom drops `backdrop-filter`; the mask shows the layer is on.
		expect(layer.getAttribute("style")).toContain("--fancy-frost-mask");
		rerender(<FrostGlass blur={0} />);
		expect(layer.style.display).toBe("none");
	});
});
