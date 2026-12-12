/**
 * Engine lifecycle against a fake WebGL2 ledger. jsdom has no GL and no
 * layout, so these tests assert the contract (contexts, programs, draws,
 * loop, listeners, restore), never pixels; pixels are checked in a browser.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Call = [string, unknown[]];

interface Ledger {
	calls: Call[];
	glCanvases: HTMLCanvasElement[];
	webgl2: boolean;
	lost: boolean;
	drawImages: number;
}

let ledger: Ledger;
let frames: FrameRequestCallback[];
let clock: number;

function fakeGL(): WebGL2RenderingContext {
	const values: Record<string, (...a: unknown[]) => unknown> = {
		createShader: () => ({}),
		createProgram: () => ({ id: Math.random() }),
		createTexture: () => ({}),
		createVertexArray: () => ({}),
		getShaderParameter: () => true,
		getProgramParameter: () => true,
		getUniformLocation: (_p, name) => ({ name }),
		getParameter: () => 4096,
		isContextLost: () => ledger.lost,
	};
	return new Proxy({} as WebGL2RenderingContext, {
		get(_t, key) {
			if (typeof key !== "string") return undefined;
			if (/^[A-Z0-9_]+$/.test(key)) return key.length; // GL enum stand-in
			return (...args: unknown[]) => {
				ledger.calls.push([key, args]);
				return values[key]?.(...args);
			};
		},
	});
}

function fake2D(): CanvasRenderingContext2D {
	return new Proxy({} as CanvasRenderingContext2D, {
		get(_t, key) {
			if (key === "drawImage")
				return () => {
					ledger.drawImages++;
				};
			if (key === "getImageData") return () => ({ data: new Uint8ClampedArray(4) });
			return () => undefined;
		},
		set: () => true,
	});
}

function count(name: string): number {
	return ledger.calls.filter((c) => c[0] === name).length;
}
function argsOf(name: string): unknown[][] {
	return ledger.calls.filter((c) => c[0] === name).map((c) => c[1]);
}

/** Run queued animation frames until the loop sleeps (or `max` frames). */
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

function host(): { host: HTMLElement; canvas: HTMLCanvasElement; inner: HTMLElement } {
	const h = document.createElement("div");
	const canvas = document.createElement("canvas");
	const inner = document.createElement("div");
	inner.textContent = "Label";
	h.append(canvas, inner);
	document.body.append(h);
	return { host: h, canvas, inner };
}

beforeEach(() => {
	ledger = { calls: [], glCanvases: [], webgl2: true, lost: false, drawImages: 0 };
	frames = [];
	clock = 0;
	vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
		this: HTMLCanvasElement,
		type: string
	) {
		if (type === "webgl2") {
			if (!ledger.webgl2) return null;
			ledger.glCanvases.push(this);
			return fakeGL();
		}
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
});

afterEach(() => {
	vi.restoreAllMocks();
	document.body.innerHTML = "";
});

