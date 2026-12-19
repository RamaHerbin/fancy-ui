/**
 * Engine lifecycle against a fake WebGL2 ledger. jsdom has no GL and no
 * layout, so these tests assert the contract (contexts, programs, draws,
 * loop, listeners, restore, motion state), never pixels; pixels are checked
 * in a browser.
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
	filters: string[];
}

let ledger: Ledger;
let frames: FrameRequestCallback[];
let clock: number;

function fakeGL(): WebGL2RenderingContext {
	const values: Record<string, (...a: unknown[]) => unknown> = {
		createShader: () => ({}),
		createProgram: () => ({ id: Math.random() }),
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
			return () => undefined;
		},
		set(_t, key, value) {
			if (key === "filter") ledger.filters.push(String(value));
			return true;
		},
	});
}

function count(name: string): number {
	return ledger.calls.filter((c) => c[0] === name).length;
}
function argsOf(name: string): unknown[][] {
	return ledger.calls.filter((c) => c[0] === name).map((c) => c[1]);
}
/** Last value sent to a named uniform. */
function uniform(name: string): unknown[] {
	const all = ledger.calls.filter(
		(c) => c[0].startsWith("uniform") && (c[1][0] as { name?: string })?.name === name
	);
	return all[all.length - 1]![1].slice(1);
}

