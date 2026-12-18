import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	buildFlakes,
	createSnowfall,
	fallbackBackground,
	flakeCount,
	FLOATS_PER_FLAKE,
	MAX_FLAKES,
	MAX_STEP,
	mulberry32,
	parseHexColor,
	resolveBlend,
} from "./snowfall-core";

const FALLBACK = [0.1, 0.2, 0.3] as const;

describe("parseHexColor", () => {
	it("reads the long and the short form", () => {
		expect(parseHexColor("#ff0000", FALLBACK)).toEqual([1, 0, 0]);
		expect(parseHexColor("#0f0", FALLBACK)).toEqual([0, 1, 0]);
		expect(parseHexColor("  0000FF ", FALLBACK)).toEqual([0, 0, 1]);
	});

	it("falls back on anything else, as a fresh array", () => {
		for (const bad of [undefined, "", "white", "#12", "#gggggg", "rgb(1,2,3)"]) {
			const out = parseHexColor(bad, FALLBACK);
			expect(out).toEqual([0.1, 0.2, 0.3]);
			expect(out).not.toBe(FALLBACK);
		}
	});
});

describe("resolveBlend", () => {
	it("keeps an explicit choice", () => {
		expect(resolveBlend("glow", [0, 0, 0])).toBe("glow");
		expect(resolveBlend("normal", [1, 1, 1])).toBe("normal");
	});

	it("lightens with a pale flake and paints with a dark one under auto", () => {
		expect(resolveBlend("auto", [0.96, 0.97, 1])).toBe("glow");
		expect(resolveBlend(undefined, [0.96, 0.97, 1])).toBe("glow");
		expect(resolveBlend("auto", [0.36, 0.42, 0.5])).toBe("normal");
	});
});

describe("flakeCount", () => {
	it("scales with the area and stops at the cap", () => {
		expect(flakeCount(10, 1000, 1000)).toBe(100);
		expect(flakeCount(45, 800, 500)).toBe(180);
		expect(flakeCount(500, 4000, 3000)).toBe(MAX_FLAKES);
	});

	it("is zero for no area or a bad density", () => {
		expect(flakeCount(45, 0, 500)).toBe(0);
		expect(flakeCount(0, 800, 500)).toBe(0);
		expect(flakeCount(-3, 800, 500)).toBe(0);
		expect(flakeCount(Number.NaN, 800, 500)).toBe(0);
	});
});

describe("buildFlakes", () => {
	it("is deterministic per seed", () => {
		expect(buildFlakes(3)).toEqual(buildFlakes(3));
		expect(buildFlakes(3)).not.toEqual(buildFlakes(4));
		expect(mulberry32(9)()).toBe(mulberry32(9)());
	});

	it("sorts far to near and ranks every flake exactly once", () => {
		const data = buildFlakes(1);
		expect(data.length).toBe(MAX_FLAKES * FLOATS_PER_FLAKE);
		const ranks = new Set<number>();
		let previousDepth = -1;
		for (let i = 0; i < MAX_FLAKES; i++) {
			const at = i * FLOATS_PER_FLAKE;
			const depth = data[at + 2]!;
			expect(depth).toBeGreaterThanOrEqual(previousDepth);
			expect(depth).toBeLessThanOrEqual(1);
			expect(data[at]!).toBeGreaterThanOrEqual(0);
			expect(data[at]!).toBeLessThan(1);
			previousDepth = depth;
			ranks.add(data[at + 3]!);
		}
		expect(ranks.size).toBe(MAX_FLAKES);
		expect(Math.max(...ranks)).toBe(MAX_FLAKES - 1);
	});

	it("keeps near flakes rare", () => {
		const data = buildFlakes(1);
		let near = 0;
		for (let i = 0; i < MAX_FLAKES; i++) if (data[i * FLOATS_PER_FLAKE + 2]! > 0.7) near++;
		expect(near / MAX_FLAKES).toBeLessThan(0.2);
	});
});