describe("glass engine", () => {
	it("returns null without WebGL2 and leaves the host untouched", async () => {
		ledger.webgl2 = false;
		const { attachGlass } = await load();
		const h = host();
		expect(attachGlass(h)).toBeNull();
		expect(h.host.hasAttribute("data-glass")).toBe(false);
		expect(frames.length).toBe(0);
	});

	it("shares one context and compiles the two variants once for N views", async () => {
		const { attachGlass } = await load();
		const views = [host(), host(), host()].map((h) => attachGlass(h)!);
		views[0]!.addShape(null);
		views[1]!.addShape(null);
		views[2]!.addShape(null);
		views[2]!.addShape(null);
		flush();
		expect(ledger.glCanvases.length).toBe(1);
		expect(count("createProgram")).toBe(2);
		expect(count("compileShader")).toBe(4);
	});

	it("sets a viewport, uniforms and one draw per view, picking the variant by shape count", async () => {
		const { attachGlass } = await load();
		const a = attachGlass(host())!;
		const b = attachGlass(host())!;
		a.addShape(null);
		b.addShape(null);
		b.addShape(null, { kind: "lens" });
		ledger.calls = [];
		flush();
		expect(count("drawArrays")).toBe(2);
		const viewports = argsOf("viewport");
		expect(viewports.length).toBe(2);
		expect(viewports[0]![1]).not.toBe(viewports[1]![1]); // distinct slots
		const counts = argsOf("uniform1i").filter((a) => (a[0] as { name: string }).name === "uCount");
		expect(counts.map((a) => a[1])).toEqual([1, 2]);
		const programs = argsOf("useProgram").map((a) => a[0]);
		expect(programs[0]).not.toBe(programs[1]);
		expect(ledger.drawImages).toBe(2);
	});

	it("marks the host after its first good frame and clears it on detach", async () => {
		const { attachGlass } = await load();
		const h = host();
		const view = attachGlass(h)!;
		view.addShape(null);
		expect(h.host.getAttribute("data-glass")).toBeNull();
		flush();
		expect(h.host.getAttribute("data-glass")).toBe("on");
		view.detach();
		expect(h.host.hasAttribute("data-glass")).toBe(false);
	});

	it("sleeps at rest: no frame requested and nothing drawn when idle", async () => {
		const { attachGlass } = await load();
		attachGlass(host())!.addShape(null);
		flush();
		expect(frames.length).toBe(0);
		ledger.calls = [];
		flush();
		expect(count("drawArrays")).toBe(0);
	});

	it("runs the loop while a spring moves, then stops", async () => {
		const { attachGlass } = await load();
		const shape = attachGlass(host())!.addShape(null);
		flush();
		ledger.calls = [];
		shape.hover(true);
		const n = flush();
		expect(n).toBeGreaterThan(5);
		expect(n).toBeLessThan(600);
		expect(frames.length).toBe(0);
		expect(count("drawArrays")).toBeGreaterThan(5);
	});

	it("ignores an update that changes nothing", async () => {
		const { attachGlass } = await load();
		const view = attachGlass(host())!;
		const shape = view.addShape(null, { radius: 12, glow: "cyan" });
		flush();
		shape.update({ radius: 12, glow: "cyan" });
		view.update({ smoke: 0.62, frost: 0.5 });
		expect(frames.length).toBe(0);
		shape.update({ radius: 14 });
		expect(frames.length).toBe(1);
	});

	it("draws exactly one frame per change under reduced motion", async () => {
		const { attachGlass } = await load();
		const shape = attachGlass({ ...host(), reducedMotion: true })!.addShape(null);
		flush();
		ledger.calls = [];
		shape.hover(true);
		expect(flush()).toBe(1);
		expect(count("drawArrays")).toBe(1);
		ledger.calls = [];
		shape.press();
		expect(flush()).toBe(1);
		expect(count("drawArrays")).toBe(1);
	});

	it("installs document listeners on first attach, removes them on last detach, reinstalls on re-attach", async () => {
		const { attachGlass } = await load();
		const add = vi.spyOn(document, "addEventListener");
		const remove = vi.spyOn(document, "removeEventListener");
		const vis = (spy: typeof add) =>
			spy.mock.calls.filter((c) => c[0] === "visibilitychange").length;
		const h = host();
		// Strict Mode: mount, unmount, mount again on the same elements.
		const first = attachGlass(h)!;
		const other = attachGlass(host())!;
		expect(vis(add)).toBe(1);
		first.detach();
		expect(vis(remove)).toBe(0);
		other.detach();
		expect(vis(remove)).toBe(1);
		const again = attachGlass(h)!;
		expect(vis(add)).toBe(2);
		again.addShape(null);
		flush();
		expect(h.host.getAttribute("data-glass")).toBe("on");
		expect(ledger.glCanvases.length).toBe(1); // the context survived
	});

	it("removes its shape listeners on detach", async () => {
		const { attachGlass } = await load();
		const h = host();
		const remove = vi.spyOn(h.host, "removeEventListener");
		const view = attachGlass(h)!;
		view.addShape(null);
		view.detach();
		const types = remove.mock.calls.map((c) => c[0]);
		expect(types).toEqual(expect.arrayContaining(["pointerenter", "pointerdown", "keydown"]));
	});

	it("stops on context loss and rebuilds programs after restore", async () => {
		const { attachGlass } = await load();
		const h = host();
		attachGlass(h)!.addShape(null);
		flush();
		const glCanvas = ledger.glCanvases[0]!;
		ledger.lost = true;
		glCanvas.dispatchEvent(new Event("webglcontextlost"));
		expect(frames.length).toBe(0);
		ledger.lost = false;
		ledger.calls = [];
		glCanvas.dispatchEvent(new Event("webglcontextrestored"));
		expect(count("createProgram")).toBe(2);
		flush();
		expect(count("drawArrays")).toBe(1);
	});

	it("keeps a lens inside its body", async () => {
		const { attachGlass, GLASS_LENS_INSET } = await load();
		const view = attachGlass({ ...host(), reducedMotion: true })!;
		view.addShape(null, { rect: { x: 0, y: 0, width: 200, height: 40 } });
		view.addShape(null, { kind: "lens", rect: { x: 180, y: 4, width: 60, height: 32 } });
		ledger.calls = [];
		flush();
		const rects = argsOf("uniform4fv").find((a) => (a[0] as { name: string }).name === "uRect")!;
		const data = rects[1] as Float32Array;
		const bodyRight = data[0]! + data[2]!;
		const lensRight = data[4]! + data[6]!;
		expect(lensRight).toBeCloseTo(bodyRight - GLASS_LENS_INSET, 3);
	});

	it("falls back to flat smoke for a cross-origin image without CORS", async () => {
		const { attachGlass } = await load();
		const img = document.createElement("img");
		Object.defineProperty(img, "complete", { value: true });
		Object.defineProperty(img, "naturalWidth", { value: 10 });
		Object.defineProperty(img, "naturalHeight", { value: 10 });
		img.src = "https://elsewhere.example/a.png";
		document.body.append(img);
		const view = attachGlass({ ...host(), backdrop: img })!;
		view.addShape(null);
		ledger.calls = [];
		expect(() => flush()).not.toThrow();
		const hasBack = argsOf("uniform1f").find((a) => (a[0] as { name: string }).name === "uHasBack");
		expect(hasBack![1]).toBe(0);
		expect(count("texImage2D")).toBe(0);
	});

	it("uploads a same-origin canvas backdrop", async () => {
		const { attachGlass } = await load();
		const source = document.createElement("canvas");
		source.width = source.height = 8;
		attachGlass({ ...host(), backdrop: source })!.addShape(null);
		expect(count("texImage2D")).toBe(1);
		ledger.calls = [];
		flush();
		const hasBack = argsOf("uniform1f").find((a) => (a[0] as { name: string }).name === "uHasBack");
		expect(hasBack![1]).toBe(1);
	});

	it("caps a view at GLASS_MAX_SHAPES shapes", async () => {
		const { attachGlass } = await load();
		const { GLASS_MAX_SHAPES } = await import("./glass-shader.js");
		const view = attachGlass(host())!;
		for (let i = 0; i < GLASS_MAX_SHAPES; i++) view.addShape(null);
		expect(() => view.addShape(null)).toThrow();
	});

	it("resolves house hue names and hex colours", async () => {
		const { resolveGlassHue } = await load();
		expect(resolveGlassHue("#fff")).toEqual([1, 1, 1]);
		expect(resolveGlassHue("cyan")).toEqual(resolveGlassHue("#22d3ee"));
		expect(resolveGlassHue("not a colour")).toEqual(resolveGlassHue("violet"));
	});
});
