import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	BG_SEA_PRESETS,
	buildWaves,
	createBgSea,
	EXPOSURE,
	fallbackBackground,
	GLINT_PERIOD,
	MAX_STEP,
	mulberry32,
	NOISE_PERIOD,
	parseHexColor,
	QUALITY_SCALE,
	resolvePalette,
	SEA_SHADER,
	seaClock,
	srgbToLinear,
	toLight,
	WAVE_COUNT,
} from "./bg-sea-core";

describe("colour helpers", () => {
	it("parses hex and falls back on anything else", () => {
		expect(parseHexColor("#ff0000", [0, 0, 0])).toEqual([1, 0, 0]);
		expect(parseHexColor("#0f0", [0, 0, 0])).toEqual([0, 1, 0]);
		expect(parseHexColor("teal", [0.1, 0.2, 0.3])).toEqual([0.1, 0.2, 0.3]);
	});

	it("inverts the tone curve, so a lit face of 1 lands on the palette colour", () => {
		const light = toLight("#c03735", "#000");
		const back = light.map((l) => 1 - Math.exp(-l * EXPOSURE));
		const target = parseHexColor("#c03735", [0, 0, 0]).map(srgbToLinear);
		back.forEach((value, i) => expect(value).toBeCloseTo(target[i]!, 5));
		// Red dominates by far: the face is a saturated crimson, not a pink.
		expect(light[0]).toBeGreaterThan(light[1] * 10);
	});

	it("resolves a preset with overrides, and falls back to dusk", () => {
		expect(resolvePalette("moon", undefined)).toEqual(BG_SEA_PRESETS.moon);
		expect(resolvePalette("dusk", { face: "#123456" })).toEqual({
			...BG_SEA_PRESETS.dusk,
			face: "#123456",
		});
		expect(resolvePalette("nope" as never, undefined)).toEqual(BG_SEA_PRESETS.dusk);
	});

	it("builds a CSS fallback in the palette", () => {
		const css = fallbackBackground(BG_SEA_PRESETS.dusk);
		expect(css).toContain(BG_SEA_PRESETS.dusk.accent);
		expect(css).toContain(BG_SEA_PRESETS.dusk.face);
		expect(css).toContain(BG_SEA_PRESETS.dusk.trough);
	});

	it("expands short and bad colours before adding alpha to them", () => {
		const css = fallbackBackground({ trough: "#000", face: "#f00", accent: "nope", glint: "#fff" });
		expect(css).toContain("#ff000080");
		expect(css).toContain(`${BG_SEA_PRESETS.dusk.accent}99`);
		expect(css).not.toContain("#f0080");
	});
});

describe("buildWaves", () => {
	it("is deterministic per seed", () => {
		expect(buildWaves(3)).toEqual(buildWaves(3));
		expect(buildWaves(3).shape).not.toEqual(buildWaves(4).shape);
		expect(mulberry32(9)()).toBe(mulberry32(9)());
	});

	it("fills every wave with finite numbers, long waves first", () => {
		const { shape, size } = buildWaves(1);
		expect(shape.length).toBe(WAVE_COUNT * 4);
		expect(size.length).toBe(WAVE_COUNT * 4);
		for (const v of shape) expect(Number.isFinite(v)).toBe(true);
		const k = (i: number) => Math.hypot(shape[i * 4]!, shape[i * 4 + 1]!);
		expect(k(0)).toBeLessThan(k(WAVE_COUNT - 1));
		expect(size[0 * 4 + 1]).toBe(0);
		expect(size[(WAVE_COUNT - 1) * 4 + 1]).toBe(2);
	});

	it("sends the main train away from the camera, never toward it", () => {
		const { shape } = buildWaves(5);
		for (let i = 0; i < 20; i++) expect(shape[i * 4 + 1]!).toBeGreaterThan(0);
	});

	it("sizes the shader for the wave set", () => {
		expect(SEA_SHADER).toContain(`#define NW ${WAVE_COUNT}`);
	});
});