/** Run queued animation frames until the loop sleeps (or `max` frames). */
function flush(max = 900): number {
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

/** Every view a test attached, detached after it so no listener leaks into the next. */
let live: { detach(): void }[] = [];

async function load() {
	vi.resetModules();
	const mod = await import("./molten-engine.js");
	const attachMolten: typeof mod.attachMolten = (options) => {
		const view = mod.attachMolten(options);
		if (view) live.push(view);
		return view;
	};
	return { ...mod, attachMolten };
}

function host(
	w = 200,
	h = 60
): { host: HTMLElement; canvas: HTMLCanvasElement; inner: HTMLElement } {
	const el = document.createElement("button");
	Object.defineProperty(el, "offsetWidth", { configurable: true, value: w });
	Object.defineProperty(el, "offsetHeight", { configurable: true, value: h });
	el.getBoundingClientRect = () =>
		({ left: 0, top: 0, right: w, bottom: h, width: w, height: h, x: 0, y: 0 }) as DOMRect;
	const canvas = document.createElement("canvas");
	const inner = document.createElement("span");
	inner.textContent = "Label";
	el.append(canvas, inner);
	document.body.append(el);
	return { host: el, canvas, inner };
}

beforeEach(() => {
	ledger = {
		calls: [],
		glCanvases: [],
		webgl2: true,
		lost: false,
		shaderOk: true,
		drawImages: 0,
		filters: [],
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
	for (const view of live) view.detach();
	live = [];
	vi.restoreAllMocks();
	document.body.innerHTML = "";
	delete (window as { matchMedia?: unknown }).matchMedia;
});

describe("molten engine", () => {
	it("does nothing at import time", async () => {
		await load();
		expect(ledger.glCanvases.length).toBe(0);
		expect(frames.length).toBe(0);
	});

	it("returns null without WebGL2 and leaves the host untouched", async () => {
		ledger.webgl2 = false;
		const { attachMolten } = await load();
		const h = host();
		expect(attachMolten(h)).toBeNull();
		expect(h.host.hasAttribute("data-molten")).toBe(false);
		expect(frames.length).toBe(0);
	});

	it("returns null under forced colours, before any context is created", async () => {
		Object.defineProperty(window, "matchMedia", {
			configurable: true,
			value: (q: string) => ({
				matches: q.includes("forced-colors"),
				media: q,
				addEventListener() {},
				removeEventListener() {},
			}),
		});
		const { attachMolten } = await load();
		expect(attachMolten(host())).toBeNull();
		expect(ledger.glCanvases.length).toBe(0);
	});

	it("shares one context and compiles one program for N views of every kind", async () => {
		const { attachMolten } = await load();
		attachMolten({ ...host(), scene: { kind: "button" } });
		attachMolten({ ...host(124, 54), scene: { kind: "switch" } });
		attachMolten({ ...host(280, 44), scene: { kind: "slider" } });
		flush();
		expect(ledger.glCanvases.length).toBe(1);
		expect(count("createProgram")).toBe(1);
		expect(count("compileShader")).toBe(2);
	});

	it("draws one slot per view, each in its own viewport, and marks the host after the first frame", async () => {
		const { attachMolten } = await load();
		const a = host();
		const b = host(124, 54);
		attachMolten({ ...a, scene: { kind: "button" } });
		attachMolten({ ...b, scene: { kind: "switch" } });
		expect(a.host.hasAttribute("data-molten")).toBe(false);
		ledger.calls = [];
		flush();
		expect(count("drawArrays")).toBe(2);
		const vps = argsOf("viewport");
		expect(vps[0]![1]).not.toBe(vps[1]![1]);
		const kinds = argsOf("uniform1i").map((x) => x[1]);
		expect(kinds).toEqual([0, 1]);
		expect(ledger.drawImages).toBe(2);
		expect(a.host.getAttribute("data-molten")).toBe("on");
		expect(b.host.getAttribute("data-molten")).toBe("on");
	});

	it("sizes and places the canvas with room for ribbons (button pad 1.25 × 2 units)", async () => {
		const { attachMolten } = await load();
		const dpr = vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(1);
		const h = host(200, 60);
		attachMolten({ ...h, scene: { kind: "button" } });
		// unit = 30 px: width 200 + 2·1.25·30, height 60 + 2·2·30
		expect(h.canvas.width).toBe(275);
		expect(h.canvas.height).toBe(180);
		expect(h.canvas.style.left).toBe("-37.5px");
		expect(h.canvas.style.top).toBe("-60px");
		dpr.mockReturnValue(3);
		const h2 = host(200, 60);
		attachMolten({ ...h2, scene: { kind: "button" } });
		expect(h2.canvas.width).toBe(550); // DPR capped at 2
	});

	it("grows the canvas for the reflection and paints it blurred, fading out", async () => {
		const { attachMolten } = await load();
		vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(1);
		const h = host(280, 44);
		const view = attachMolten({ ...h, scene: { kind: "slider" } })!;
		flush();
		const plain = h.canvas.height;
		expect(ledger.drawImages).toBe(1);
		view.setScene({ reflection: true });
		flush();
		expect(h.canvas.height).toBe(plain + Math.ceil(44 * 1.18));
		expect(ledger.drawImages).toBe(3); // the slot, then its mirror
		expect(ledger.filters).toContain("blur(3px)");
	});

	it("sleeps at rest: nothing requested and nothing drawn when idle", async () => {
		const { attachMolten } = await load();
		attachMolten({ ...host(), scene: { kind: "button" } });
		flush();
		expect(frames.length).toBe(0);
		ledger.calls = [];
		flush();
		expect(count("drawArrays")).toBe(0);
	});

	it("ignores a scene update that changes nothing", async () => {
		const { attachMolten } = await load();
		const view = attachMolten({ ...host(), scene: { kind: "button", hue: 300 } })!;
		flush();
		view.setScene({ kind: "button", hue: 300, ribbons: 0, theme: "dark" });
		view.setScene({ hue: 660 }); // wraps to 300
		expect(frames.length).toBe(0);
		view.setScene({ hue: 120 });
		expect(frames.length).toBe(1);
		flush();
		expect(uniform("uHue")[0]).toBeCloseTo(120 / 360);
	});

	it("keeps the loop running while ribbons orbit, and melts back to sleep on leave", async () => {
		const { attachMolten } = await load();
		const view = attachMolten({ ...host(), scene: { kind: "button" } })!;
		flush();
		view.setScene({ ribbons: 1 });
		expect(flush(200)).toBe(200); // still orbiting
		expect(frames.length).toBe(1);
		const t0 = uniform("uTime")[0] as number;
		expect(t0).toBeGreaterThan(1.7);
		expect(uniform("uRib")[0] as number).toBeGreaterThan(0.9);
		view.setScene({ ribbons: 0 });
		const n = flush();
		expect(n).toBeLessThan(900);
		expect(frames.length).toBe(0);
		expect(uniform("uRib")[0]).toBe(0);
	});

	it("draws exactly one static frame per change under reduced motion: no ribbons, no droplets", async () => {
		const { attachMolten } = await load();
		const view = attachMolten({ ...host(), scene: { kind: "button", reducedMotion: true } })!;
		flush();
		ledger.calls = [];
		view.setScene({ ribbons: 1 });
		expect(flush()).toBe(1);
		expect(count("drawArrays")).toBe(1);
		expect(uniform("uRib")[0]).toBe(0);
		expect(uniform("uHover")[0]).toBe(1);

		const sw = attachMolten({ ...host(124, 54), scene: { kind: "switch", reducedMotion: true } })!;
		flush();
		ledger.calls = [];
		sw.setScene({ thumb: 1 });
		expect(flush()).toBe(1);
		const drops = uniform("uDrop")[0] as Float32Array;
		expect([...drops].every((x) => x === 0)).toBe(true);
		expect(uniform("uOn")[0]).toBe(1);
	});

	it("drags the switch thumb through the liquid, sheds two droplets, then sleeps", async () => {
		const { attachMolten } = await load();
		const h = host(124, 54);
		const view = attachMolten({ ...h, scene: { kind: "switch", thumb: 0 } })!;
		flush();
		// unit 27 px: L = (62 - 27) / 27, thumb starts at the left end, snapped
		const L = (62 - 27) / 27;
		expect(uniform("uThumb")[0]).toBeCloseTo(-L);
		expect(h.inner.style.getPropertyValue("--molten-thumb-x")).toBe("27.00px");
		view.setScene({ thumb: 1 });
		flush(6);
		const vel = uniform("uVel")[0] as number;
		expect(vel).toBeGreaterThan(0);
		flush(10);
		const drops = uniform("uDrop")[0] as Float32Array;
		expect(drops[3]).toBeCloseTo(0.15);
		expect(drops[7]).toBeCloseTo(0.09);
		expect(drops[0]).toBeLessThan(0); // the trailing (left) end
		const n = flush();
		expect(n).toBeLessThan(900);
		expect(frames.length).toBe(0);
		expect(uniform("uThumb")[0]).toBeCloseTo(L);
		expect(uniform("uOn")[0]).toBe(1);
		expect([...(uniform("uDrop")[0] as Float32Array)].every((x) => x === 0)).toBe(true);
		expect(h.inner.style.getPropertyValue("--molten-thumb-x")).toBe("97.00px");
	});

	it("sheds nothing with droplets off, and nothing for the first position", async () => {
		const { attachMolten } = await load();
		const view = attachMolten({ ...host(124, 54), scene: { kind: "switch", thumb: 1 } })!;
		flush();
		expect(uniform("uThumb")[0]).toBeGreaterThan(0); // snapped, not travelled
		view.setScene({ droplets: false, thumb: 0 });
		for (let i = 0; i < 30; i++) {
			flush(1);
			const d = uniform("uDrop")[0] as Float32Array;
			expect([...d].every((x) => x === 0)).toBe(true);
		}
	});

	it("follows the slider value with a stiff spring and swells while dragged", async () => {
		const { attachMolten } = await load();
		const view = attachMolten({ ...host(280, 44), scene: { kind: "slider", thumb: 0.5 } })!;
		flush();
		expect(uniform("uThumb")[0]).toBeCloseTo(0);
		view.setScene({ drag: 1, thumb: 0.8 });
		flush(20);
		expect(uniform("uDrag")[0] as number).toBeGreaterThan(0.5);
		flush();
		expect(frames.length).toBe(0);
		const L = (140 - 22) / 22;
		expect(uniform("uThumb")[0]).toBeCloseTo(-L + 2 * L * 0.8);
		view.setScene({ huePaint: true });
		flush();
		expect(uniform("uHueMode")[0]).toBe(1);
	});

	it("leans the ribbons toward the pointer and back when it leaves", async () => {
		const { attachMolten } = await load();
		const view = attachMolten({ ...host(200, 60), scene: { kind: "button" } })!;
		flush();
		view.pointer(200, 0, true); // top-right corner
		flush();
		expect(uniform("uLean")).toEqual([1, 1]);
		view.pointer(0, 0, false);
		flush();
		expect(uniform("uLean")).toEqual([0, 0]);
		expect(frames.length).toBe(0);
	});

	it("paints the theme: off tone on dark pages, default hue per theme", async () => {
		const { attachMolten, MOLTEN_HUE_DARK, MOLTEN_HUE_LIGHT } = await load();
		const view = attachMolten({ ...host(124, 54), scene: { kind: "switch" } })!;
		flush();
		expect(uniform("uOffTone")[0]).toBe(1);
		expect(uniform("uHue")[0]).toBeCloseTo(MOLTEN_HUE_DARK / 360);
		view.setScene({ theme: "light" });
		flush();
		expect(uniform("uOffTone")[0]).toBe(0);
		expect(uniform("uHue")[0]).toBeCloseTo(MOLTEN_HUE_LIGHT / 360);
	});

	it("installs document listeners on first attach, removes them on last detach, survives Strict Mode", async () => {
		const { attachMolten } = await load();
		const add = vi.spyOn(document, "addEventListener");
		const remove = vi.spyOn(document, "removeEventListener");
		const vis = (spy: typeof add) =>
			spy.mock.calls.filter((c) => c[0] === "visibilitychange").length;
		const h = host();
		const first = attachMolten(h)!;
		const other = attachMolten(host())!;
		expect(vis(add)).toBe(1);
		first.detach();
		first.detach(); // idempotent
		expect(vis(remove)).toBe(0);
		other.detach();
		expect(vis(remove)).toBe(1);
		expect(frames.length).toBe(0);
		expect(ledger.glCanvases[0]!.width).toBe(1);
		const again = attachMolten(h)!;
		expect(vis(add)).toBe(2);
		flush();
		expect(h.host.getAttribute("data-molten")).toBe("on");
		expect(ledger.glCanvases.length).toBe(1); // the context survived
		again.detach();
		expect(h.host.hasAttribute("data-molten")).toBe(false);
	});

	it("is inert after detach", async () => {
		const { attachMolten } = await load();
		const h = host(124, 54);
		const view = attachMolten({ ...h, scene: { kind: "switch" } })!;
		flush();
		view.detach();
		view.setScene({ thumb: 1 });
		view.pointer(1, 1, true);
		view.refresh();
		expect(frames.length).toBe(0);
		expect(h.inner.style.getPropertyValue("--molten-thumb-x")).toBe("");
	});

	it("pauses on a hidden tab and resumes when shown", async () => {
		const { attachMolten } = await load();
		const view = attachMolten({ ...host(), scene: { kind: "button" } })!;
		flush();
		view.setScene({ ribbons: 1 });
		flush(3);
		const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
		document.dispatchEvent(new Event("visibilitychange"));
		expect(frames.length).toBe(0);
		view.setScene({ press: 1 });
		expect(frames.length).toBe(0);
		hidden.mockReturnValue(false);
		document.dispatchEvent(new Event("visibilitychange"));
		expect(frames.length).toBe(1);
	});

	it("stops on context loss, falls back to CSS, and rebuilds after restore", async () => {
		const { attachMolten } = await load();
		const h = host();
		const view = attachMolten({ ...h, scene: { kind: "button" } })!;
		flush();
		view.setScene({ ribbons: 1 });
		expect(frames.length).toBe(1);
		const gl = ledger.glCanvases[0]!;
		ledger.lost = true;
		gl.dispatchEvent(new Event("webglcontextlost"));
		expect(frames.length).toBe(0);
		expect(h.host.hasAttribute("data-molten")).toBe(false);
		view.setScene({ press: 1 });
		expect(frames.length).toBe(0);
		ledger.lost = false;
		ledger.calls = [];
		gl.dispatchEvent(new Event("webglcontextrestored"));
		expect(count("createProgram")).toBe(1);
		flush(5);
		expect(count("drawArrays")).toBeGreaterThan(0);
		expect(h.host.getAttribute("data-molten")).toBe("on");
	});

	it("remembers a failed shader build and gives its context back", async () => {
		ledger.shaderOk = false;
		const { attachMolten } = await load();
		const results = [host(), host(), host()].map((h) => attachMolten(h));
		expect(results).toEqual([null, null, null]);
		expect(ledger.glCanvases.length).toBe(1);
		expect(count("loseContext")).toBe(1);
		expect(ledger.glCanvases[0]!.width).toBe(0);
	});

	it("redraws in the same callback when a resize clears the canvas", async () => {
		const { attachMolten } = await load();
		vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(1);
		const h = host();
		const view = attachMolten(h)!;
		flush();
		ledger.calls = [];
		Object.defineProperty(h.host, "offsetWidth", { configurable: true, value: 240 });
		view.refresh();
		expect(h.canvas.width).toBe(240 + 75);
		expect(count("drawArrays")).toBe(1); // before any animation frame runs
	});

	it("watches the canvas for visibility, so the bleed past the host stays live", async () => {
		const observed: Element[] = [];
		class FakeIO {
			constructor(_cb: IntersectionObserverCallback) {}
			observe(el: Element) {
				observed.push(el);
			}
			disconnect() {}
		}
		vi.stubGlobal("IntersectionObserver", FakeIO);
		const { attachMolten } = await load();
		const h = host();
		attachMolten(h);
		expect(observed).toEqual([h.canvas]);
		vi.unstubAllGlobals();
	});

	it("forgets the cached pointer rectangle when the page scrolls", async () => {
		const { attachMolten } = await load();
		const add = vi.spyOn(document, "addEventListener");
		const remove = vi.spyOn(document, "removeEventListener");
		const h = host();
		const rect = vi.spyOn(h.host, "getBoundingClientRect");
		const view = attachMolten({ ...h, scene: { kind: "button", ribbons: 1 } })!;
		view.pointer(10, 10, true);
		view.pointer(20, 10, true);
		expect(rect).toHaveBeenCalledTimes(1);
		document.dispatchEvent(new Event("scroll"));
		view.pointer(30, 10, true);
		expect(rect).toHaveBeenCalledTimes(2);
		expect(add.mock.calls.some((c) => c[0] === "scroll")).toBe(true);
		view.detach();
		expect(remove.mock.calls.some((c) => c[0] === "scroll")).toBe(true);
	});

	it("keeps the shared buffer at its high-water mark while a small view animates", async () => {
		const { attachMolten } = await load();
		vi.spyOn(window, "devicePixelRatio", "get").mockReturnValue(1);
		const big = host(600, 44);
		const small = host(100, 40);
		attachMolten({ ...big, scene: { kind: "slider" } });
		const hover = attachMolten({ ...small, scene: { kind: "button" } })!;
		flush();
		const gl = ledger.glCanvases[0]!;
		const width = gl.width;
		expect(width).toBe(big.canvas.width);
		const sizes = new Set<number>();
		hover.setScene({ ribbons: 1 });
		for (let i = 0; i < 6; i++) {
			flush(1);
			sizes.add(gl.width);
		}
		expect([...sizes]).toEqual([width]);
	});

	it("never draws a zero-size host", async () => {
		const { attachMolten } = await load();
		attachMolten(host(0, 0));
		flush();
		expect(count("drawArrays")).toBe(0);
	});
});
