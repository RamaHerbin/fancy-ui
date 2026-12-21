import { cleanup, render } from "@testing-library/vue";
import { h, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BgSea from "./BgSea.vue";

const engine = {
	setOptions: vi.fn(),
	resize: vi.fn(),
	getTime: vi.fn(() => 0),
	destroy: vi.fn(),
};
const create = vi.fn<(...args: unknown[]) => typeof engine | null>(() => engine);

vi.mock("./bg-sea-core.js", async (original) => ({
	...(await original<typeof import("./bg-sea-core")>()),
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

const heading = () => h("h2", "Over the sea");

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

	it("creates one engine on its canvas with the props", async () => {
		const { container } = render(BgSea, {
			props: { preset: "noon", seed: 7, glint: 2, quality: "low" },
		});
		await nextTick();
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
		});
		const root = container.querySelector(".fancy-bg-sea")!;
		expect(root.hasAttribute("data-ready")).toBe(true);
		expect(root.querySelector(".fancy-bg-sea-fallback")).toBeNull();
	});

	it("forwards a prop change without rebuilding the engine", async () => {
		const { rerender } = render(BgSea, { props: { speed: 1 } });
		engine.setOptions.mockClear();
		await rerender({ speed: 2, paused: true, colors: { face: "#334455" }, seed: 3, tilt: 4 });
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

	it("passes reduced motion to the engine", () => {
		stubReducedMotion(true);
		render(BgSea);
		const options = create.mock.calls[0]![1] as Record<string, unknown>;
		expect(options.reducedMotion).toBe(true);
	});

	it("destroys the engine on unmount", () => {
		const { unmount } = render(BgSea);
		unmount();
		expect(engine.destroy).toHaveBeenCalledTimes(1);
	});

	it("keeps the palette fallback when the engine cannot start", () => {
		create.mockImplementation(() => null);
		const { container } = render(BgSea, { props: { colors: { accent: "#abcdef" } } });
		const root = container.querySelector(".fancy-bg-sea")!;
		expect(root.hasAttribute("data-ready")).toBe(false);
		const fallback = root.querySelector<HTMLElement>(".fancy-bg-sea-fallback")!;
		expect(fallback).not.toBeNull();
		expect(fallback.getAttribute("aria-hidden")).toBe("true");
		// The jsdom style parser drops multi-gradient values, so the painted
		// background itself is covered by the SSR test.
	});

	it("hides the canvas from assistive tech, keeps children readable, merges a class", () => {
		const { container } = render(BgSea, {
			props: { class: "rounded-xl" },
			slots: { default: heading },
		});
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
});
