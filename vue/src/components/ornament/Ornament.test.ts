import { ref } from "vue";
import { cleanup, render } from "@testing-library/vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Ornament from "./Ornament.vue";

const engine = { setOptions: vi.fn(), getAngle: vi.fn(() => 0), destroy: vi.fn() };
const create = vi.fn<(...args: unknown[]) => typeof engine | null>(() => engine);
const reduced = vi.hoisted(() => ({ value: false }));

vi.mock("./ornament-core.js", async (original) => ({
	...(await original<typeof import("./ornament-core.js")>()),
	createOrnament: (...args: unknown[]) => create(...args),
}));

vi.mock("../../internals/motion/use-media-query.js", async (original) => ({
	...(await original<typeof import("../../internals/motion/use-media-query.js")>()),
	useReducedMotion: () => ref(reduced.value),
}));

describe("Ornament", () => {
	beforeEach(() => {
		reduced.value = false;
		create.mockClear();
		create.mockImplementation(() => engine);
		engine.setOptions.mockClear();
		engine.destroy.mockClear();
	});

	afterEach(cleanup);

	it("creates one engine on its canvas and root with the props", async () => {
		const { container } = render(Ornament, {
			props: { color: "#9b1c2c", finish: "matte", seed: 4, size: 100, threadLength: 50 },
		});
		await Promise.resolve();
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
		await Promise.resolve();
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

	it("keeps the fallback when the engine cannot start", async () => {
		create.mockImplementation(() => null);
		const { container } = render(Ornament);
		await Promise.resolve();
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

		await rerender({ label: "Red bauble", interactive: false });
		expect(root.getAttribute("role")).toBeNull();
		expect(root.hasAttribute("tabindex")).toBe(false);
		expect(root.getAttribute("aria-hidden")).toBe("true");
	});

	it("goes still and unfocusable under reduced motion", async () => {
		reduced.value = true;
		const { container } = render(Ornament);
		await Promise.resolve();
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
		await rerender({ class: "mx-auto", interactive: false });
		expect(canvas.style.cursor).toBe("");
	});
});
