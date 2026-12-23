import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWordmark } from "./wordmark.js";
import type { WordmarkHdr } from "./wordmark-hdr.js";

const putImageData = vi.fn();
const onLit = vi.fn();
let frames = new Map<number, FrameRequestCallback>();
let id = 0;
let time = 0;
let controller: AbortController;

function nextFrame() {
	const due = [...frames.values()];
	frames.clear();
	time += 16;
	for (const callback of due) callback(time);
}

/** Runs frames until the figure stops asking for them. */
function settle() {
	let drawn = 0;
	while (frames.size) {
		if (++drawn > 500) throw new Error("the wordmark never settles");
		nextFrame();
	}
	return drawn;
}

function fakeLight() {
	return {
		rising: false,
		lost: new Promise<void>(() => {}),
		destroy: vi.fn(),
		clear: vi.fn(),
		push: vi.fn(),
		draw: vi.fn(() => true),
	} satisfies WordmarkHdr;
}

/** A settled wordmark whose letters are one solid block. */
async function mount() {
	const canvas = document.createElement("canvas");
	const field = await createWordmark(canvas, controller.signal, onLit);
	field!.seek(1);
	settle();
	vi.clearAllMocks();
	return field!;
}

beforeEach(() => {
	frames = new Map();
	controller = new AbortController();
	const pixels = (width: number, height: number) => ({
		width,
		height,
		data: new Uint8ClampedArray(width * height * 4),
	});
	const context = {
		measureText: () => ({
			actualBoundingBoxLeft: 0,
			actualBoundingBoxRight: 1250,
			actualBoundingBoxAscent: 300,
			actualBoundingBoxDescent: 0,
		}),
		translate: () => {},
		scale: () => {},
		fillText: () => {},
		getImageData: (_x: number, _y: number, width: number, height: number) => {
			const image = pixels(width, height);
			for (let y = 200; y < 260; y++) {
				image.data.fill(255, (y * width + 600) * 4, (y * width + 700) * 4);
			}
			return image;
		},
		createImageData: pixels,
		putImageData,
	};
	vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
	vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
		frames.set(++id, callback);
		return id;
	});
	vi.stubGlobal("cancelAnimationFrame", (handle: number) => frames.delete(handle));
});

afterEach(() => {
	controller.abort();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

describe("wordmark hand-off", () => {
	it("sends its grains to the light and leaves the SDR canvas alone", async () => {
		const field = await mount();
		const light = fakeLight();
		field.light(light);
		expect(settle()).toBe(1);
		expect(light.clear).toHaveBeenCalledTimes(1);
		expect(light.push.mock.calls.length).toBeGreaterThan(100);
		expect(light.draw).toHaveBeenCalledTimes(1);
		expect(onLit).toHaveBeenLastCalledWith(light);
		expect(putImageData).not.toHaveBeenCalled();
	});

	it("keeps drawing while the light comes up, then stops", async () => {
		const field = await mount();
		const light = { ...fakeLight(), rising: true };
		field.light(light);
		for (let i = 0; i < 5; i++) nextFrame();
		expect(light.draw).toHaveBeenCalledTimes(5);
		expect(frames.size).toBe(1);
		light.rising = false;
		expect(settle()).toBe(1);
	});

	it("paints in SDR on the next frame when a draw fails", async () => {
		const field = await mount();
		const light = fakeLight();
		field.light(light);
		settle();
		onLit.mockClear();
		light.draw.mockReturnValue(false);
		field.refresh();
		nextFrame();
		// Not reported as lit in the frame that failed: nothing was painted yet.
		expect(onLit).not.toHaveBeenCalled();
		expect(putImageData).not.toHaveBeenCalled();
		nextFrame();
		expect(putImageData).toHaveBeenCalledTimes(1);
		expect(onLit).toHaveBeenLastCalledWith(undefined);
		expect(frames.size).toBe(0);
	});

	it("repaints in SDR when the light is taken away", async () => {
		const field = await mount();
		const light = fakeLight();
		field.light(light);
		settle();
		light.draw.mockClear();
		field.light(undefined);
		expect(settle()).toBe(1);
		expect(putImageData).toHaveBeenCalledTimes(1);
		expect(light.draw).not.toHaveBeenCalled();
		expect(onLit).toHaveBeenLastCalledWith(undefined);
	});

	it("draws one frame for a refresh while idle, however often it is asked", async () => {
		const field = await mount();
		const light = fakeLight();
		field.light(light);
		settle();
		light.draw.mockClear();
		field.refresh();
		field.refresh();
		expect(frames.size).toBe(1);
		expect(settle()).toBe(1);
		expect(light.draw).toHaveBeenCalledTimes(1);
	});
});
