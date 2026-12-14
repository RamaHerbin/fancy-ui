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
	shaderOk: boolean;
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
		getShaderParameter: () => ledger.shaderOk,
		getExtension: (name) =>
			name === "WEBGL_lose_context"
				? { loseContext: () => ledger.calls.push(["loseContext", []]) }
				: null,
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
	ledger = {
		calls: [],
		glCanvases: [],
		webgl2: true,
		lost: false,
		shaderOk: true,
		drawImages: 0,
	};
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

	it("stops on context loss, falls back to CSS, and rebuilds after restore", async () => {
		const { attachGlass } = await load();
		const h = host();
		const source = document.createElement("canvas");
		source.width = source.height = 8;
		const shape = attachGlass({ ...h, backdrop: source })!.addShape(null);
		flush();
		expect(h.host.getAttribute("data-glass")).toBe("on");
		shape.hover(true); // motion in flight when the context goes
		expect(frames.length).toBe(1);
		const glCanvas = ledger.glCanvases[0]!;
		ledger.lost = true;
		glCanvas.dispatchEvent(new Event("webglcontextlost"));
		expect(frames.length).toBe(0);
		expect(h.host.hasAttribute("data-glass")).toBe(false);
		shape.press(); // nothing may be scheduled while the context is lost
		expect(frames.length).toBe(0);
		ledger.lost = false;
		ledger.calls = [];
		glCanvas.dispatchEvent(new Event("webglcontextrestored"));
		expect(count("createProgram")).toBe(2);
		expect(count("texImage2D")).toBe(1); // the backdrop texture is recreated
		flush();
		expect(count("drawArrays")).toBeGreaterThan(0);
		expect(h.host.getAttribute("data-glass")).toBe("on");
	});

	it("keeps the CSS fallback when programs fail to build again after a restore", async () => {
		const { attachGlass } = await load();
		const h = host();
		attachGlass(h)!.addShape(null);
		flush();
		const glCanvas = ledger.glCanvases[0]!;
		glCanvas.dispatchEvent(new Event("webglcontextlost"));
		h.host.setAttribute("data-glass", "on"); // even if something set it again
		ledger.shaderOk = false;
		glCanvas.dispatchEvent(new Event("webglcontextrestored"));
		expect(h.host.hasAttribute("data-glass")).toBe(false);
	});

	it("remembers a failed shader build and gives its context back", async () => {
		ledger.shaderOk = false;
		const { attachGlass } = await load();
		const results = [host(), host(), host()].map((h) => attachGlass(h));
		expect(results).toEqual([null, null, null]);
		expect(ledger.glCanvases.length).toBe(1);
		expect(count("loseContext")).toBe(1);
		expect(ledger.glCanvases[0]!.width).toBe(0);
	});

	it("redraws in the same callback when a resize clears the canvas", async () => {
		const { attachGlass } = await load();
		const h = host();
		const view = attachGlass(h)!;
		view.addShape(null);
		flush();
		ledger.calls = [];
		const copies = ledger.drawImages;
		view.refresh(); // same size: the next frame is enough
		expect(count("drawArrays")).toBe(0);
		flush();
		ledger.calls = [];
		Object.defineProperty(h.host, "offsetWidth", { configurable: true, value: 120 });
		const before = ledger.drawImages;
		view.refresh();
		expect(h.canvas.width).toBe(120 + 48);
		expect(count("drawArrays")).toBe(1); // before any animation frame runs
		expect(ledger.drawImages).toBe(before + 1);
		expect(copies).toBeLessThan(before);
	});

	it("fits a view taller than the buffer limit and gives the buffer back on the last detach", async () => {
		const { attachGlass } = await load();
		const h = host();
		Object.defineProperty(h.host, "offsetHeight", { configurable: true, value: 10_000 });
		const view = attachGlass(h)!;
		view.addShape(null);
		ledger.calls = [];
		flush();
		const glCanvas = ledger.glCanvases[0]!;
		const [, , , vh] = argsOf("viewport")[0] as number[];
		expect(vh).toBeLessThanOrEqual(4096);
		expect(h.canvas.height).toBeLessThanOrEqual(4096);
		expect(glCanvas.height).toBeLessThanOrEqual(4096);
		expect(glCanvas.height).toBeGreaterThan(4000);
		view.detach();
		expect(glCanvas.width).toBe(1);
		expect(glCanvas.height).toBe(1);
	});

	it("splits views that do not fit one buffer into batches, never an empty one", async () => {
		const { attachGlass } = await load();
		const tall = () => {
			const h = host();
			Object.defineProperty(h.host, "offsetHeight", { configurable: true, value: 3000 });
			return h;
		};
		attachGlass(tall())!.addShape(null);
		attachGlass(tall())!.addShape(null);
		ledger.calls = [];
		flush();
		expect(count("drawArrays")).toBe(2);
		expect(ledger.glCanvases[0]!.height).toBeLessThanOrEqual(4096);
		for (const [, vy] of argsOf("viewport") as number[][]) expect(vy).toBeGreaterThanOrEqual(0);
	});

	it("re-measures every view when the device pixel ratio changes", async () => {
		let listener: (() => void) | null = null;
		const queries: string[] = [];
		Object.defineProperty(window, "matchMedia", {
			configurable: true,
			value: (query: string) => {
				// The theme watch asks for prefers-color-scheme: only the ratio counts here.
				const ratio = query.startsWith("(resolution");
				if (ratio) queries.push(query);
				return {
					matches: false,
					media: query,
					addEventListener: (_: string, fn: () => void) => ratio && (listener = fn),
					removeEventListener: () => ratio && (listener = null),
				};
			},
		});
		const dpr = vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(1);
		try {
			const { attachGlass } = await load();
			const h = host();
			const view = attachGlass(h)!;
			view.addShape(null);
			flush();
			expect(h.canvas.width).toBe(48);
			dpr.mockReturnValue(2);
			listener!();
			expect(h.canvas.width).toBe(96);
			expect(queries).toEqual(["(resolution: 1dppx)", "(resolution: 2dppx)"]);
			view.detach();
			expect(listener).toBeNull();
		} finally {
			delete (window as { matchMedia?: unknown }).matchMedia;
		}
	});

	it("re-measures the text box when the content changes inside a fixed-size glass", async () => {
		const proto = Range.prototype as Range & { getClientRects?: () => DOMRectList };
		const original = proto.getClientRects;
		proto.getClientRects = function (this: Range) {
			const w = (this.startContainer.textContent ?? "").length * 10;
			return [{ left: 0, top: 0, right: w, bottom: 10, width: w, height: 10 }] as never;
		};
		try {
			const { attachGlass } = await load();
			const h = host();
			attachGlass(h)!.addShape(null);
			flush();
			h.inner.textContent = "A much longer label";
			await Promise.resolve();
			expect(frames.length).toBe(1);
			ledger.calls = [];
			flush();
			const box = argsOf("uniform4f").find((a) => (a[0] as { name: string }).name === "uTextRect")!;
			expect(box[3]).toBe("A much longer label".length * 10);
		} finally {
			proto.getClientRects = original!;
		}
	});

	it("presses from the keyboard only on the focused target, and lets go when focus leaves", async () => {
		const { attachGlass } = await load();
		const h = host();
		attachGlass({ ...h, reducedMotion: true })!.addShape(null);
		flush();
		const energy = () => {
			const p = argsOf("uniform4fv").filter((a) => (a[0] as { name: string }).name === "uParam");
			return (p[p.length - 1]![1] as Float32Array)[2];
		};
		// A space typed in a field inside the glass is not a press.
		const field = document.createElement("input");
		h.inner.append(field);
		field.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
		expect(frames.length).toBe(0);
		const down = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
		h.host.dispatchEvent(down);
		expect(down.defaultPrevented).toBe(true); // no page scroll
		flush();
		expect(energy()).toBe(1);
		// Enter opened a dialog: focus left before keyup.
		h.host.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
		flush();
		expect(energy()).toBe(0);
	});

	it("keeps a pointer press when focus moves inside the glass", async () => {
		const { attachGlass } = await load();
		const h = host();
		const shape = attachGlass({ ...h, reducedMotion: true })!.addShape(null);
		flush();
		shape.press(0, 0);
		h.host.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
		ledger.calls = [];
		flush();
		const p = argsOf("uniform4fv").filter((a) => (a[0] as { name: string }).name === "uParam");
		expect((p[p.length - 1]![1] as Float32Array)[2]).toBe(1);
	});

	it("is inert after detach: no listeners from a late member, no texture from a late invalidate", async () => {
		const { attachGlass } = await load();
		const h = host();
		let invalidate: (() => void) | null = null;
		const paint = vi.fn(() => true);
		const provider = { paint, subscribe: (fn: () => void) => ((invalidate = fn), () => {}) };
		const view = attachGlass({ ...h, backdrop: provider })!;
		expect(paint).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.any(Number), {
			host: h.host,
			canvas: h.canvas,
			tone: "night",
		});
		view.detach();
		const add = vi.spyOn(h.host, "addEventListener");
		const shape = view.addShape(null);
		expect(add).not.toHaveBeenCalled();
		expect(() => (shape.press(), shape.hover(true), shape.remove())).not.toThrow();
		ledger.calls = [];
		invalidate!();
		expect(count("createTexture")).toBe(0);
		expect(frames.length).toBe(0);
	});

	it("ignores non-finite options and cannot spin on a zero-damped layout spring", async () => {
		const { attachGlass } = await load();
		const view = attachGlass(host())!;
		const rect = { x: 0, y: 0, width: 100, height: 40 };
		const shape = view.addShape(null, { rect, layoutDamping: 0, layoutFrequency: 20 });
		flush();
		view.update({ frost: Number.NaN, smoke: Number.NaN });
		shape.update({ layoutFrequency: 20 });
		expect(frames.length).toBe(0);
		shape.update({ rect: { ...rect, x: 200 } });
		expect(flush()).toBeLessThan(600);
		expect(frames.length).toBe(0);
		shape.update({ layoutDamping: Number.NaN });
		flush();
		shape.update({ layoutDamping: Number.NaN }); // NaN equals NaN for the diff
		expect(frames.length).toBe(0);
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

	it("draws the view's union radius, a hard union never as zero", async () => {
		const { attachGlass, GLASS_UNION_RADIUS } = await load();
		const view = attachGlass({ ...host(), reducedMotion: true })!;
		view.addShape(null, { rect: { x: 0, y: 0, width: 100, height: 40 } });
		const unionOf = () =>
			argsOf("uniform1f")
				.filter((a) => (a[0] as { name: string }).name === "uUnionK")
				.map((a) => a[1] as number)
				.at(-1);
		ledger.calls = [];
		flush();
		expect(unionOf()).toBe(GLASS_UNION_RADIUS);
		ledger.calls = [];
		view.update({ union: 0 });
		flush();
		expect(unionOf()).toBeGreaterThan(0);
		expect(unionOf()).toBeLessThan(0.01);
		ledger.calls = [];
		view.update({ union: 0 });
		flush();
		expect(unionOf()).toBeUndefined();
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

	it("keeps a drifting band awake only while its view is on screen", async () => {
		const observers: { cb: IntersectionObserverCallback }[] = [];
		vi.stubGlobal(
			"IntersectionObserver",
			class {
				constructor(cb: IntersectionObserverCallback) {
					observers.push({ cb });
				}
				observe() {}
				disconnect() {}
			}
		);
		const { attachGlass } = await load();
		const h = host();
		const shape = attachGlass(h)!.addShape(null, { band: 0.5, drift: 0.2 });
		expect(flush(40)).toBe(40); // still running: the band travels
		ledger.calls = [];
		const entry = (isIntersecting: boolean) =>
			[{ isIntersecting } as IntersectionObserverEntry] as IntersectionObserverEntry[];
		observers[0]!.cb(entry(false), {} as IntersectionObserver);
		flush();
		expect(frames.length).toBe(0); // off screen: the loop sleeps
		observers[0]!.cb(entry(true), {} as IntersectionObserver);
		expect(flush(10)).toBe(10); // back on screen: it travels again
		shape.update({ drift: 0 });
		flush();
		expect(frames.length).toBe(0); // still band: nothing moves
		vi.unstubAllGlobals();
	});

	it("rests a band off centre under reduced motion and draws it once", async () => {
		const { attachGlass, GLASS_BAND_REST } = await load();
		const view = attachGlass({ ...host(), reducedMotion: true })!;
		view.addShape(null, {
			rect: { x: 0, y: 0, width: 100, height: 24 },
			band: 0.4,
			drift: 0.3,
		});
		ledger.calls = [];
		expect(flush()).toBe(1);
		const band = argsOf("uniform2fv").find((a) => (a[0] as { name: string }).name === "uBand")!;
		const data = band[1] as Float32Array;
		expect(data[1]).toBeCloseTo(0.4, 5); // the band level
		const param = argsOf("uniform4fv").find((a) => (a[0] as { name: string }).name === "uParam")!;
		expect((param[1] as Float32Array)[2]).toBe(0); // no press light borrowed
		const x = data[0]!;
		const centre = 50 + 24; // rect centre + GLASS_PAD
		expect(Math.sign(Math.sin(2 * Math.PI * GLASS_BAND_REST))).toBe(-1);
		expect(x).toBeLessThan(centre - 10); // off centre, to the left
	});

	it("holds a light at the centre of a shape, which a press outshines", async () => {
		const { attachGlass } = await load();
		const view = attachGlass({ ...host(), reducedMotion: true })!;
		const shape = view.addShape(null, {
			rect: { x: 0, y: 0, width: 100, height: 40 },
			light: 0.5,
		});
		const read = (uniform: "uParam" | "uPress") =>
			argsOf(uniform === "uPress" ? "uniform2fv" : "uniform4fv")
				.filter((a) => (a[0] as { name: string }).name === uniform)
				.at(-1)![1] as Float32Array;
		ledger.calls = [];
		flush();
		expect(read("uParam")[2]).toBeCloseTo(0.5, 5); // the held level
		expect(read("uParam")[3]).toBe(1); // fully spread
		expect([...read("uPress")]).toEqual([50 + 24, 20 + 24]); // the centre, + GLASS_PAD
		// It follows the shape.
		shape.update({ rect: { x: 40, y: 0, width: 100, height: 40 } });
		ledger.calls = [];
		flush();
		expect(read("uPress")[0]).toBeCloseTo(90 + 24, 5);
		// Out of range is clamped; none is the plain press path.
		shape.update({ light: 7 });
		ledger.calls = [];
		flush();
		expect(read("uParam")[2]).toBe(1);
		shape.update({ light: 0 });
		ledger.calls = [];
		flush();
		expect(read("uParam")[2]).toBe(0);
	});

	it("draws the view's shadow strength, 1 by default, clamped", async () => {
		const { attachGlass } = await load();
		const view = attachGlass({ ...host(), reducedMotion: true })!;
		view.addShape(null);
		const shadowOf = () =>
			argsOf("uniform1f")
				.filter((a) => (a[0] as { name: string }).name === "uShadow")
				.map((a) => a[1] as number)
				.at(-1);
		ledger.calls = [];
		flush();
		expect(shadowOf()).toBe(1);
		ledger.calls = [];
		view.update({ shadow: 0.4 });
		flush();
		expect(shadowOf()).toBeCloseTo(0.4, 5);
		ledger.calls = [];
		view.update({ shadow: 7 });
		flush();
		expect(shadowOf()).toBe(1);
	});

	it("resolves house hue names and hex colours", async () => {
		const { resolveGlassHue } = await load();
		expect(resolveGlassHue("#fff")).toEqual([1, 1, 1]);
		expect(resolveGlassHue("cyan")).toEqual(resolveGlassHue("#22d3ee"));
		expect(resolveGlassHue("not a colour")).toEqual(resolveGlassHue("violet"));
	});
});
