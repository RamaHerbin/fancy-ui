import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	breeze,
	createOrnament,
	fallbackSphere,
	isMoving,
	isSettled,
	MAX_STEP,
	metalFor,
	mulberry32,
	ornamentGeometry,
	parseHexColor,
	PENDULUM_REST,
	softLimit,
	stepPendulum,
	swingFrequency,
	type PendulumParams,
} from "./ornament-core";

const FALLBACK = [0.1, 0.2, 0.3] as const;

describe("parseHexColor", () => {
	it("reads the long and the short form", () => {
		expect(parseHexColor("#ff0000", FALLBACK)).toEqual([1, 0, 0]);
		expect(parseHexColor("#0f0", FALLBACK)).toEqual([0, 1, 0]);
		expect(parseHexColor("  0000FF ", FALLBACK)).toEqual([0, 0, 1]);
	});

	it("falls back on anything else, as a fresh array", () => {
		for (const bad of [undefined, "", "red", "#12", "#gggggg"]) {
			const out = parseHexColor(bad, FALLBACK);
			expect(out).toEqual([0.1, 0.2, 0.3]);
			expect(out).not.toBe(FALLBACK);
		}
	});
});

describe("metalFor", () => {
	it("is gold on most colours and silver on a warm yellow", () => {
		const red = metalFor([0.6, 0.1, 0.17]);
		const gold = metalFor([0.79, 0.64, 0.29]);
		const grey = metalFor([0.72, 0.75, 0.8]);
		expect(red[0]).toBeGreaterThan(red[2]);
		expect(grey).toEqual(red);
		expect(gold[2]).toBeGreaterThan(gold[0] - 0.1);
		expect(gold).not.toEqual(red);
	});
});

