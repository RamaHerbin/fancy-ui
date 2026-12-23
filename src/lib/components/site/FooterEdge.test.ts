import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EdgePose } from "./footer-edge-hdr.js";

const gpu = vi.hoisted(() => ({ start: vi.fn() }));
vi.mock("./footer-edge-hdr.js", () => ({ startEdgeHdr: gpu.start }));

import { createMotionState } from "$lib/stores/motion.svelte.js";
import SiteFooter from "./SiteFooter.svelte";

const motion = createMotionState();
let hdrDisplay = true;
let frames: FrameRequestCallback[] = [];
let intersect: (inside: boolean) => void = () => {};
let time = 0;
let lose = () => {};
let light: ReturnType<typeof fakeLight>;
const realMatchMedia = window.matchMedia;

function fakeLight() {
	return {
		rising: false,
		lost: new Promise<void>((resolve) => (lose = resolve)),
		destroy: vi.fn(),
		draw: vi.fn((_pose: EdgePose) => true),
	};
}

async function flush() {
	for (let i = 0; i < 12; i++) {
		await tick();
		await Promise.resolve();
	}
}

/** Runs frames until the light stops asking for them. */
async function settle() {
	let drawn = 0;
	while (frames.length) {
		if (++drawn > 300) throw new Error("the light never settles");
		const due = frames;
		frames = [];
		time += 16;
		for (const callback of due) callback(time);
		await flush();
	}
	return drawn;
}

async function mount() {
	const { container } = render(SiteFooter);
	const footer = container.querySelector("footer")!;
	intersect(true);
	if (hdrDisplay && !motion.paused) {
		await vi.waitFor(async () => {
			await flush();
			expect(gpu.start).toHaveBeenCalled();
		});
	}
	await flush();
	await settle();
	return {
		footer,
		x: () =>
			parseFloat(container.querySelector<HTMLElement>(".edge")!.style.getPropertyValue("--x")),
		canvas: () => container.querySelector("canvas"),
	};
}

const move = (footer: Element, clientX: number, pointerType = "mouse") => {
	const event = new MouseEvent("pointermove", { clientX, bubbles: true });
	Object.defineProperty(event, "pointerType", { value: pointerType });
	return fireEvent(footer, event);
};

beforeEach(() => {
	hdrDisplay = true;
	frames = [];
	time = 0;
	vi.clearAllMocks();
	gpu.start.mockImplementation(async () => (light = fakeLight()));
	window.matchMedia = ((query: string) => ({
		matches: query.includes("dynamic-range") && hdrDisplay,
		addEventListener: () => {},
		removeEventListener: () => {},
	})) as never;
	Object.defineProperty(navigator, "gpu", { value: {}, configurable: true });
	// The brand mark is the only laid out element: centred on 100, 50.
	vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		return this.hasAttribute("data-brand-mark")
			? new DOMRect(90, 40, 20, 20)
			: new DOMRect(0, 0, 0, 0);
	});
	vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
	vi.stubGlobal("cancelAnimationFrame", () => (frames = []));
	vi.stubGlobal(
		"IntersectionObserver",
		class {
			constructor(callback: (entries: object[]) => void) {
				intersect = (isIntersecting) => callback([{ isIntersecting }]);
			}
			observe() {}
			disconnect() {}
		}
	);
});

afterEach(() => {
	cleanup();
	if (motion.userPaused) motion.toggle();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	window.matchMedia = realMatchMedia;
	Reflect.deleteProperty(navigator, "gpu");
});

describe("footer edge light", () => {
	it("is CSS alone on an SDR display, and still follows the pointer", async () => {
		hdrDisplay = false;
		const view = await mount();
		expect(gpu.start).not.toHaveBeenCalled();
		expect(view.canvas()).toBeNull();
		expect(view.x()).toBe(100);
		await move(view.footer, 700);
		expect(await settle()).toBeGreaterThan(5);
		expect(view.x()).toBe(700);
	});

	it("hands the canvas the pose of the CSS light, and rests over the brand mark", async () => {
		const view = await mount();
		expect(light.draw.mock.lastCall![0]).toMatchObject({ x: 100, mark: { x: 100, y: 50, r: 10 } });
		expect(view.canvas()!.hasAttribute("data-hdr")).toBe(true);
		await move(view.footer, 700);
		await settle();
		expect(light.draw.mock.lastCall![0].x).toBe(700);
		await fireEvent.pointerLeave(view.footer);
		await settle();
		expect(light.draw.mock.lastCall![0].x).toBe(100);
		expect(view.x()).toBe(100);
	});

	it("runs no loop at rest, but keeps drawing while its light comes up", async () => {
		gpu.start.mockImplementation(async () => (light = { ...fakeLight(), rising: true }));
		render(SiteFooter);
		intersect(true);
		await vi.waitFor(async () => {
			await flush();
			expect(gpu.start).toHaveBeenCalled();
		});
		for (let i = 0; i < 5; i++) {
			const due = frames;
			frames = [];
			for (const callback of due) callback((time += 16));
			await flush();
		}
		expect(frames).toHaveLength(1);
		light.rising = false;
		await settle();
		expect(frames).toHaveLength(0);
	});

	it("ignores touch, which has no hover to follow", async () => {
		const view = await mount();
		await move(view.footer, 700, "touch");
		expect(frames).toHaveLength(0);
		expect(view.x()).toBe(100);
	});

	it("leaves the CSS light when a draw fails or the display is lost", async () => {
		const view = await mount();
		light.draw.mockReturnValue(false);
		await move(view.footer, 700);
		await settle();
		expect(view.canvas()!.hasAttribute("data-hdr")).toBe(false);
		expect(view.x()).toBe(700);
		const { destroy } = light;
		lose();
		await flush();
		expect(destroy).toHaveBeenCalledTimes(1);
	});

	it("drops the canvas offscreen", async () => {
		const view = await mount();
		intersect(false);
		await flush();
		await settle();
		expect(view.canvas()).toBeNull();
		expect(light.destroy).toHaveBeenCalledTimes(1);
	});

	it("goes back to rest without a canvas when motion is paused", async () => {
		const view = await mount();
		await move(view.footer, 700);
		await settle();
		motion.toggle();
		await flush();
		expect(await settle()).toBe(1);
		expect(view.canvas()).toBeNull();
		expect(view.x()).toBe(100);
		await move(view.footer, 700);
		expect(frames).toHaveLength(0);
	});
});