describe("seaClock", () => {
	const inRange = (values: Iterable<number>, top: number) => {
		for (const v of values) {
			expect(v).toBeGreaterThanOrEqual(0);
			expect(v).toBeLessThan(top);
		}
	};

	it("keeps every uniform small after a day of sea time", () => {
		const waves = buildWaves(1);
		for (const time of [0, 3600, 86400, 86400 * 30]) {
			const clock = seaClock(waves, time);
			inRange(clock.phase, Math.PI * 2);
			inRange(clock.drift, NOISE_PERIOD);
			inRange([clock.pulse], GLINT_PERIOD);
			inRange([clock.breath], 1.0001);
		}
	});

	it("advances each wave by its own frequency, in double precision", () => {
		const waves = buildWaves(1);
		const dt = 1 / 60;
		const a = seaClock(waves, 86400);
		const b = seaClock(waves, 86400 + dt);
		for (let i = 0; i < WAVE_COUNT; i++) {
			const step = (((a.phase[i]! - b.phase[i]!) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
			expect(step).toBeCloseTo((waves.omega[i]! * dt) % (Math.PI * 2), 4);
		}
	});
});

/** The slice of WebGL2 the engine uses, counting what it allocates and frees. */
function fakeGl(overrides: Record<string, unknown> = {}) {
	const ledger = {
		live: new Set<string>(),
		draws: 0,
		lost: 0,
		storage: [] as Array<[number, number]>,
		uniforms: {} as Record<string, unknown[]>,
	};
	let id = 0;
	const make = (kind: string) => () => {
		const handle = `${kind}#${++id}`;
		ledger.live.add(handle);
		return handle;
	};
	const free = (handle: string | null) => {
		if (handle) ledger.live.delete(handle);
	};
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
		DEPTH_TEST: 8,
		BLEND: 9,
		TRIANGLES: 10,
		TEXTURE_2D: 11,
		RGBA8: 12,
		FRAMEBUFFER: 13,
		COLOR_ATTACHMENT0: 14,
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
		createTexture: make("texture"),
		deleteTexture: free,
		bindTexture: vi.fn(),
		texStorage2D: (_t: number, _l: number, _f: number, w: number, h: number) => {
			ledger.storage.push([w, h]);
		},
		texParameteri: vi.fn(),
		generateMipmap: vi.fn(),
		createFramebuffer: make("framebuffer"),
		deleteFramebuffer: free,
		bindFramebuffer: vi.fn(),
		framebufferTexture2D: vi.fn(),
		getUniformLocation: (_program: unknown, name: string) => name,
		uniform1f: set,
		uniform1i: set,
		uniform1fv: set,
		uniform2fv: set,
		uniform2f: set,
		uniform3f: set,
		uniform4fv: set,
		disable: vi.fn(),
		viewport: vi.fn(),
		drawArrays: () => {
			ledger.draws++;
		},
		getExtension: () => ({ loseContext: () => ledger.lost++ }),
		...overrides,
	};
	return { gl, ledger };
}

function canvasWith(gl: unknown, width = 800, height = 500): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	Object.defineProperty(canvas, "clientWidth", { value: width });
	Object.defineProperty(canvas, "clientHeight", { value: height });
	canvas.getContext = ((kind: string) =>
		kind === "webgl2" ? gl : null) as unknown as HTMLCanvasElement["getContext"];
	return canvas;
}

/** Each frame is two passes: the sea, then the composite. */
const PASSES = 2;

