/**
 * Tone: night stays bit-identical, day and auto resolve from what is behind the
 * glass. Same fake WebGL2 ledger as glass-engine.test.ts: the contract, never
 * pixels (pixels are checked in a browser).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

type Call = [string, unknown[]];

let calls: Call[];
let frames: FrameRequestCallback[];
let clock: number;
/** The colour every 2D `getImageData` returns (the blurred backdrop under the glass). */
let backPixel: [number, number, number, number];

function fakeGL(): WebGL2RenderingContext {
	const values: Record<string, (...a: unknown[]) => unknown> = {
		createShader: () => ({}),
		createProgram: () => ({}),
		createTexture: () => ({}),
		createVertexArray: () => ({}),
		getShaderParameter: () => true,
		getProgramParameter: () => true,
		getUniformLocation: (_p, name) => ({ name }),
		getParameter: () => 4096,
		isContextLost: () => false,
	};
	return new Proxy({} as WebGL2RenderingContext, {
		get(_t, key) {
			if (typeof key !== "string") return undefined;
			if (/^[A-Z0-9_]+$/.test(key)) return key.length;
			return (...args: unknown[]) => {
				calls.push([key, args]);
				return values[key]?.(...args);
			};
		},
	});
}

function fake2D(): CanvasRenderingContext2D {
	return new Proxy({} as CanvasRenderingContext2D, {
		get(_t, key) {
			if (key === "getImageData") return () => ({ data: new Uint8ClampedArray(backPixel) });
			return () => undefined;
		},
		set: () => true,
	});
}

function flush(max = 600): number {
	let n = 0;
	while (frames.length && n < max) {
		const batch = frames;
		frames = [];
		clock += 16;
		for (const f of batch) f(clock);
		n++;
	}
	return n;
}

async function load() {
	vi.resetModules();
	return import("./glass-engine.js");
}

function host(parent: HTMLElement = document.body) {
	const h = document.createElement("div");
	const canvas = document.createElement("canvas");
	const inner = document.createElement("div");
	inner.textContent = "Label";
	h.append(canvas, inner);
	parent.append(h);
	return { host: h, canvas, inner };
}

/** Every uniform write, in order, as [uniform name, values]. */
function uniformLog(): [string, number[]][] {
	return calls
		.filter((c) => c[0].startsWith("uniform"))
		.map(([, args]) => {
			const [loc, ...rest] = args as [{ name: string }, ...unknown[]];
			const values = rest.flatMap((r) =>
				ArrayBuffer.isView(r) ? [...(r as Float32Array)] : [r as number]
			);
			return [loc.name, values.map((x) => Math.fround(x))];
		});
}

function lastUniform(name: string): number[] | undefined {
	return uniformLog()
		.filter(([n]) => n === name)
		.at(-1)?.[1];
}

let restoreRects: (() => void) | null = null;

beforeEach(() => {
	calls = [];
	frames = [];
	clock = 0;
	backPixel = [16, 16, 20, 255];
	vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
		this: HTMLCanvasElement,
		type: string
	) {
		if (type === "webgl2") return fakeGL();
		if (type === "2d") return fake2D();
		return null;
	} as unknown as HTMLCanvasElement["getContext"]);
	vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
		frames.push(cb);
		return frames.length;
	});
	vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {
		frames = [];
	});
	// A text box, so the contrast floor is exercised.
	const proto = Range.prototype as Range & { getClientRects?: () => DOMRectList };
	const original = proto.getClientRects;
	proto.getClientRects = function (this: Range) {
		const w = (this.startContainer.textContent ?? "").length * 8;
		return [{ left: 10, top: 6, right: 10 + w, bottom: 22, width: w, height: 16 }] as never;
	};
	restoreRects = () => {
		proto.getClientRects = original!;
	};
});

afterEach(() => {
	restoreRects?.();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	document.body.innerHTML = "";
	document.body.removeAttribute("style");
	document.documentElement.removeAttribute("style");
	document.documentElement.removeAttribute("class");
});

/**
 * A fixed scene that walks every uniform: a lone button with text, a group with
 * a lens over a canvas backdrop, a held band, a held light, a hover and a press.
 * `extra` is spread into every view's options (the tone under test).
 */
async function scene(extra: Record<string, unknown>): Promise<[string, number[]][]> {
	const { attachGlass } = await load();
	const a = attachGlass({ ...host(), reducedMotion: true, ...extra })!;
	const button = a.addShape(null, { radius: 22, glow: "cyan" });
	const source = document.createElement("canvas");
	source.width = source.height = 8;
	const b = attachGlass({ ...host(), backdrop: source, smoke: 0.5, frost: 0.2, ...extra })!;
	b.addShape(null, { rect: { x: 0, y: 0, width: 200, height: 40 }, glow: "violet", band: 0.4 });
	const lens = b.addShape(null, {
		kind: "lens",
		rect: { x: 20, y: 4, width: 60, height: 32 },
		glow: "#f5b544",
		light: 0.5,
	});
	flush();
	button.hover(true);
	button.press(30, 12);
	flush(12);
	lens.press();
	flush(8);
	button.release();
	flush();
	return uniformLog();
}

const FIXTURE = join(dirname(new URL(import.meta.url).pathname), "glass-engine.night.fixture.json");

describe("glass tone", () => {
	it("draws tone night with exactly the uniforms the engine wrote before tones existed", async () => {
		const log = await scene({ tone: "night" });
		if (process.env.GLASS_RECORD_NIGHT) {
			writeFileSync(FIXTURE, JSON.stringify(log) + "\n");
			return;
		}
		const before = JSON.parse(readFileSync(FIXTURE, "utf8")) as [string, number[]][];
		// Every uniform the shader had before tones, in the same order, with the
		// same values; the uniforms tones added are left out, then checked below.
		const added = new Set(["uTone", "uPageLum"]);
		expect(log.filter(([n]) => !added.has(n))).toEqual(before);
		for (const [n, values] of log) if (n === "uTone") expect(values).toEqual([0]);
	});
});
