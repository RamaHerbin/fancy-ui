import { StrictMode } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StringLights } from "./StringLights.js";
import { reservedHeight } from "./string-lights-core.js";

const engine = { setOptions: vi.fn(), destroy: vi.fn() };
let onResize: ((width: number) => void) | undefined;
function startEngine(_elements: unknown, options: unknown) {
	onResize = (options as { onResize?: (width: number) => void }).onResize;
	return engine;
}
const create = vi.fn<(...args: unknown[]) => typeof engine | null>(startEngine);

vi.mock("./string-lights-core.js", async (original) => ({
	...(await original<typeof import("./string-lights-core.js")>()),
	createStringLights: (...args: unknown[]) => create(...args),
}));

function setReducedMotion(matches: boolean) {
	window.matchMedia = vi.fn().mockImplementation((query: string) => ({
		matches,
		media: query,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
	})) as unknown as typeof window.matchMedia;
}

describe("StringLights", () => {
	beforeEach(() => {
		create.mockClear();
		create.mockImplementation(startEngine);
		engine.destroy.mockClear();
		onResize = undefined;
		setReducedMotion(false);
	});

	afterEach(cleanup);

	it("renders one socket, glass and light per bulb on a wire, at the reserved height", () => {
		const { container } = render(<StringLights count={6} sag={30} size={10} />);
		const root = container.querySelector<HTMLElement>(".fancy-string-lights")!;
		expect(root.querySelectorAll(".fancy-string-lights-bulb")).toHaveLength(6);
		expect(root.querySelectorAll(".fancy-string-lights-halo")).toHaveLength(6);
		expect(root.querySelector(".fancy-string-lights-wire path")?.getAttribute("d")).toMatch(/^M0 /);
		expect(root.style.height).toBe(`${reservedHeight(30, 10)}px`);
		expect(root.getAttribute("data-pattern")).toBe("wave");
	});

	it("is decorative and merges a custom class", () => {
		const { container } = render(<StringLights className="mt-4" />);
		const root = container.querySelector(".fancy-string-lights")!;
		expect(root.getAttribute("aria-hidden")).toBe("true");
		expect(root.getAttribute("role")).toBeNull();
		expect(root.classList.contains("mt-4")).toBe(true);
	});

	it("starts one width observer on its root and lays out for the measured width", () => {
		const { container } = render(<StringLights count={4} />);
		expect(create).toHaveBeenCalledTimes(1);
		const root = container.querySelector(".fancy-string-lights")!;
		expect((create.mock.calls[0]?.[0] as { root: HTMLElement }).root).toBe(root);
		const height = root.querySelector("svg")!.getAttribute("viewBox")!.split(" ")[3];
		act(() => onResize?.(300));
		expect(root.querySelector("svg")!.getAttribute("viewBox")).toBe(`0 0 300 ${height}`);
	});

	it("updates live props without starting a second observer", () => {
		const { container, rerender } = render(<StringLights count={4} />);
		rerender(<StringLights count={9} pattern="twinkle" colors={["#f00", "#0f0"]} />);
		expect(create).toHaveBeenCalledTimes(1);
		const root = container.querySelector(".fancy-string-lights")!;
		expect(root.querySelectorAll(".fancy-string-lights-bulb")).toHaveLength(9);
		expect(root.getAttribute("data-pattern")).toBe("twinkle");
		const second = root.querySelectorAll<HTMLElement>(".fancy-string-lights-bulb")[1]!;
		expect(second.style.getPropertyValue("--sl-color")).toBe("#0f0");
	});

	it("disconnects the observer on unmount", () => {
		const { unmount } = render(<StringLights />);
		unmount();
		expect(engine.destroy).toHaveBeenCalledTimes(1);
	});

	it("ends Strict Mode's double mount with exactly one live observer", () => {
		const { unmount } = render(
			<StrictMode>
				<StringLights />
			</StrictMode>
		);
		expect(create.mock.calls.length - engine.destroy.mock.calls.length).toBe(1);
		unmount();
		expect(create.mock.calls.length).toBe(engine.destroy.mock.calls.length);
	});

	it("holds every bulb steady under reduced motion", () => {
		setReducedMotion(true);
		const { container } = render(<StringLights pattern="twinkle" />);
		const root = container.querySelector(".fancy-string-lights")!;
		expect(root.getAttribute("data-pattern")).toBe("steady");
	});

	it("keeps the fallback layout when the width cannot be observed", () => {
		create.mockImplementation(() => null);
		const { container } = render(<StringLights count={5} />);
		const root = container.querySelector(".fancy-string-lights")!;
		expect(root.querySelectorAll(".fancy-string-lights-bulb")).toHaveLength(5);
		expect(root.querySelector("svg")!.getAttribute("viewBox")).toMatch(/^0 0 640 /);
	});
});