describe("fallbackBackground", () => {
	it("is a stack of dots in the flake colour", () => {
		const css = fallbackBackground("#abcdef");
		expect(css).toMatch(/^radial-gradient\(/);
		expect(css.match(/#abcdef/g)?.length).toBeGreaterThan(3);
	});
});

/** The slice of WebGL the engine uses, counting what it allocates and frees. */
function fakeGl(overrides: Record<string, unknown> = {}) {
	const ledger = {
		live: new Set<string>(),
		draws: [] as Array<[number, number, number]>,
		uploads: 0,
		lost: 0,
		blend: "",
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
		DEPTH_TEST: 17,
		BLEND: 18,
		COLOR_BUFFER_BIT: 19,
		POINTS: 20,
		ONE: 21,
		ONE_MINUS_SRC_ALPHA: 22,
		ONE_MINUS_SRC_COLOR: 23,
		ALIASED_POINT_SIZE_RANGE: 24,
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
		bufferData: () => {
			ledger.uploads++;
		},
		enableVertexAttribArray: vi.fn(),
		vertexAttribPointer: vi.fn(),
		getUniformLocation: (_program: unknown, name: string) => name,
		getParameter: () => new Float32Array([1, 63]),
		uniform1f: set,
		uniform2f: set,
		uniform3f: set,
		disable: vi.fn(),
		enable: vi.fn(),
		blendFunc: () => {
			ledger.blend = "normal";
		},
		blendFuncSeparate: () => {
			ledger.blend = "glow";
		},
		clearColor: vi.fn(),
		viewport: vi.fn(),
		clear: vi.fn(),
		drawArrays: (mode: number, first: number, count: number) => {
			ledger.draws.push([mode, first, count]);
		},
		getExtension: () => ({ loseContext: () => ledger.lost++ }),
		...overrides,
	};
	return { gl, ledger };
}

function canvasWith(gl: unknown): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	Object.defineProperty(canvas, "clientWidth", { value: 800 });
	Object.defineProperty(canvas, "clientHeight", { value: 500 });
	canvas.getContext = (() => gl) as unknown as HTMLCanvasElement["getContext"];
	return canvas;
}

describe("createSnowfall", () => {
	let frames: Map<number, FrameRequestCallback>;
	let nextFrame: number;

	beforeEach(() => {
		frames = new Map();
		nextFrame = 0;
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

	it("returns null without WebGL, and when the shader does not compile", () => {
		expect(createSnowfall({ canvas: canvasWith(null) })).toBeNull();
		const { gl, ledger } = fakeGl({ getShaderParameter: () => false });
		expect(createSnowfall({ canvas: canvasWith(gl) })).toBeNull();
		expect(ledger.live.size).toBe(0);
	});

	it("frees a program that fails to link", () => {
		const { gl, ledger } = fakeGl({ getProgramParameter: () => false });
		expect(createSnowfall({ canvas: canvasWith(gl) })).toBeNull();
		expect(ledger.live.size).toBe(0);
	});

	it("draws every flake in one call of points, uploading the buffer once", () => {
		const { gl, ledger } = fakeGl();
		const engine = createSnowfall({ canvas: canvasWith(gl) }, { density: 45 })!;
		expect(ledger.uploads).toBe(1);
		flush(1000);
		flush(1016);
		flush(1032);
		expect(ledger.uploads).toBe(1);
		for (const call of ledger.draws) expect(call).toEqual([20, 0, MAX_FLAKES]);
		expect(ledger.uniforms.uCount).toEqual([180]);
		expect(ledger.uniforms.uMaxPoint).toEqual([63]);
		expect(ledger.uniforms.uView).toEqual([800, 500]);
		engine.destroy();
	});

	it("advances snow time by speed, clamped per frame", () => {
		const { gl } = fakeGl();
		const engine = createSnowfall({ canvas: canvasWith(gl) }, { speed: 2 })!;
		flush(1000);
		flush(1016);
		expect(engine.getTime()).toBeCloseTo(0.032);
		flush(9000);
		expect(engine.getTime()).toBeCloseTo(0.032 + 2 * MAX_STEP);
		engine.destroy();
	});

	it("paints one still frame and runs no loop under reduced motion", () => {
		const { gl, ledger } = fakeGl();
		const engine = createSnowfall({ canvas: canvasWith(gl) }, { reducedMotion: true })!;
		expect(ledger.draws.length).toBe(1);
		expect(frames.size).toBe(0);
		expect(ledger.uniforms.uTime).toEqual([0]);
		engine.destroy();
	});

	it("pauses without tearing down, and resumes from the same time", () => {
		const { gl, ledger } = fakeGl();
		const engine = createSnowfall({ canvas: canvasWith(gl) })!;
		flush(1000);
		flush(1016);
		engine.setOptions({ paused: true });
		flush(1032);
		const held = engine.getTime();
		expect(frames.size).toBe(0);
		expect(ledger.live.size).toBeGreaterThan(0);

		const draws = ledger.draws.length;
		engine.setOptions({ glow: 0.2 });
		expect(ledger.draws.length).toBe(draws + 1);
		expect(ledger.uniforms.uGlow).toEqual([0.2]);
		expect(engine.getTime()).toBe(held);

		engine.setOptions({ paused: false });
		expect(frames.size).toBe(1);
		engine.destroy();
	});

	it("refills the buffer for a new seed only, and changes density as a uniform", () => {
		const { gl, ledger } = fakeGl();
		const engine = createSnowfall({ canvas: canvasWith(gl) }, { paused: true, seed: 1 })!;
		engine.setOptions({ seed: 1, density: 10 });
		expect(ledger.uploads).toBe(1);
		expect(ledger.uniforms.uCount).toEqual([40]);
		engine.setOptions({ seed: 2 });
		expect(ledger.uploads).toBe(2);
		engine.destroy();
	});

	it("picks the blend from the colour under auto", () => {
		const { gl, ledger } = fakeGl();
		const engine = createSnowfall({ canvas: canvasWith(gl) }, { paused: true })!;
		expect(ledger.blend).toBe("glow");
		engine.setOptions({ color: "#5b6a80" });
		expect(ledger.blend).toBe("normal");
		engine.setOptions({ blend: "glow" });
		expect(ledger.blend).toBe("glow");
		engine.destroy();
	});

	it("screens the canvas onto the page for glow, and only then", () => {
		const { gl } = fakeGl();
		const canvas = canvasWith(gl);
		const engine = createSnowfall({ canvas }, { paused: true })!;
		expect(canvas.style.mixBlendMode).toBe("screen");
		engine.setOptions({ blend: "normal" });
		expect(canvas.style.mixBlendMode).toBe("");
		engine.setOptions({ blend: "glow" });
		expect(canvas.style.mixBlendMode).toBe("screen");
		engine.destroy();
		expect(canvas.style.mixBlendMode).toBe("");
	});

	it("rebuilds its GL objects when a lost context comes back", () => {
		const { gl, ledger } = fakeGl();
		const canvas = canvasWith(gl);
		const engine = createSnowfall({ canvas }, { paused: true })!;
		const lost = new Event("webglcontextlost", { cancelable: true });
		canvas.dispatchEvent(lost);
		expect(lost.defaultPrevented).toBe(true);
		const draws = ledger.draws.length;
		engine.setOptions({ glow: 1 });
		expect(ledger.draws.length).toBe(draws);

		ledger.live.clear();
		canvas.dispatchEvent(new Event("webglcontextrestored"));
		expect(ledger.uploads).toBe(2);
		expect(ledger.draws.length).toBe(draws + 1);
		engine.destroy();
		expect(ledger.live.size).toBe(0);
	});

	it("frees every GL object, cancels its frame and detaches on destroy", () => {
		const { gl, ledger } = fakeGl();
		const removed = vi.spyOn(document, "removeEventListener");
		const engine = createSnowfall({ canvas: canvasWith(gl) })!;
		expect(frames.size).toBe(1);
		engine.destroy();
		expect(ledger.live.size).toBe(0);
		expect(frames.size).toBe(0);
		expect(ledger.lost).toBe(1);
		expect(removed).toHaveBeenCalledWith("visibilitychange", expect.any(Function));

		const draws = ledger.draws.length;
		engine.setOptions({ speed: 3 });
		engine.destroy();
		expect(ledger.draws.length).toBe(draws);
		expect(ledger.lost).toBe(1);
		removed.mockRestore();
	});

	it("keeps the context when asked to, for a canvas that is reused", () => {
		const { gl, ledger } = fakeGl();
		const engine = createSnowfall({ canvas: canvasWith(gl) }, { releaseContext: false })!;
		engine.destroy();
		expect(ledger.lost).toBe(0);
		expect(ledger.live.size).toBe(0);
	});
});
