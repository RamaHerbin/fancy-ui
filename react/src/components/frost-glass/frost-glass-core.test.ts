import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	blurLayerDeclarations,
	blurLayerStyle,
	clampCoverage,
	coolHeat,
	createFrostGlass,
	createHeatGrid,
	depositHeat,
	fallbackBackground,
	fallbackMask,
	frostAmount,
	growthProgress,
	HEAT_CELL,
	HEAT_MAX_CELLS,
	mulberry32,
	parseHexColor,
	valueNoise,
} from "./frost-glass-core";

const FALLBACK = [0.1, 0.2, 0.3] as const;

describe("parseHexColor", () => {
	it("reads the long and the short form", () => {
		expect(parseHexColor("#ff0000", FALLBACK)).toEqual([1, 0, 0]);
		expect(parseHexColor("#0f0", FALLBACK)).toEqual([0, 1, 0]);
		expect(parseHexColor("  0000FF ", FALLBACK)).toEqual([0, 0, 1]);
	});

	it("falls back on anything else, as a fresh array", () => {
		for (const bad of [undefined, "", "ice", "#12", "#gggggg", "rgb(1,2,3)"]) {
			const out = parseHexColor(bad, FALLBACK);
			expect(out).toEqual([0.1, 0.2, 0.3]);
			expect(out).not.toBe(FALLBACK);
		}
	});
});

describe("growthProgress", () => {
	it("is grown at once for no growth or a bad value", () => {
		expect(growthProgress(0, 0)).toBe(1);
		expect(growthProgress(0, -2)).toBe(1);
		expect(growthProgress(0, Number.NaN)).toBe(1);
	});

	it("rises fast, settles, and stops at exactly 1", () => {
		expect(growthProgress(0, 2)).toBe(0);
		const early = growthProgress(0.5, 2);
		const late = growthProgress(1.5, 2) - growthProgress(1, 2);
		expect(early).toBeGreaterThan(0.25);
		expect(late).toBeLessThan(early);
		expect(growthProgress(2, 2)).toBe(1);
		expect(growthProgress(9, 2)).toBe(1);
	});
});

describe("frostAmount", () => {
	it("is full at the edge, none past the front, and none without reach", () => {
		expect(frostAmount(0, 0.45)).toBe(1);
		expect(frostAmount(0.45, 0.45)).toBe(0);
		expect(frostAmount(0.8, 0.45)).toBe(0);
		expect(frostAmount(0, 0)).toBe(0);
		const mid = frostAmount(0.3, 0.45);
		expect(mid).toBeGreaterThan(0);
		expect(mid).toBeLessThan(1);
	});
});

describe("clampCoverage", () => {
	it("keeps coverage in 0..1", () => {
		expect(clampCoverage(-1)).toBe(0);
		expect(clampCoverage(0.4)).toBe(0.4);
		expect(clampCoverage(3)).toBe(1);
		expect(clampCoverage(Number.NaN)).toBe(0);
	});
});

describe("CSS stand-ins", () => {
	it("leave the centre clear in proportion to the coverage", () => {
		expect(fallbackBackground("#ffffff", 0.4)).toContain("transparent 60%");
		expect(fallbackBackground("#ffffff", 0.4)).toContain("rgb(255 255 255 / 0.3) 100%");
		expect(fallbackMask(0.25)).toContain("transparent 75%");
	});

	it("hide the blur layer when blur is off", () => {
		expect(blurLayerDeclarations(0, 0.5)).toEqual([["display", "none"]]);
		expect(blurLayerStyle(Number.NaN, 0.5)).toBe("display: none");
	});

	it("blur behind a mask the engine can replace", () => {
		const style = blurLayerStyle(4, 0.5);
		expect(style).toContain("backdrop-filter: blur(4px)");
		expect(style).toContain("-webkit-backdrop-filter: blur(4px)");
		expect(style).toContain("mask-image: var(--fancy-frost-mask, radial-gradient(");
	});
});

