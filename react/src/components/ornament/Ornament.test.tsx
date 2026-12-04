import { StrictMode } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Ornament } from "./Ornament.js";

const engine = { setOptions: vi.fn(), getAngle: vi.fn(() => 0), destroy: vi.fn() };
const create = vi.fn<(...args: unknown[]) => typeof engine | null>(() => engine);
const reduced = vi.hoisted(() => ({ value: false }));

vi.mock("./ornament-core.js", async (original) => ({
	...(await original<typeof import("./ornament-core.js")>()),
	createOrnament: (...args: unknown[]) => create(...args),
}));

vi.mock("../../internals/motion/media-query.js", async (original) => ({
	...(await original<typeof import("../../internals/motion/media-query.js")>()),
	useReducedMotion: () => reduced.value,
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

	it("creates one engine on its canvas and root with the props, keeping the context", () => {
		const { container } = render(
			<Ornament color="#9b1c2c" finish="matte" seed={4} size={100} threadLength={50} />
		);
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
			releaseContext: false,
		});
		expect(root.hasAttribute("data-ready")).toBe(true);
		expect(root.querySelector(".fancy-ornament-fallback")).toBeNull();
		expect(root.style.width).toBe("200px");
	});

	it("forwards a prop change without rebuilding the engine", () => {
		const { rerender } = render(<Ornament glow={0.5} />);
		engine.setOptions.mockClear();
		rerender(<Ornament glow={0.9} band="dots" seed={9} />);
		expect(create).toHaveBeenCalledTimes(1);
		expect(engine.setOptions).toHaveBeenLastCalledWith(
			expect.objectContaining({ glow: 0.9, band: "dots" })
		);
	});

	it("destroys the engine on unmount", () => {
		const { unmount } = render(<Ornament />);
		unmount();
		expect(engine.destroy).toHaveBeenCalledTimes(1);
	});

	it("ends Strict Mode's double mount with exactly one live engine", () => {
		const { unmount } = render(
			<StrictMode>
				<Ornament />
			</StrictMode>
		);
		expect(create.mock.calls.length - engine.destroy.mock.calls.length).toBe(1);
		unmount();
		expect(create.mock.calls.length).toBe(engine.destroy.mock.calls.length);
	});

	it("keeps the fallback when the engine cannot start", () => {
		create.mockImplementation(() => null);
		const { container } = render(<Ornament />);
		const root = container.querySelector(".fancy-ornament")!;
		expect(root.hasAttribute("data-ready")).toBe(false);
		expect(root.querySelector(".fancy-ornament-fallback")).not.toBeNull();
	});

	it("is a focusable, named button while interactive, and decorative otherwise", () => {
		const { container, rerender } = render(<Ornament label="Red bauble" />);
		const root = container.querySelector<HTMLElement>(".fancy-ornament")!;
		expect(root.getAttribute("role")).toBe("button");
		expect(root.getAttribute("aria-label")).toBe("Red bauble");
		expect(root.tabIndex).toBe(0);
		expect(root.hasAttribute("aria-hidden")).toBe(false);
		expect(container.querySelector("canvas")!.getAttribute("aria-hidden")).toBe("true");

		rerender(<Ornament label="Red bauble" interactive={false} />);
		expect(root.getAttribute("role")).toBeNull();
		expect(root.hasAttribute("tabindex")).toBe(false);
		expect(root.getAttribute("aria-hidden")).toBe("true");
	});

	it("goes still and unfocusable under reduced motion", () => {
		reduced.value = true;
		const { container } = render(<Ornament />);
		const [, options] = create.mock.calls[0] as [unknown, Record<string, unknown>];
		expect(options.reducedMotion).toBe(true);
		const root = container.querySelector(".fancy-ornament")!;
		expect(root.hasAttribute("tabindex")).toBe(false);
		expect(root.getAttribute("aria-hidden")).toBe("true");
	});

	it("merges a custom class and only offers the grab cursor when interactive", () => {
		const { container, rerender } = render(<Ornament className="mx-auto" />);
		expect(container.querySelector(".fancy-ornament")!.classList.contains("mx-auto")).toBe(true);
		const canvas = container.querySelector("canvas")!;
		expect(canvas.style.cursor).toBe("grab");
		rerender(<Ornament className="mx-auto" interactive={false} />);
		expect(canvas.style.cursor).toBe("");
	});
});