describe("fallbackSphere", () => {
	it("is a radial gradient in the given colour", () => {
		expect(fallbackSphere("#9b1c2c")).toMatch(/^radial-gradient\(.*#9b1c2c 24%/);
	});
});

describe("ornamentGeometry", () => {
	it("is twice the sphere wide and holds thread, cap and sphere", () => {
		const g = ornamentGeometry(120, 96);
		expect(g.width).toBe(240);
		expect(g.radius).toBe(60);
		expect(g.capTop).toBeGreaterThan(96);
		expect(g.arm).toBeGreaterThan(g.capTop + g.radius);
		expect(g.height).toBeGreaterThan(g.arm + g.radius);
	});

	it("keeps the sphere inside the box at the largest swing", () => {
		for (const [size, thread] of [
			[60, 0],
			[120, 96],
			[200, 300],
		] as const) {
			const g = ornamentGeometry(size, thread);
			expect(g.maxAngle).toBeGreaterThan(0);
			expect(Math.sin(g.maxAngle) * g.arm + g.radius).toBeLessThanOrEqual(g.width / 2 + 1e-9);
		}
	});

	it("survives nonsense", () => {
		const g = ornamentGeometry(Number.NaN, -10);
		expect(Number.isFinite(g.height)).toBe(true);
		expect(g.capTop).toBeGreaterThan(0);
	});
});

describe("mulberry32", () => {
	it("is deterministic per seed and stays in [0, 1)", () => {
		const a = mulberry32(7);
		const b = mulberry32(7);
		const c = mulberry32(8);
		const first = a();
		expect(first).toBe(b());
		expect(first).not.toBe(c());
		for (let i = 0; i < 100; i++) {
			const x = a();
			expect(x).toBeGreaterThanOrEqual(0);
			expect(x).toBeLessThan(1);
		}
	});
});

describe("softLimit", () => {
	it("is linear near zero and never passes the limit", () => {
		expect(softLimit(0.01, 0.3)).toBeCloseTo(0.01, 3);
		expect(Math.abs(softLimit(50, 0.3))).toBeLessThanOrEqual(0.3);
		expect(softLimit(-50, 0.3)).toBeLessThan(0);
		expect(softLimit(1, 0)).toBe(0);
	});
});

describe("breeze", () => {
	it("is still without swing and bounded with it", () => {
		expect(breeze(3, 0, 1, 0.3)).toBe(0);
		for (let t = 0; t < 30; t += 0.37) {
			expect(Math.abs(breeze(t, 1, 1, 0.3))).toBeLessThanOrEqual(0.3 * 0.6 + 1e-9);
		}
	});
});

describe("stepPendulum", () => {
	const g = ornamentGeometry(120, 96);
	const params: PendulumParams = {
		arm: g.arm,
		maxAngle: g.maxAngle,
		swing: 0,
		phase: 0,
		dragging: false,
	};

	it("swings back toward the middle", () => {
		const next = stepPendulum({ ...PENDULUM_REST, angle: 0.2 }, 0.016, params);
		expect(next.velocity).toBeLessThan(0);
		expect(next.angle).toBeLessThan(0.2);
	});

	it("clamps a long frame so a background tab does not teleport", () => {
		const long = stepPendulum({ ...PENDULUM_REST, velocity: 1 }, 5, params);
		const capped = stepPendulum({ ...PENDULUM_REST, velocity: 1 }, MAX_STEP, params);
		expect(long).toEqual(capped);
		expect(stepPendulum(PENDULUM_REST, -1, params)).toEqual(PENDULUM_REST);
	});

	it("holds the swing while dragged but lets the twist ring", () => {
		const held = { ...PENDULUM_REST, angle: 0.2, velocity: 1, twistVelocity: 1 };
		const next = stepPendulum(held, 0.016, { ...params, dragging: true });
		expect(next.angle).toBe(0.2);
		expect(next.twist).not.toBe(0);
	});

	it("never leaves the box", () => {
		let state = { ...PENDULUM_REST, velocity: 40 };
		for (let i = 0; i < 200; i++) {
			state = stepPendulum(state, 0.016, params);
			expect(Math.abs(state.angle)).toBeLessThanOrEqual(g.maxAngle + 1e-9);
		}
	});

	it("winds the twist as it swings", () => {
		const next = stepPendulum({ ...PENDULUM_REST, velocity: 1 }, 0.05, params);
		expect(next.twistVelocity).toBeGreaterThan(0);
	});

	it("settles to exactly rest after a push, with no swing", () => {
		let state = { ...PENDULUM_REST, angle: 0.25, twist: 0.4 };
		let steps = 0;
		while (isMoving(state, 0, false) && steps < 20000) {
			state = stepPendulum(state, 0.016, params);
			steps++;
		}
		expect(steps).toBeLessThan(20000);
		expect(state.angle).toBe(0);
		expect(state.velocity).toBe(0);
		expect(state.twist).toBe(0);
		expect(isSettled(state)).toBe(true);
	});

	it("keeps swaying with swing, and the sway stays gentle", () => {
		let state = PENDULUM_REST;
		let peak = 0;
		for (let i = 0; i < 1500; i++) {
			state = stepPendulum(state, 0.016, { ...params, swing: 1 });
			peak = Math.max(peak, Math.abs(state.angle));
		}
		expect(peak).toBeGreaterThan(0.02);
		expect(peak).toBeLessThanOrEqual(g.maxAngle);
		expect(isMoving(state, 1, false)).toBe(true);
	});

	it("swings slower on a longer thread", () => {
		expect(swingFrequency(400)).toBeLessThan(swingFrequency(100));
	});
});

/** The slice of WebGL the engine uses, counting what it allocates and frees. */
function fakeGl(overrides: Record<string, unknown> = {}) {
	const ledger = {
		live: new Set<string>(),
		draws: 0,
		lost: 0,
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
		COLOR_BUFFER_BIT: 18,
		TRIANGLES: 19,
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
	const g = ornamentGeometry(120, 96);
	Object.defineProperty(canvas, "clientWidth", { value: g.width });
	Object.defineProperty(canvas, "clientHeight", { value: g.height });
	canvas.getBoundingClientRect = () =>
		({ left: 0, top: 0, width: g.width, height: g.height }) as DOMRect;
	canvas.getContext = (() => gl) as unknown as HTMLCanvasElement["getContext"];
	return canvas;
}

/** A pointer event at canvas coordinates. */
function pointer(type: string, x: number, y: number, timeStamp: number): Event {
	const event = new Event(type);
	Object.assign(event, { pointerId: 1, pointerType: "touch", button: 0, clientX: x, clientY: y });
	Object.defineProperty(event, "timeStamp", { value: timeStamp });
	return event;
}

describe("createOrnament", () => {
	let frames: Map<number, FrameRequestCallback>;
	let nextFrame: number;
	const g = ornamentGeometry(120, 96);
	const centreX = g.width / 2;
	const centreY = g.arm;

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
		expect(createOrnament({ canvas: canvasWith(null) })).toBeNull();
		const { gl, ledger } = fakeGl({ getShaderParameter: () => false });
		expect(createOrnament({ canvas: canvasWith(gl) })).toBeNull();
		expect(ledger.live.size).toBe(0);
	});

	it("frees a program that fails to link", () => {
		const { gl, ledger } = fakeGl({ getProgramParameter: () => false });
		expect(createOrnament({ canvas: canvasWith(gl) })).toBeNull();
		expect(ledger.live.size).toBe(0);
	});

	it("paints one frame and sleeps when still and without swing", () => {
		const { gl, ledger } = fakeGl();
		const engine = createOrnament({ canvas: canvasWith(gl) }, { swing: 0, finish: "glitter" })!;
		expect(engine).not.toBeNull();
		expect(ledger.draws).toBe(1);
		expect(frames.size).toBe(0);
		expect(ledger.uniforms.uFinish).toEqual([2]);
		expect(ledger.uniforms.uAngle).toEqual([0]);
		engine.destroy();
	});

	it("keeps a loop while it sways, and draws one still frame under reduced motion", () => {
		const { gl, ledger } = fakeGl();
		const engine = createOrnament({ canvas: canvasWith(gl) }, { swing: 1 })!;
		expect(frames.size).toBe(1);
		for (let t = 1000; t < 3000; t += 16) flush(t);
		expect(engine.getAngle()).not.toBe(0);
		expect(frames.size).toBe(1);

		engine.setOptions({ reducedMotion: true });
		flush(3016);
		expect(frames.size).toBe(0);
		expect(engine.getAngle()).toBe(0);
		expect(ledger.uniforms.uAngle).toEqual([0]);
		engine.destroy();
	});

	it("starts reduced: one frame, no loop, and input is ignored", () => {
		const { gl, ledger } = fakeGl();
		const canvas = canvasWith(gl);
		const root = document.createElement("div");
		const engine = createOrnament({ canvas, root }, { swing: 1, reducedMotion: true })!;
		expect(ledger.draws).toBe(1);
		expect(frames.size).toBe(0);
		canvas.dispatchEvent(pointer("pointerdown", centreX, centreY, 0));
		canvas.dispatchEvent(pointer("pointermove", centreX + 60, centreY, 16));
		root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
		expect(engine.getAngle()).toBe(0);
		expect(frames.size).toBe(0);
		engine.destroy();
	});

	it("follows a drag on the sphere and swings after release", () => {
		const { gl } = fakeGl();
		const canvas = canvasWith(gl);
		const engine = createOrnament({ canvas }, { swing: 0 })!;
		canvas.dispatchEvent(pointer("pointerdown", centreX, centreY, 0));
		canvas.dispatchEvent(pointer("pointermove", centreX + 40, centreY, 16));
		const pulled = engine.getAngle();
		expect(pulled).toBeGreaterThan(0.1);
		expect(pulled).toBeLessThanOrEqual(g.maxAngle);
		canvas.dispatchEvent(pointer("pointerup", centreX + 40, centreY, 32));
		let crossed = false;
		for (let t = 48; t < 3000; t += 16) {
			flush(t);
			if (engine.getAngle() < 0) crossed = true;
		}
		expect(crossed).toBe(true);
		engine.destroy();
	});

	it("hit-tests in layout pixels when the ornament is scaled", () => {
		for (const scale of [0.5, 2]) {
			const { gl } = fakeGl();
			const canvas = canvasWith(gl);
			canvas.getBoundingClientRect = () =>
				({ left: 10, top: 20, width: g.width * scale, height: g.height * scale }) as DOMRect;
			const engine = createOrnament({ canvas }, { swing: 0 })!;
			const x = 10 + centreX * scale;
			const y = 20 + centreY * scale;
			canvas.dispatchEvent(pointer("pointerdown", x, y, 0));
			canvas.dispatchEvent(pointer("pointermove", x + 40 * scale, y, 16));
			expect(engine.getAngle()).toBeGreaterThan(0.1);
			engine.destroy();
		}
	});

	it("ignores a press away from the ornament", () => {
		const { gl } = fakeGl();
		const canvas = canvasWith(gl);
		const engine = createOrnament({ canvas }, { swing: 0 })!;
		canvas.dispatchEvent(pointer("pointerdown", 4, 4, 0));
		canvas.dispatchEvent(pointer("pointermove", 80, 4, 16));
		expect(engine.getAngle()).toBe(0);
		expect(frames.size).toBe(0);
		engine.destroy();
	});

	it("is nudged by a pointer passing over it, in the direction of travel", () => {
		const { gl } = fakeGl();
		const canvas = canvasWith(gl);
		const engine = createOrnament({ canvas }, { swing: 0 })!;
		canvas.dispatchEvent(pointer("pointermove", centreX - 20, centreY, 0));
		canvas.dispatchEvent(pointer("pointermove", centreX + 10, centreY, 16));
		expect(frames.size).toBe(1);
		flush(100);
		flush(116);
		flush(132);
		expect(engine.getAngle()).toBeGreaterThan(0);
		engine.destroy();
	});

	it("swings on arrow keys sent to its root, only when interactive", () => {
		const { gl } = fakeGl();
		const canvas = canvasWith(gl);
		const root = document.createElement("div");
		const engine = createOrnament({ canvas, root }, { swing: 0, interactive: false })!;
		const blocked = new KeyboardEvent("keydown", { key: "ArrowLeft", cancelable: true });
		root.dispatchEvent(blocked);
		expect(blocked.defaultPrevented).toBe(false);
		expect(frames.size).toBe(0);

		engine.setOptions({ interactive: true });
		const key = new KeyboardEvent("keydown", { key: "ArrowLeft", cancelable: true });
		root.dispatchEvent(key);
		expect(key.defaultPrevented).toBe(true);
		flush(0);
		flush(16);
		flush(32);
		expect(engine.getAngle()).toBeLessThan(0);
		engine.destroy();
	});

	it("gives a push on Enter and Space", () => {
		const { gl } = fakeGl();
		const root = document.createElement("div");
		const engine = createOrnament({ canvas: canvasWith(gl), root }, { swing: 0 })!;
		const space = new KeyboardEvent("keydown", { key: " ", cancelable: true });
		root.dispatchEvent(space);
		expect(space.defaultPrevented).toBe(true);
		flush(0);
		flush(16);
		flush(32);
		expect(engine.getAngle()).toBeGreaterThan(0);
		engine.destroy();
	});

	it("repaints live options while asleep, and resizes its geometry", () => {
		const { gl, ledger } = fakeGl();
		const engine = createOrnament({ canvas: canvasWith(gl) }, { swing: 0 })!;
		const before = ledger.draws;
		engine.setOptions({ color: "#ff0000", band: "dots", glow: 2 });
		expect(ledger.draws).toBe(before + 1);
		expect(ledger.uniforms.uColor).toEqual([1, 0, 0]);
		expect(ledger.uniforms.uBand).toEqual([2]);
		expect(ledger.uniforms.uGlow).toEqual([1]);
		const radius = ledger.uniforms.uRadius![0] as number;
		engine.setOptions({ size: 60 });
		expect(ledger.uniforms.uRadius![0]).toBeCloseTo(radius / 2);
		engine.destroy();
	});

	it("frees every GL object, cancels its frame and detaches on destroy", () => {
		const { gl, ledger } = fakeGl();
		const canvas = canvasWith(gl);
		const root = document.createElement("div");
		const removed = vi.spyOn(document, "removeEventListener");
		const rootRemoved = vi.spyOn(root, "removeEventListener");
		const engine = createOrnament({ canvas, root }, { swing: 1 })!;
		expect(frames.size).toBe(1);
		engine.destroy();
		expect(ledger.live.size).toBe(0);
		expect(frames.size).toBe(0);
		expect(ledger.lost).toBe(1);
		expect(removed).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
		expect(rootRemoved).toHaveBeenCalledWith("keydown", expect.any(Function));

		const draws = ledger.draws;
		engine.setOptions({ swing: 0.5 });
		engine.destroy();
		expect(ledger.draws).toBe(draws);
		expect(frames.size).toBe(0);
		expect(ledger.lost).toBe(1);
		removed.mockRestore();
	});

	it("keeps the context when asked to, for a canvas that is reused", () => {
		const { gl, ledger } = fakeGl();
		const engine = createOrnament({ canvas: canvasWith(gl) }, { releaseContext: false })!;
		engine.destroy();
		expect(ledger.lost).toBe(0);
		expect(ledger.live.size).toBe(0);
	});

	it("stops on a lost context and rebuilds when it is restored", () => {
		const { gl, ledger } = fakeGl();
		const canvas = canvasWith(gl);
		const engine = createOrnament({ canvas }, { swing: 1 })!;
		const lost = new Event("webglcontextlost", { cancelable: true });
		canvas.dispatchEvent(lost);
		expect(lost.defaultPrevented).toBe(true);
		expect(frames.size).toBe(0);
		const draws = ledger.draws;
		canvas.dispatchEvent(new Event("webglcontextrestored"));
		expect(frames.size).toBe(1);
		flush(16);
		expect(ledger.draws).toBeGreaterThan(draws);
		engine.destroy();
	});
});
