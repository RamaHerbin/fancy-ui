import { cleanup, render } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const gpu = vi.hoisted(() => ({ start: vi.fn(), draw: vi.fn(() => true) }));
const gl = vi.hoisted(() => ({ draw: vi.fn(), destroy: vi.fn(), create: vi.fn() }));
vi.mock("./particles-hdr.js", () => ({ startParticlesHdr: gpu.start }));
const mark = vi.hoisted(() => ({
	start: vi.fn(),
	create: vi.fn(),
	field: { capacity: 3, light: vi.fn(), refresh: vi.fn(), seek: vi.fn() },
}));
vi.mock("./wordmark-hdr.js", () => ({ startWordmarkHdr: mark.start }));
vi.mock("./wordmark.js", () => ({ createWordmark: mark.create, wordmarkFont: "" }));
vi.mock("./particles.js", () => ({ createParticles: gl.create }));

import HdrLayer, { hdrWanted } from "./HdrLayer.svelte";
import ParticlePlayground from "./ParticlePlayground.svelte";
import ParticleWordmark from "./ParticleWordmark.svelte";

let hdrDisplay = true;
let displayChanged = () => {};
let frames: FrameRequestCallback[] = [];
let intersect: (inside: boolean) => void = () => {};
let time = 0;
const realMatchMedia = window.matchMedia;

function light() {
	let lose = () => {};
	const lost = new Promise<void>((resolve) => (lose = resolve));
	return { lost, lose, destroy: vi.fn(), draw: gpu.draw };
}
let lights: ReturnType<typeof light>[] = [];

/** Dynamic import, start promise and the effects between them. */
async function flush() {
	for (let i = 0; i < 12; i++) {
		await tick();
		await Promise.resolve();
	}
}

async function nextFrame() {
	const due = frames;
	frames = [];
	time += 40;
	for (const callback of due) callback(time);
	await flush();
}

beforeEach(() => {
	hdrDisplay = true;
	frames = [];
	lights = [];
	time = 0;
	vi.clearAllMocks();
	gpu.draw.mockReturnValue(true);
	gpu.start.mockImplementation(async () => {
		const next = light();
		lights.push(next);
		return next;
	});
	gl.create.mockImplementation(() => ({ draw: gl.draw, destroy: gl.destroy }));
	window.matchMedia = ((query: string) => ({
		get matches() {
			return query.includes("dynamic-range") && hdrDisplay;
		},
		addEventListener: (_type: string, listener: () => void) => (displayChanged = listener),
		removeEventListener: () => {},
	})) as never;
	Object.defineProperty(navigator, "gpu", { value: {}, configurable: true });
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
	vi.unstubAllGlobals();
	vi.useRealTimers();
	window.matchMedia = realMatchMedia;
	Reflect.deleteProperty(navigator, "gpu");
	history.replaceState(null, "", "/");
});

describe("probe", () => {
	it.each([
		// WebGPU, HDR display, address, wanted
		[true, true, "/", true],
		[true, true, "/?hdr=on", true],
		[true, true, "/?hdr=off", false],
		[true, false, "/", false],
		[false, true, "/", false],
		[false, false, "/", false],
	])("WebGPU %s, HDR display %s, %s → %s", (webgpu, display, address, wanted) => {
		if (!webgpu) Reflect.deleteProperty(navigator, "gpu");
		hdrDisplay = display;
		history.replaceState(null, "", address);
		expect(hdrWanted()).toBe(wanted);
	});
});

describe("HdrLayer", () => {
	it("has no canvas on an SDR display, and follows the window to an HDR one and back", async () => {
		hdrDisplay = false;
		const { container } = render(HdrLayer, { props: { start: gpu.start, lit: false } });
		await flush();
		expect(container.querySelector("canvas")).toBeNull();
		hdrDisplay = true;
		displayChanged();
		await flush();
		expect(gpu.start).toHaveBeenCalledWith(container.querySelector("canvas"));
		hdrDisplay = false;
		displayChanged();
		await flush();
		expect(container.querySelector("canvas")).toBeNull();
		expect(lights[0].destroy).toHaveBeenCalledTimes(1);
	});

	it.each([
		["resolves null", async () => null],
		[
			"throws",
			async () => {
				throw new Error("refused");
			},
		],
	])("drops its canvas when the renderer %s", async (_name, start) => {
		const { container } = render(HdrLayer, { props: { start, lit: false } });
		await flush();
		expect(container.querySelector("canvas")).toBeNull();
	});

	it("starts again after a loss, three times, then gives up", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const { container } = render(HdrLayer, { props: { start: gpu.start, lit: false } });
		await flush();
		for (let attempt = 1; attempt <= 3; attempt++) {
			lights.at(-1)!.lose();
			await flush();
			expect(gpu.start).toHaveBeenCalledTimes(attempt);
			vi.advanceTimersByTime(600 * attempt);
			await flush();
			expect(gpu.start).toHaveBeenCalledTimes(attempt + 1);
		}
		lights.at(-1)!.lose();
		await flush();
		expect(container.querySelector("canvas")).toBeNull();
	});

	it("destroys a renderer that arrives after unmount", async () => {
		let arrive: (value: ReturnType<typeof light>) => void = () => {};
		const start = () => new Promise<ReturnType<typeof light>>((resolve) => (arrive = resolve));
		const { unmount } = render(HdrLayer, { props: { start, lit: false } });
		await flush();
		unmount();
		const late = light();
		arrive(late);
		await flush();
		expect(late.destroy).toHaveBeenCalledTimes(1);
	});
});

