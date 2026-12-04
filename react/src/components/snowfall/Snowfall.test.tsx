import { StrictMode } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Snowfall } from "./Snowfall.js";

const engine = { setOptions: vi.fn(), getTime: vi.fn(() => 0), destroy: vi.fn() };
const create = vi.fn<(...args: unknown[]) => typeof engine | null>(() => engine);

vi.mock("./snowfall-core.js", async (original) => ({
	...(await original<typeof import("./snowfall-core.js")>()),
	createSnowfall: (...args: unknown[]) => create(...args),
}));

function stubReducedMotion(matches: boolean): void {
	vi.stubGlobal(
		"matchMedia",
		vi.fn((query: string) => ({
			matches,
			media: query,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			addListener: vi.fn(),
			removeListener: vi.fn(),
		}))
	);
}

describe("Snowfall", () => {
	beforeEach(() => {
		create.mockClear();
		create.mockImplementation(() => engine);
		engine.setOptions.mockClear();
		engine.destroy.mockClear();
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
	});

	it("creates one engine on its canvas with the props, keeping the context", () => {
		const { container } = render(<Snowfall density={80} seed={7} wind={-0.4} />);
		expect(create).toHaveBeenCalledTimes(1);
		const [elements, options] = create.mock.calls[0] as [
			{ canvas: HTMLCanvasElement },
			Record<string, unknown>,
		];
		expect(elements.canvas).toBe(container.querySelector("canvas"));
		expect(options).toMatchObject({
			density: 80,
			seed: 7,
			wind: -0.4,
			paused: false,
			blend: "auto",
			releaseContext: false,
		});
		const root = container.querySelector(".fancy-snowfall")!;
		expect(root.hasAttribute("data-ready")).toBe(true);
		expect(root.querySelector(".fancy-snowfall-fallback")).toBeNull();
	});

	it("forwards a prop change without rebuilding the engine", () => {
		const { rerender } = render(<Snowfall speed={1} />);
		engine.setOptions.mockClear();
		rerender(<Snowfall speed={2} paused color="#334455" seed={3} />);
		expect(create).toHaveBeenCalledTimes(1);
		expect(engine.setOptions).toHaveBeenLastCalledWith(
			expect.objectContaining({ speed: 2, paused: true, color: "#334455", seed: 3 })
		);
	});

	it("passes reduced motion to the engine", () => {
		stubReducedMotion(true);
		render(<Snowfall />);
		const options = create.mock.calls[0]![1] as Record<string, unknown>;
		expect(options.reducedMotion).toBe(true);
	});

	it("destroys the engine on unmount", () => {
		const { unmount } = render(<Snowfall />);
		unmount();
		expect(engine.destroy).toHaveBeenCalledTimes(1);
	});

	it("ends Strict Mode's double mount with exactly one live engine", () => {
		const { unmount } = render(
			<StrictMode>
				<Snowfall />
			</StrictMode>
		);
		expect(create.mock.calls.length - engine.destroy.mock.calls.length).toBe(1);
		unmount();
		expect(create.mock.calls.length).toBe(engine.destroy.mock.calls.length);
	});

	it("keeps the fallback when the engine cannot start", () => {
		create.mockImplementation(() => null);
		const { container } = render(<Snowfall />);
		const root = container.querySelector(".fancy-snowfall")!;
		expect(root.hasAttribute("data-ready")).toBe(false);
		expect(root.querySelector(".fancy-snowfall-fallback")).not.toBeNull();
	});

	it("is decorative, lets pointers through and merges a custom class", () => {
		const { container } = render(<Snowfall className="opacity-80" />);
		const root = container.querySelector(".fancy-snowfall")!;
		expect(root.getAttribute("aria-hidden")).toBe("true");
		expect(root.getAttribute("role")).toBeNull();
		expect(root.classList.contains("pointer-events-none")).toBe(true);
		expect(root.classList.contains("absolute")).toBe(true);
		expect(root.classList.contains("opacity-80")).toBe(true);
	});
});
