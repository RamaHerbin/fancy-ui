import { cleanup, render } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Ornament from "./Ornament.svelte";

const engine = { setOptions: vi.fn(), getAngle: vi.fn(() => 0), destroy: vi.fn() };
const create = vi.fn<(...args: unknown[]) => typeof engine | null>(() => engine);

vi.mock("./ornament-core.js", async (original) => ({
	...(await original<typeof import("./ornament-core")>()),
	createOrnament: (...args: unknown[]) => create(...args),
}));

function stubReducedMotion(matches: boolean) {
	vi.stubGlobal(
		"matchMedia",
		vi.fn((query: string) => ({
			matches,
			media: query,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		}))
	);
}

describe("Ornament", () => {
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

	it("creates one engine on its canvas and root with the props", () => {
		const { container } = render(Ornament, {
			props: { color: "#9b1c2c", finish: "matte", seed: 4, size: 100, threadLength: 50 },
		});
		expect(create).toHaveBeenCalledTimes(1);
		const [elements, options] = create.mock.calls[0] as [
			{ canvas: HTMLCanvasElement; root: HTMLElement },
			Record<string, unknown>,
		];
		const root = container.querySelector<HTMLElement>(".fancy-ornament")!;
		expect(elements.canvas).toBe(container.querySelector("canvas"));
		expect(elements.root).toBe(root);
		expect(options).toMatchObject({
			color: "#9b1c2c",
			finish: "matte",
			seed: 4,
			interactive: true,
			reducedMotion: false,
		});
		expect(root.hasAttribute("data-ready")).toBe(true);
		expect(root.querySelector(".fancy-ornament-fallback")).toBeNull();
		expect(root.style.width).toBe("200px");
	});

	it("forwards a prop change without rebuilding the engine", async () => {
		const { rerender } = render(Ornament, { props: { glow: 0.5 } });
		engine.setOptions.mockClear();
		await rerender({ glow: 0.9, band: "dots", seed: 9 });
		expect(create).toHaveBeenCalledTimes(1);
		expect(engine.setOptions).toHaveBeenLastCalledWith(
			expect.objectContaining({ glow: 0.9, band: "dots" })
		);
	});

	it("destroys the engine on unmount", () => {
		const { unmount } = render(Ornament);
		unmount();
		expect(engine.destroy).toHaveBeenCalledTimes(1);
	});

	it("keeps the fallback when the engine cannot start", () => {
		create.mockImplementation(() => null);
		const { container } = render(Ornament);
		const root = container.querySelector(".fancy-ornament")!;
		expect(root.hasAttribute("data-ready")).toBe(false);
		expect(root.querySelector(".fancy-ornament-fallback")).not.toBeNull();
	});

	it("is a focusable, named button while interactive, and decorative otherwise", async () => {
		const { container, rerender } = render(Ornament, { props: { label: "Red bauble" } });
		const root = container.querySelector<HTMLElement>(".fancy-ornament")!;
		expect(root.getAttribute("role")).toBe("button");
		expect(root.getAttribute("aria-label")).toBe("Red bauble");
		expect(root.tabIndex).toBe(0);
		expect(root.hasAttribute("aria-hidden")).toBe(false);
		expect(container.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");

		await rerender({ interactive: false });
		expect(root.getAttribute("role")).toBeNull();
		expect(root.hasAttribute("tabindex")).toBe(false);
		expect(root.getAttribute("aria-hidden")).toBe("true");
	});

	it("goes still and unfocusable under reduced motion", () => {
		stubReducedMotion(true);
		const { container } = render(Ornament);
		const [, options] = create.mock.calls[0] as [unknown, Record<string, unknown>];
		expect(options.reducedMotion).toBe(true);
		const root = container.querySelector(".fancy-ornament")!;
		expect(root.hasAttribute("tabindex")).toBe(false);
		expect(root.getAttribute("aria-hidden")).toBe("true");
	});

	it("merges a custom class and only offers the grab cursor when interactive", async () => {
		const { container, rerender } = render(Ornament, { props: { class: "mx-auto" } });
		expect(container.querySelector(".fancy-ornament")!.classList.contains("mx-auto")).toBe(true);
		const canvas = container.querySelector("canvas")!;
		expect(canvas.style.cursor).toBe("grab");
		await rerender({ interactive: false });
		expect(canvas.style.cursor).toBe("");
	});
});