describe("heat grid", () => {
	it("sizes cells to the pane and caps their number", () => {
		const small = createHeatGrid(160, 80);
		expect(small.cell).toBe(HEAT_CELL);
		expect(small.cols).toBe(Math.ceil(160 / HEAT_CELL));
		expect(small.rows).toBe(Math.ceil(80 / HEAT_CELL));
		const large = createHeatGrid(4000, 1000);
		expect(large.cols).toBeLessThanOrEqual(HEAT_MAX_CELLS);
		expect(large.data.length).toBe(large.cols * large.rows);
		expect(createHeatGrid(0, 0).data.length).toBe(1);
	});

	it("warms a soft spot that never passes 1", () => {
		const grid = createHeatGrid(200, 200);
		for (let i = 0; i < 10; i++) depositHeat(grid, 100, 100, 100, 100, 24, 0.9);
		const centre =
			grid.data[Math.floor(100 / grid.cell) * grid.cols + Math.floor(100 / grid.cell)]!;
		expect(centre).toBe(1);
		expect(grid.data[0]).toBe(0);
		expect(Math.max(...grid.data)).toBeLessThanOrEqual(1);
	});

	it("warms the whole of a stroke, not just its ends", () => {
		const grid = createHeatGrid(400, 100);
		depositHeat(grid, 20, 50, 380, 50, 20, 0.8);
		const row = Math.floor(50 / grid.cell);
		for (const x of [40, 200, 360]) {
			expect(grid.data[row * grid.cols + Math.floor(x / grid.cell)]!).toBeGreaterThan(0);
		}
	});

	it("ignores an empty brush", () => {
		const grid = createHeatGrid(100, 100);
		depositHeat(grid, 50, 50, 60, 60, 0, 1);
		depositHeat(grid, 50, 50, 60, 60, 20, 0);
		expect(grid.data.every((v) => v === 0)).toBe(true);
	});

	it("cools a melted cell back to exactly 0 in `refreeze` seconds", () => {
		const grid = createHeatGrid(16, 16);
		grid.data.fill(1);
		let warm = true;
		let seconds = 0;
		while (warm && seconds < 10) {
			warm = coolHeat(grid, 0.05, 2);
			seconds += 0.05;
		}
		expect(Math.abs(seconds - 2)).toBeLessThan(0.11);
		expect(grid.data.every((v) => v === 0)).toBe(true);
		grid.data.fill(1);
		expect(coolHeat(grid, 0.01, 0)).toBe(false);
	});
});

describe("noise and seeds", () => {
	it("repeats for a seed and stays in 0..1", () => {
		const a = mulberry32(7);
		const b = mulberry32(7);
		for (let i = 0; i < 20; i++) {
			const value = a();
			expect(value).toBe(b());
			expect(value).toBeGreaterThanOrEqual(0);
			expect(value).toBeLessThan(1);
		}
		for (let i = 0; i < 50; i++) {
			const n = valueNoise(i * 0.37, i * 0.91, 3);
			expect(n).toBeGreaterThanOrEqual(0);
			expect(n).toBeLessThanOrEqual(1);
			expect(n).toBe(valueNoise(i * 0.37, i * 0.91, 3));
		}
	});
});

