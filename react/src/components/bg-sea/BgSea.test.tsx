import { cleanup, render } from "@testing-library/react";
import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BgSea } from "./BgSea.js";
import { BG_SEA_PRESETS } from "./bg-sea-core.js";

const engine = {
	setOptions: vi.fn(),
	resize: vi.fn(),
	getTime: vi.fn(() => 0),
	destroy: vi.fn(),
};
const create = vi.fn<(...args: unknown[]) => typeof engine | null>(() => engine);

vi.mock("./bg-sea-core.js", async (original) => ({
	...(await original<typeof import("./bg-sea-core.js")>()),
	createBgSea: (...args: unknown[]) => create(...args),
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

describe("BgSea", () => {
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

	it("creates one engine on its canvas with the props", () => {
		const { container } = render(<BgSea preset="noon" seed={7} glint={2} quality="low" />);
		expect(create).toHaveBeenCalledTimes(1);
		const [elements, options] = create.mock.calls[0] as [
			{ canvas: HTMLCanvasElement },
			Record<string, unknown>,
		];
		expect(elements.canvas).toBe(container.querySelector("canvas"));
		expect(options).toMatchObject({
			preset: "noon",
			seed: 7,
			glint: 2,
			quality: "low",
			speed: 1,
			choppiness: 1,
			tilt: 0,
			paused: false,
			// Strict Mode remounts on the same canvas, and a lost context cannot be reacquired.
			releaseContext: false,
		});
		const root = container.querySelector(".fancy-bg-sea")!;
		expect(root.hasAttribute("data-ready")).toBe(true);
		expect(root.querySelector(".fancy-bg-sea-fallback")).toBeNull();
	});

	it("forwards a prop change without rebuilding the engine", () => {
		const { rerender } = render(<BgSea speed={1} />);
		engine.setOptions.mockClear();
		rerender(<BgSea speed={2} paused colors={{ face: "#334455" }} seed={3} tilt={4} />);
		expect(create).toHaveBeenCalledTimes(1);
		expect(engine.setOptions).toHaveBeenLastCalledWith(
			expect.objectContaining({
				speed: 2,
				paused: true,
				colors: { face: "#334455" },
				seed: 3,
				tilt: 4,
			})
		);
	});

	it("does not forward again when a colors object is re-created with the same values", () => {
		const { rerender } = render(<BgSea colors={{ face: "#334455" }} />);
		engine.setOptions.mockClear();
		rerender(<BgSea colors={{ face: "#334455" }} />);
		expect(engine.setOptions).not.toHaveBeenCalled();
	});

	it("passes reduced motion to the engine", () => {
		stubReducedMotion(true);
		render(<BgSea />);
		const options = create.mock.calls[0]![1] as Record<string, unknown>;
		expect(options.reducedMotion).toBe(true);
	});

	it("destroys the engine on unmount", () => {
		const { unmount } = render(<BgSea />);
		unmount();
		expect(engine.destroy).toHaveBeenCalledTimes(1);
	});

	it("survives a Strict Mode double mount with one live engine", () => {
		const { container } = render(
			<StrictMode>
				<BgSea />
			</StrictMode>
		);
		expect(create).toHaveBeenCalledTimes(2);
		expect(engine.destroy).toHaveBeenCalledTimes(1);
		expect(container.querySelector(".fancy-bg-sea")!.hasAttribute("data-ready")).toBe(true);
	});

	it("keeps the palette fallback when the engine cannot start", () => {
		create.mockImplementation(() => null);
		const { container } = render(<BgSea colors={{ accent: "#abcdef" }} />);
		const root = container.querySelector(".fancy-bg-sea")!;
		expect(root.hasAttribute("data-ready")).toBe(false);
		const fallback = root.querySelector<HTMLElement>(".fancy-bg-sea-fallback")!;
		expect(fallback).not.toBeNull();
	});

	it("hides the canvas from assistive tech, keeps children readable, merges a class", () => {
		const { container } = render(
			<BgSea className="rounded-xl">
				<h2>Over the sea</h2>
			</BgSea>
		);
		const root = container.querySelector(".fancy-bg-sea")!;
		expect(root.classList.contains("absolute")).toBe(true);
		expect(root.classList.contains("inset-0")).toBe(true);
		expect(root.classList.contains("rounded-xl")).toBe(true);
		expect(root.getAttribute("aria-hidden")).toBeNull();
		expect(root.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");
		const title = root.querySelector("h2")!;
		expect(title.textContent).toBe("Over the sea");
		expect(title.closest("[aria-hidden]")).toBeNull();
	});

	it("renders the fallback, canvas and children on the server", () => {
		const body = renderToString(
			<BgSea preset="moon">
				<h2>Over the sea</h2>
			</BgSea>
		);
		expect(body).toContain("fancy-bg-sea-fallback");
		expect(body).toContain("gradient");
		expect(body).toContain(BG_SEA_PRESETS.moon.accent);
		expect(body).toContain("<canvas");
		expect(body).toContain("Over the sea");
		expect(body).not.toContain("data-ready");
	});
});