describe("ParticlePlayground", () => {
	async function mount() {
		const view = render(ParticlePlayground);
		intersect(true);
		// The renderer is loaded on demand.
		await vi.waitFor(async () => {
			await flush();
			if (hdrDisplay) expect(lights).toHaveLength(1);
		});
		return {
			...view,
			sdr: () => view.container.querySelector<HTMLCanvasElement>(".field canvas")!,
			hdr: () => view.container.querySelector(".light canvas"),
		};
	}

	it("draws in SDR only when the display is SDR", async () => {
		hdrDisplay = false;
		const view = await mount();
		await nextFrame();
		expect(gl.draw).toHaveBeenCalledTimes(1);
		expect(view.hdr()).toBeNull();
		expect(view.sdr().classList.contains("unlit")).toBe(false);
		expect(gpu.start).not.toHaveBeenCalled();
	});

	it("hands the same frame state to the HDR renderer and stops drawing in SDR", async () => {
		const view = await mount();
		await nextFrame();
		await nextFrame();
		expect(gpu.draw).toHaveBeenCalledTimes(2);
		expect(gl.draw).not.toHaveBeenCalled();
		expect(view.hdr()!.hasAttribute("data-hdr")).toBe(true);
		expect(view.sdr().classList.contains("unlit")).toBe(true);
	});

	it("returns to SDR in the same frame when the HDR draw fails", async () => {
		const view = await mount();
		await nextFrame();
		gpu.draw.mockReturnValue(false);
		await nextFrame();
		expect(gl.draw).toHaveBeenCalledTimes(1);
		expect(view.sdr().classList.contains("unlit")).toBe(false);
		expect(view.hdr()!.hasAttribute("data-hdr")).toBe(false);
	});

	it("has no loop offscreen, and neither canvas while motion is paused", async () => {
		const view = await mount();
		await nextFrame();
		intersect(false);
		await flush();
		expect(frames).toHaveLength(0);
		intersect(true);
		await flush();
		expect(frames).toHaveLength(1);
		await view.rerender({ paused: true });
		await flush();
		expect(frames).toHaveLength(0);
		expect(view.container.querySelector("canvas")).toBeNull();
		expect(lights[0].destroy).toHaveBeenCalledTimes(1);
	});

	it("shows the still while the WebGL context is lost, and draws again once restored", async () => {
		hdrDisplay = false;
		const view = await mount();
		await nextFrame();
		expect(view.container.querySelector("img")).toBeNull();
		const lost = new Event("webglcontextlost", { cancelable: true });
		view.sdr().dispatchEvent(lost);
		await flush();
		expect(lost.defaultPrevented).toBe(true);
		expect(frames).toHaveLength(0);
		expect(view.container.querySelector("img")).not.toBeNull();
		view.sdr().dispatchEvent(new Event("webglcontextrestored"));
		await flush();
		await nextFrame();
		expect(gl.draw).toHaveBeenCalledTimes(2);
		expect(view.container.querySelector("img")).toBeNull();
	});
});

describe("ParticleWordmark", () => {
	it("hands its figure to the light, and draws again when the palette changes", async () => {
		Object.defineProperty(document, "fonts", {
			value: { load: async () => [] },
			configurable: true,
		});
		let onLit: (shown: unknown) => void = () => {};
		mark.create.mockImplementation(async (_canvas, _signal, listener) => {
			onLit = listener;
			return mark.field;
		});
		const running = light();
		mark.start.mockResolvedValue(running);

		const view = render(ParticleWordmark, { props: { progress: 1, paused: false, palette: 0 } });
		const canvas = () => view.container.querySelector(".wordmark canvas")!;
		intersect(true);
		await vi.waitFor(async () => {
			await flush();
			expect(mark.field.light).toHaveBeenLastCalledWith(running);
		});
		expect(canvas().classList.contains("unlit")).toBe(false);
		onLit(running);
		await flush();
		expect(canvas().classList.contains("unlit")).toBe(true);

		mark.field.refresh.mockClear();
		await view.rerender({ palette: 1 });
		await flush();
		expect(mark.field.refresh).toHaveBeenCalledTimes(1);

		// The display left HDR: the figure is told to paint in SDR again.
		hdrDisplay = false;
		displayChanged();
		await flush();
		expect(mark.field.light).toHaveBeenLastCalledWith(undefined);
		expect(canvas().classList.contains("unlit")).toBe(false);
		Reflect.deleteProperty(document, "fonts");
	});
});