/** The slice of WebGL the engine uses, counting what it allocates and frees. */
function fakeGl(overrides: Record<string, unknown> = {}) {
	const ledger = {
		live: new Set<string>(),
		draws: 0,
		lost: 0,
		uploads: [] as Uint8Array[],
		uniforms: {} as Record<string, unknown[]>,
	};
	let id = 0;
	const make = (kind: string) => () => {
		const handle = `${kind}#${++id}`;
		ledger.live.add(handle);
		return handle;
	};
	const free = (handle: string) => ledger.live.delete(handle);
	const set = (location: string, ...values: unknown[]) => {
		ledger.uniforms[location] = values;
	};
	const gl = {
		VERTEX_SHADER: 1,
		FRAGMENT_SHADER: 2,
		COMPILE_STATUS: 3,
		LINK_STATUS: 4,
		ARRAY_BUFFER: 5,
		STATIC_DRAW: 6,
		FLOAT: 7,
		TEXTURE_2D: 8,
		TEXTURE_MIN_FILTER: 9,
		TEXTURE_MAG_FILTER: 10,
		TEXTURE_WRAP_S: 11,
		TEXTURE_WRAP_T: 12,
		LINEAR: 13,
		CLAMP_TO_EDGE: 14,
		LUMINANCE: 15,
		UNSIGNED_BYTE: 16,
		DEPTH_TEST: 17,
		COLOR_BUFFER_BIT: 18,
		TRIANGLES: 19,
		UNPACK_ALIGNMENT: 20,
		TEXTURE0: 21,
		createShader: make("shader"),
		deleteShader: free,
		shaderSource: vi.fn(),
		compileShader: vi.fn(),
		getShaderParameter: () => true,
		createProgram: make("program"),
		deleteProgram: free,
		attachShader: vi.fn(),
		bindAttribLocation: vi.fn(),
		linkProgram: vi.fn(),
		getProgramParameter: () => true,
		useProgram: vi.fn(),
		createBuffer: make("buffer"),
		deleteBuffer: free,
		bindBuffer: vi.fn(),
		bufferData: vi.fn(),
		enableVertexAttribArray: vi.fn(),
		vertexAttribPointer: vi.fn(),
		getUniformLocation: (_program: unknown, name: string) => name,
		createTexture: make("texture"),
		deleteTexture: free,
		bindTexture: vi.fn(),
		activeTexture: vi.fn(),
		texParameteri: vi.fn(),
		pixelStorei: vi.fn(),
		texImage2D: (...args: unknown[]) => {
			ledger.uploads.push(Uint8Array.from(args[8] as Uint8Array));
		},
		uniform1i: set,
		uniform1f: set,
		uniform2f: set,
		uniform3f: set,
		disable: vi.fn(),
		clearColor: vi.fn(),
		viewport: vi.fn(),
		clear: vi.fn(),
		drawArrays: () => {
			ledger.draws++;
		},
		getExtension: () => ({ loseContext: () => ledger.lost++ }),
		...overrides,
	};
	return { gl, ledger };
}

function canvasWith(gl: unknown): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	Object.defineProperty(canvas, "clientWidth", { value: 200 });
	Object.defineProperty(canvas, "clientHeight", { value: 120 });
	canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 120 }) as DOMRect;
	canvas.getContext = (() => gl) as unknown as HTMLCanvasElement["getContext"];
	return canvas;
}

function pointer(type: string, x: number, y: number): Event {
	const event = new Event(type);
	Object.assign(event, { pointerId: 1, pointerType: "mouse", clientX: x, clientY: y });
	return event;
}