describe("createBgSea", () => {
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

	it("returns null without WebGL2, and when a shader does not compile", () => {
		expect(createBgSea({ canvas: canvasWith(null) })).toBeNull();
		const { gl, ledger } = fakeGl({ getShaderParameter: () => false });
		expect(createBgSea({ canvas: canvasWith(gl) })).toBeNull();
		expect(ledger.live.size).toBe(0);
	});

	it("frees everything when the second program fails to link", () => {
		let links = 0;
		const { gl, ledger } = fakeGl({ getProgramParameter: () => ++links < 2 });
		expect(createBgSea({ canvas: canvasWith(gl) })).toBeNull();
		expect(ledger.live.size).toBe(0);
	});

	it("uploads the waves once and draws two passes per frame", () => {
		const { gl, ledger } = fakeGl();
		const engine = createBgSea({ canvas: canvasWith(gl) }, { seed: 4 })!;
		const waves = buildWaves(4);
		expect(ledger.uniforms.uShape).toEqual([waves.shape]);
		expect(ledger.uniforms.uSize).toEqual([waves.size]);
		flush(1000);
		flush(1016);
		expect(ledger.draws).toBe(2 * PASSES);
		expect(ledger.uniforms.uRes).toEqual([800, 500]);
		expect(ledger.uniforms.uOut).toEqual([800, 500]);
		engine.destroy();
	});

	it("advances sea time by speed, clamped per frame", () => {
		const { gl } = fakeGl();
		const engine = createBgSea({ canvas: canvasWith(gl) }, { speed: 2 })!;
		flush(1000);
		flush(1016);
		expect(engine.getTime()).toBeCloseTo(0.032);
		flush(9000);
		expect(engine.getTime()).toBeCloseTo(0.032 + 2 * MAX_STEP);
		engine.destroy();
	});

	it("pushes option changes to the uniforms without rebuilding", () => {
		const { gl, ledger } = fakeGl();
		const engine = createBgSea({ canvas: canvasWith(gl) }, { paused: true })!;
		const programs = [...ledger.live].filter((h) => h.startsWith("program")).length;
		engine.setOptions({ choppiness: 1.5, glint: 2, tilt: 4, colors: { face: "#ff0000" } });
		expect(ledger.uniforms.uChop).toEqual([1.5]);
		expect(ledger.uniforms.uGlint).toEqual([2]);
		expect(ledger.uniforms.uTilt![0]).toBeCloseTo((4 * Math.PI) / 180);
		expect(ledger.uniforms.uFace).toEqual(toLight("#ff0000", "#000"));
		engine.setOptions({ tilt: 40, glint: 9 });
		expect(ledger.uniforms.uTilt![0]).toBeCloseTo((8 * Math.PI) / 180);
		expect(ledger.uniforms.uGlint).toEqual([3]);
		expect([...ledger.live].filter((h) => h.startsWith("program")).length).toBe(programs);
		engine.destroy();
	});

	it("re-uploads the waves for a new seed only", () => {
		const { gl, ledger } = fakeGl();
		const engine = createBgSea({ canvas: canvasWith(gl) }, { paused: true, seed: 1 })!;
		const first = ledger.uniforms.uShape;
		engine.setOptions({ seed: 1 });
		expect(ledger.uniforms.uShape).toBe(first);
		engine.setOptions({ seed: 2 });
		expect(ledger.uniforms.uShape).toEqual([buildWaves(2).shape]);
		engine.destroy();
	});

	it("lowers the internal resolution with quality", () => {
		const { gl, ledger } = fakeGl();
		const engine = createBgSea({ canvas: canvasWith(gl) }, { paused: true, quality: "low" })!;
		expect(ledger.storage.at(-1)).toEqual([800 * QUALITY_SCALE.low, 500 * QUALITY_SCALE.low]);
		expect(ledger.uniforms.uOut).toEqual([800, 500]);
		engine.setOptions({ quality: "high" });
		expect(ledger.storage.at(-1)).toEqual([800, 500]);
		// The old target went with the switch.
		expect([...ledger.live].filter((h) => h.startsWith("texture")).length).toBe(1);
		engine.destroy();
	});

	it("caps the pixel ratio at 2", () => {
		vi.stubGlobal("devicePixelRatio", 3);
		const { gl, ledger } = fakeGl();
		const canvas = canvasWith(gl, 400, 300);
		const engine = createBgSea({ canvas }, { paused: true })!;
		expect([canvas.width, canvas.height]).toEqual([800, 600]);
		expect(ledger.uniforms.uRes).toEqual([800, 600]);
		engine.destroy();
	});

	it("paints one still frame and runs no loop under reduced motion", () => {
		const { gl, ledger } = fakeGl();
		const engine = createBgSea({ canvas: canvasWith(gl) }, { reducedMotion: true })!;
		expect(ledger.draws).toBe(PASSES);
		expect(frames.size).toBe(0);
		expect(ledger.uniforms.uPhase).toEqual([seaClock(buildWaves(1), 0).phase]);
		engine.destroy();
	});

	it("holds still and runs no loop at speed 0", () => {
		const { gl, ledger } = fakeGl();
		const engine = createBgSea({ canvas: canvasWith(gl) }, { speed: 0 })!;
		expect(ledger.draws).toBe(PASSES);
		expect(frames.size).toBe(0);
		engine.setOptions({ speed: 1 });
		expect(frames.size).toBe(1);
		flush(1000);
		flush(1016);
		engine.setOptions({ speed: 0 });
		flush(1032);
		expect(frames.size).toBe(0);
		const draws = ledger.draws;
		flush(1048);
		expect(ledger.draws).toBe(draws);
		engine.destroy();
	});

	it("draws a frozen time and runs no loop", () => {
		const { gl, ledger } = fakeGl();
		const engine = createBgSea({ canvas: canvasWith(gl) }, { time: 7.5 })!;
		const waves = buildWaves(1);
		expect(frames.size).toBe(0);
		expect(ledger.uniforms.uPhase).toEqual([seaClock(waves, 7.5).phase]);
		expect(ledger.uniforms.uPulse).toEqual([7.5]);
		expect(engine.getTime()).toBe(7.5);
		engine.setOptions({ time: 9 });
		expect(ledger.uniforms.uPhase).toEqual([seaClock(waves, 9).phase]);
		expect(ledger.uniforms.uDrift).toEqual([seaClock(waves, 9).drift]);
		engine.setOptions({ time: undefined });
		expect(frames.size).toBe(1);
		engine.destroy();
	});

	it("pauses without tearing down, and resumes from the same time", () => {
		const { gl, ledger } = fakeGl();
		const engine = createBgSea({ canvas: canvasWith(gl) })!;
		flush(1000);
		flush(1016);
		engine.setOptions({ paused: true });
		flush(1032);
		const held = engine.getTime();
		expect(frames.size).toBe(0);
		const draws = ledger.draws;
		flush(1048);
		expect(ledger.draws).toBe(draws);
		engine.setOptions({ glint: 0.5 });
		expect(ledger.draws).toBe(draws + PASSES);
		expect(engine.getTime()).toBe(held);
		engine.setOptions({ paused: false });
		expect(frames.size).toBe(1);
		engine.destroy();
	});

	it("stops drawing off-screen and on a hidden page", () => {
		let observe: ((entries: Array<{ isIntersecting: boolean }>) => void) | null = null;
		vi.stubGlobal(
			"IntersectionObserver",
			class {
				constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
					observe = callback;
				}
				observe() {}
				disconnect() {}
			}
		);
		const { gl, ledger } = fakeGl();
		const engine = createBgSea({ canvas: canvasWith(gl) })!;
		flush(1000);
		observe!([{ isIntersecting: false }]);
		flush(1016);
		expect(frames.size).toBe(0);
		const draws = ledger.draws;
		flush(1032);
		expect(ledger.draws).toBe(draws);
		observe!([{ isIntersecting: true }]);
		expect(frames.size).toBe(1);

		const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
		document.dispatchEvent(new Event("visibilitychange"));
		flush(1048);
		expect(frames.size).toBe(0);
		hidden.mockReturnValue(false);
		document.dispatchEvent(new Event("visibilitychange"));
		expect(frames.size).toBe(1);
		hidden.mockRestore();
		engine.destroy();
	});

	it("rebuilds its GL objects when a lost context comes back", () => {
		const { gl, ledger } = fakeGl();
		const canvas = canvasWith(gl);
		const engine = createBgSea({ canvas }, { paused: true })!;
		const lost = new Event("webglcontextlost", { cancelable: true });
		canvas.dispatchEvent(lost);
		expect(lost.defaultPrevented).toBe(true);
		const draws = ledger.draws;
		engine.setOptions({ glint: 2 });
		expect(ledger.draws).toBe(draws);

		ledger.live.clear();
		ledger.uniforms = {};
		canvas.dispatchEvent(new Event("webglcontextrestored"));
		expect(ledger.uniforms.uShape).toBeDefined();
		expect(ledger.draws).toBe(draws + PASSES);
		engine.destroy();
		expect(ledger.live.size).toBe(0);
	});

	it("frees every GL object, cancels its frame and detaches on destroy", () => {
		const disconnects: string[] = [];
		const observer = (kind: string) =>
			class {
				observe() {}
				disconnect() {
					disconnects.push(kind);
				}
			};
		vi.stubGlobal("ResizeObserver", observer("resize"));
		vi.stubGlobal("IntersectionObserver", observer("intersection"));
		const { gl, ledger } = fakeGl();
		const canvas = canvasWith(gl);
		const removedDoc = vi.spyOn(document, "removeEventListener");
		const removedCanvas = vi.spyOn(canvas, "removeEventListener");
		const engine = createBgSea({ canvas })!;
		expect(frames.size).toBe(1);
		expect(ledger.live.size).toBeGreaterThan(0);
		engine.destroy();
		expect(ledger.live.size).toBe(0);
		expect(frames.size).toBe(0);
		expect(ledger.lost).toBe(1);
		expect(disconnects.sort()).toEqual(["intersection", "resize"]);
		expect(removedDoc).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
		expect(removedCanvas).toHaveBeenCalledWith("webglcontextlost", expect.any(Function), false);
		expect(removedCanvas).toHaveBeenCalledWith("webglcontextrestored", expect.any(Function), false);

		const draws = ledger.draws;
		engine.setOptions({ speed: 3 });
		engine.resize();
		engine.destroy();
		expect(ledger.draws).toBe(draws);
		expect(ledger.lost).toBe(1);
		removedDoc.mockRestore();
	});

	it("keeps the context when asked to, for a canvas that is reused", () => {
		const { gl, ledger } = fakeGl();
		const engine = createBgSea({ canvas: canvasWith(gl) }, { releaseContext: false })!;
		engine.destroy();
		expect(ledger.lost).toBe(0);
		expect(ledger.live.size).toBe(0);
	});
});