describe("createFrostGlass", () => {
	let frames: Map<number, FrameRequestCallback>;
	let nextFrame: number;
	let root: HTMLElement;

	beforeEach(() => {
		frames = new Map();
		nextFrame = 0;
		root = document.createElement("div");
		vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
			frames.set(++nextFrame, callback);
			return nextFrame;
		});
		vi.stubGlobal("cancelAnimationFrame", (handle: number) => {
			frames.delete(handle);
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	function flush(now: number): void {
		const pending = [...frames.values()];
		frames.clear();
		for (const callback of pending) callback(now);
	}

	/** Run frames 20 ms apart until the loop sleeps or `limit` frames pass. */
	function settle(start: number, limit = 1000): number {
		let now = start;
		for (let i = 0; i < limit && frames.size > 0; i++) flush((now += 20));
		return now;
	}

	const still = { growth: 0, sparkle: 0 };

	it("returns null without WebGL, and when the shader does not compile", () => {
		expect(createFrostGlass({ canvas: canvasWith(null), root })).toBeNull();
		const { gl, ledger } = fakeGl({ getShaderParameter: () => false });
		expect(createFrostGlass({ canvas: canvasWith(gl), root })).toBeNull();
		expect(ledger.live.size).toBe(0);
	});

	it("frees a program that fails to link", () => {
		const { gl, ledger } = fakeGl({ getProgramParameter: () => false });
		expect(createFrostGlass({ canvas: canvasWith(gl), root })).toBeNull();
		expect(ledger.live.size).toBe(0);
	});

	it("paints one grown frame and sleeps when nothing moves", () => {
		const { gl, ledger } = fakeGl();
		const engine = createFrostGlass({ canvas: canvasWith(gl), root }, { ...still, coverage: 0.3 })!;
		expect(engine).not.toBeNull();
		expect(ledger.draws).toBe(1);
		expect(frames.size).toBe(0);
		expect(engine.getState()).toEqual({ grown: 1, warm: false });
		expect(ledger.uniforms.uReach).toEqual([0.3]);
		engine.destroy();
	});

	it("grows in over `growth` seconds, then sleeps", () => {
		const { gl, ledger } = fakeGl();
		const engine = createFrostGlass(
			{ canvas: canvasWith(gl), root },
			{ growth: 1, sparkle: 0, coverage: 0.5 }
		)!;
		expect(frames.size).toBe(1);
		flush(1000);
		flush(1020);
		const early = ledger.uniforms.uReach![0] as number;
		expect(early).toBeGreaterThan(0);
		expect(early).toBeLessThan(0.5);
		settle(1020);
		expect(frames.size).toBe(0);
		expect(engine.getState().grown).toBe(1);
		expect(ledger.uniforms.uReach).toEqual([0.5]);
		engine.destroy();
	});

	it("keeps glinting while sparkle is on, and sleeps when it is turned off", () => {
		const { gl, ledger } = fakeGl();
		const engine = createFrostGlass({ canvas: canvasWith(gl), root }, { growth: 0, sparkle: 0.6 })!;
		settle(0, 30);
		expect(frames.size).toBe(1);
		const time = ledger.uniforms.uTime![0] as number;
		expect(time).toBeGreaterThan(0);
		engine.setOptions({ sparkle: 0 });
		settle(2000);
		expect(frames.size).toBe(0);
		engine.destroy();
	});

	it("draws one still, grown frame under reduced motion and ignores the pointer", () => {
		const { gl, ledger } = fakeGl();
		const engine = createFrostGlass(
			{ canvas: canvasWith(gl), root },
			{ growth: 3, sparkle: 1, reducedMotion: true }
		)!;
		expect(ledger.draws).toBe(1);
		expect(frames.size).toBe(0);
		expect(engine.getState().grown).toBe(1);
		root.dispatchEvent(pointer("pointermove", 20, 20));
		expect(engine.getState().warm).toBe(false);
		expect(frames.size).toBe(0);
		engine.destroy();
	});

	it("melts under the pointer, uploads the warmth, then refreezes and sleeps", () => {
		const { gl, ledger } = fakeGl();
		const engine = createFrostGlass({ canvas: canvasWith(gl), root }, { ...still, refreeze: 0.5 })!;
		root.dispatchEvent(pointer("pointermove", 20, 20));
		root.dispatchEvent(pointer("pointermove", 60, 30));
		expect(engine.getState().warm).toBe(true);
		expect(frames.size).toBe(1);
		flush(16);
		const hot = ledger.uploads[ledger.uploads.length - 1]!;
		expect(Math.max(...hot)).toBeGreaterThan(0);
		settle(16);
		expect(frames.size).toBe(0);
		expect(engine.getState().warm).toBe(false);
		expect(Math.max(...ledger.uploads[ledger.uploads.length - 1]!)).toBe(0);
		engine.destroy();
	});

	it("does not melt when `melt` is off, and stops melting when reduced motion arrives", () => {
		const { gl } = fakeGl();
		const engine = createFrostGlass({ canvas: canvasWith(gl), root }, { ...still, melt: false })!;
		root.dispatchEvent(pointer("pointerdown", 50, 50));
		expect(engine.getState().warm).toBe(false);
		engine.setOptions({ melt: true });
		root.dispatchEvent(pointer("pointerdown", 50, 50));
		expect(engine.getState().warm).toBe(true);
		engine.setOptions({ reducedMotion: true });
		expect(engine.getState().warm).toBe(false);
		engine.destroy();
	});

	it("repaints a live option while asleep", () => {
		const { gl, ledger } = fakeGl();
		const engine = createFrostGlass({ canvas: canvasWith(gl), root }, still)!;
		const before = ledger.draws;
		engine.setOptions({ tint: "#ff0000", coverage: 0.2 });
		expect(ledger.draws).toBe(before + 1);
		expect(ledger.uniforms.uTint).toEqual([1, 0, 0]);
		expect(ledger.uniforms.uReach).toEqual([0.2]);
		expect(frames.size).toBe(0);
		engine.destroy();
	});

	it("writes the frost shape into the blur layer's mask, and clears it on destroy", () => {
		const { gl } = fakeGl();
		const canvas = canvasWith(gl);
		const blurLayer = document.createElement("div");
		const realCreate = document.createElement.bind(document);
		const mask = {
			width: 0,
			height: 0,
			getContext: () => ({
				createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
				putImageData: vi.fn(),
			}),
			toDataURL: () => "data:image/png;base64,AAAA",
		};
		const spy = vi
			.spyOn(document, "createElement")
			.mockImplementation((tag: string) =>
				tag === "canvas" ? (mask as unknown as HTMLCanvasElement) : realCreate(tag)
			);
		let engine: ReturnType<typeof createFrostGlass>;
		try {
			engine = createFrostGlass({ canvas, root, blurLayer }, still);
		} finally {
			spy.mockRestore();
		}
		expect(blurLayer.style.getPropertyValue("--fancy-frost-mask")).toBe(
			"url(data:image/png;base64,AAAA)"
		);
		expect(frames.size).toBe(0);
		engine!.destroy();
		expect(blurLayer.style.getPropertyValue("--fancy-frost-mask")).toBe("");
	});

	it("frees every GL object, cancels its frame and detaches on destroy", () => {
		const { gl, ledger } = fakeGl();
		const canvas = canvasWith(gl);
		const removedDoc = vi.spyOn(document, "removeEventListener");
		const removedRoot = vi.spyOn(root, "removeEventListener");
		const engine = createFrostGlass({ canvas, root }, { growth: 2 })!;
		expect(frames.size).toBe(1);
		engine.destroy();
		expect(ledger.live.size).toBe(0);
		expect(frames.size).toBe(0);
		expect(ledger.lost).toBe(1);
		expect(removedDoc).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
		expect(removedRoot).toHaveBeenCalledWith("pointermove", expect.any(Function));

		const draws = ledger.draws;
		root.dispatchEvent(pointer("pointermove", 10, 10));
		engine.setOptions({ coverage: 1 });
		engine.destroy();
		expect(ledger.draws).toBe(draws);
		expect(frames.size).toBe(0);
		expect(ledger.lost).toBe(1);
		removedDoc.mockRestore();
		removedRoot.mockRestore();
	});

	it("keeps the context when asked to, for a canvas that is reused", () => {
		const { gl, ledger } = fakeGl();
		const engine = createFrostGlass({ canvas: canvasWith(gl), root }, { releaseContext: false })!;
		engine.destroy();
		expect(ledger.lost).toBe(0);
		expect(ledger.live.size).toBe(0);
	});

	it("stops on a lost context and rebuilds when it comes back", () => {
		const { gl, ledger } = fakeGl();
		const canvas = canvasWith(gl);
		const engine = createFrostGlass({ canvas, root }, { growth: 2 })!;
		const lost = new Event("webglcontextlost", { cancelable: true });
		canvas.dispatchEvent(lost);
		expect(lost.defaultPrevented).toBe(true);
		expect(frames.size).toBe(0);
		ledger.live.clear();
		canvas.dispatchEvent(new Event("webglcontextrestored"));
		expect(ledger.live.size).toBe(3);
		expect(frames.size).toBe(1);
		engine.destroy();
		expect(ledger.live.size).toBe(0);
	});
});
