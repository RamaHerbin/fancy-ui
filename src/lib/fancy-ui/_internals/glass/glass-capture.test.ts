/**
 * Page capture under jsdom. jsdom has no layout and no 2D canvas, so boxes
 * come from a `data-r="x,y,w,h"` attribute and paints are counted on a fake
 * context; these tests pin the display list, the replay budget and the
 * change detection, never pixels (pixels are checked in a browser).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Calls = Record<string, number>;
let calls: Calls;

function fake2D(): CanvasRenderingContext2D {
	return new Proxy({} as CanvasRenderingContext2D, {
		get(_t, key) {
			if (typeof key !== "string") return undefined;
			if (key === "getImageData") {
				return () => {
					calls.getImageData = (calls.getImageData ?? 0) + 1;
					return { data: new Uint8ClampedArray(4) };
				};
			}
			if (key.startsWith("create")) return () => ({ addColorStop() {}, setTransform() {} });
			return () => {
				calls[key] = (calls[key] ?? 0) + 1;
			};
		},
		set: () => true,
	});
}

function rectOf(el: Element | null): DOMRect {
	const r = el?.getAttribute?.("data-r")?.split(",").map(Number) ?? [0, 0, 0, 0];
	const [x = 0, y = 0, w = 0, h = 0] = r;
	return { x, y, width: w, height: h, left: x, top: y, right: x + w, bottom: y + h } as DOMRect;
}

/** Build markup where every element carries its box. */
function page(html: string): void {
	document.body.innerHTML = html;
}

async function load() {
	vi.resetModules();
	return import("./glass-capture.js");
}

function target(): HTMLCanvasElement {
	const c = document.createElement("canvas");
	c.width = c.height = 64;
	return c;
}

const RECT = { x: 0, y: 0, width: 400, height: 400 };

function glassView(): { host: HTMLElement; canvas: HTMLCanvasElement } {
	return { host: document.createElement("div"), canvas: document.createElement("canvas") };
}

beforeEach(() => {
	calls = {};
	vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (type: string) {
		return type === "2d" ? fake2D() : null;
	} as unknown as HTMLCanvasElement["getContext"]);
	vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
		return rectOf(this);
	});
	// One line box per text node: its parent's box.
	(Range.prototype as unknown as { getClientRects: () => DOMRect[] }).getClientRects = function (
		this: Range
	) {
		const parent = this.startContainer.parentElement;
		const r = rectOf(parent);
		return r.width ? [r] : [];
	};
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.useRealTimers();
	document.body.innerHTML = "";
});

describe("display list", () => {
	it("follows paint order: negative z, then the flow, then positioned", async () => {
		const { createPageCapture } = await load();
		page(`
			<div id="flow" data-r="0,0,100,100" style="background-color: red"></div>
			<div id="neg" data-r="0,0,100,100" style="position: relative; z-index: -1; background-color: blue"></div>
			<div id="abs" data-r="0,0,100,100" style="position: absolute; background-color: green"></div>
			<p id="text" data-r="0,0,80,20" style="color: black">Hello</p>
		`);
		const cap = createPageCapture(document);
		cap.buildNow();
		const order = cap.entries.map((e) => (e.kind === "text" ? "text" : (e.node as Element).id));
		expect(order).toEqual(["neg", "flow", "text", "abs"]);
	});

	it("prunes what cannot show", async () => {
		const { createPageCapture } = await load();
		page(`
			<div data-r="0,0,10,10" style="display: none; background-color: red"><p data-r="0,0,10,10" style="color: red">a</p></div>
			<div data-r="0,0,10,10" hidden style="background-color: red"></div>
			<div data-r="0,0,10,10" style="opacity: 0; background-color: red"><p data-r="0,0,10,10" style="color: red">b</p></div>
			<div data-r="0,0,10,10" style="visibility: hidden; background-color: red"></div>
			<div data-r="0,0,0,0" style="overflow-x: hidden; overflow-y: hidden">
				<div data-r="0,0,10,10" style="background-color: red"></div>
			</div>
			<div data-r="0,0,10,10" data-glass-ignore style="background-color: red"></div>
			<script>/* never */</script>
			<div id="kept" data-r="0,0,10,10" style="background-color: blue"></div>
		`);
		const cap = createPageCapture(document);
		cap.buildNow();
		expect(cap.entries.map((e) => (e.node as Element).id)).toEqual(["kept"]);
	});

	it("leaves glass hosts out, and paints only what is behind the glass being painted", async () => {
		const { createPageCapture } = await load();
		page(`
			<div id="under" data-r="0,0,100,100" style="background-color: red"></div>
			<div id="host" data-glass-host data-r="0,0,100,100" style="position: relative">
				<p data-r="0,0,80,20" style="color: white">On the glass</p>
			</div>
			<div id="over" data-r="0,0,100,100" style="position: relative; z-index: 2; background-color: blue"></div>
		`);
		const cap = createPageCapture(document);
		cap.buildNow();
		expect(cap.entries.map((e) => e.kind)).toEqual(["box", "host", "box"]);
		expect(cap.entries.some((e) => e.kind === "text")).toBe(false);
		const host = document.getElementById("host")!;
		const view = { host, canvas: document.createElement("canvas") };
		expect(cap.paint(target(), RECT, 0.25, view).drawn).toBe(1);
		// Without a view (or for a page reader that is not a glass), everything.
		expect(cap.paint(target(), RECT, 0.25).drawn).toBe(2);
	});

	it("skips the subtree of a view host that carries no glass attribute", async () => {
		const { createPageCapture } = await load();
		page(`
			<div id="a" data-r="0,0,100,100" style="background-color: red"></div>
			<div id="custom" data-r="0,0,100,100" style="background-color: blue">
				<p data-r="0,0,80,20" style="color: white">Mine</p>
			</div>
		`);
		const cap = createPageCapture(document);
		cap.buildNow();
		const host = document.getElementById("custom")!;
		const r = cap.paint(target(), RECT, 0.25, { host, canvas: document.createElement("canvas") });
		expect(r.drawn).toBe(1);
	});

	it("places a sticky element inside a fixed one in the viewport, scrolled or not", async () => {
		const { createPageCapture } = await load();
		vi.spyOn(window, "scrollY", "get").mockReturnValue(800);
		page(`
			<div data-r="0,0,100,100" style="position: fixed; background-color: red">
				<div data-r="0,0,100,20" style="position: sticky; background-color: blue"></div>
			</div>
		`);
		const cap = createPageCapture(document);
		cap.buildNow();
		const r = cap.paint(target(), { x: 0, y: 800, width: 100, height: 100 }, 0.25);
		expect(r.drawn).toBe(2);
	});

	it("replays only the entries under the rect", async () => {
		const { createPageCapture } = await load();
		page(`
			<div data-r="0,0,50,50" style="background-color: red"></div>
			<div data-r="900,900,50,50" style="background-color: blue"></div>
		`);
		const cap = createPageCapture(document);
		cap.buildNow();
		expect(cap.paint(target(), RECT, 0.25).drawn).toBe(1);
	});

	it("records an inline SVG as one entry and never walks inside it", async () => {
		const { createPageCapture } = await load();
		page(`
			<svg data-r="0,0,40,40" viewBox="0 0 10 10"><text data-r="0,0,10,10">x</text><circle r="4"></circle></svg>
		`);
		const cap = createPageCapture(document);
		cap.buildNow();
		expect(cap.entries.map((e) => e.kind)).toEqual(["svg"]);
	});
});

describe("filter: blur() on a 2D canvas without `filter` (WebKit)", () => {
	/** A context that knows its transform and records the filters set on it. */
	function blurAware(filters: string[]): CanvasRenderingContext2D {
		const base = fake2D();
		return new Proxy(base, {
			get(t, key) {
				if (key === "getTransform") return () => ({ a: 0.25, b: 0, c: 0, d: 0.25, e: 0, f: 0 });
				return Reflect.get(t, key);
			},
			set(_t, key, value) {
				if (key === "filter") filters.push(String(value));
				return true;
			},
		});
	}

	async function paintBlob(proto: object): Promise<string[]> {
		vi.stubGlobal(
			"CanvasRenderingContext2D",
			Object.assign(function () {}, { prototype: proto })
		);
		const filters: string[] = [];
		vi.mocked(HTMLCanvasElement.prototype.getContext).mockImplementation(function (type: string) {
			return type === "2d" ? blurAware(filters) : null;
		} as unknown as HTMLCanvasElement["getContext"]);
		const { createPageCapture } = await load();
		page(
			`<div data-r="40,40,200,200" style="filter: blur(64px); background-color: rgb(139, 92, 246)"></div>`
		);
		const cap = createPageCapture(document);
		cap.buildNow();
		expect(cap.entries[0]?.blur).toBe(64);
		cap.paint(target(), RECT, 0.25);
		return filters;
	}

	afterEach(() => vi.unstubAllGlobals());

	it("spreads the entry through scratch canvases instead of a filter it does not have", async () => {
		const filters = await paintBlob({});
		expect(filters.some((f) => f.startsWith("blur("))).toBe(false);
		// At least one halving, one doubling and the copy back onto the capture.
		expect(calls.drawImage ?? 0).toBeGreaterThanOrEqual(3);
	});

	it("keeps using the context filter where there is one", async () => {
		const filters = await paintBlob({ filter: "none" });
		expect(filters).toContain("blur(16.00px)");
		expect(calls.drawImage ?? 0).toBe(0);
	});
});

describe("entry cap", () => {
	function crowd(boxes: number, texts: number): void {
		let html = "";
		for (let i = 0; i < boxes; i++)
			html += `<div data-r="0,0,10,10" style="background-color: red"></div>`;
		for (let i = 0; i < texts; i++)
			html += `<span data-r="0,0,10,10" style="color: black">t</span>`;
		page(html);
	}

	it("draws everything under the cap", async () => {
		const { createPageCapture } = await load();
		crowd(2, 2);
		const cap = createPageCapture(document, { cap: 4 });
		cap.buildNow();
		expect(cap.paint(target(), RECT, 0.25)).toMatchObject({ mode: "full", drawn: 4 });
	});

	it("drops to backgrounds only above the cap", async () => {
		const { createPageCapture } = await load();
		crowd(3, 5);
		const cap = createPageCapture(document, { cap: 4 });
		cap.buildNow();
		const r = cap.paint(target(), RECT, 0.25);
		expect(r).toMatchObject({ mode: "backgrounds", drawn: 3 });
	});

	it("drops to the flat page colour when backgrounds alone exceed the cap", async () => {
		const { createPageCapture } = await load();
		crowd(6, 2);
		const cap = createPageCapture(document, { cap: 4 });
		cap.buildNow();
		calls = {};
		const r = cap.paint(target(), RECT, 0.25);
		expect(r).toMatchObject({ mode: "flat", drawn: 0 });
		// Only the page colour was filled.
		expect(calls.fill ?? 0).toBe(0);
		expect(calls.fillRect).toBe(1);
	});

	it("uses CAPTURE_ENTRY_CAP by default", async () => {
		const { createPageCapture, CAPTURE_ENTRY_CAP } = await load();
		crowd(CAPTURE_ENTRY_CAP + 1, 0);
		const cap = createPageCapture(document);
		cap.buildNow();
		expect(cap.paint(target(), RECT, 0.25).mode).toBe("flat");
	});
});

describe("cross-origin images", () => {
	function image(src: string, loaded = true, crossOrigin: string | null = null): HTMLImageElement {
		const img = document.createElement("img");
		if (crossOrigin !== null) img.crossOrigin = crossOrigin;
		img.src = src;
		Object.defineProperty(img, "complete", { value: loaded });
		Object.defineProperty(img, "naturalWidth", { value: loaded ? 10 : 0 });
		return img;
	}

	it("rejects a cross-origin URL without CORS from the URL alone, without a probe", async () => {
		const { imageVerdict, captureProbeCount } = await load();
		const img = image("https://elsewhere.example/a.png");
		expect(imageVerdict(img)).toBe(false);
		expect(captureProbeCount()).toBe(0);
		// Even before it loads.
		expect(imageVerdict(image("https://elsewhere.example/b.png", false))).toBe(false);
		expect(captureProbeCount()).toBe(0);
	});

	it("probes a same-origin image once and caches the verdict per URL", async () => {
		const { imageVerdict, captureProbeCount } = await load();
		const src = `${location.origin}/photo.png`;
		expect(imageVerdict(image(src))).toBe(true);
		expect(imageVerdict(image(src))).toBe(true);
		expect(captureProbeCount()).toBe(1);
	});

	it("waits for an image that has not loaded, without caching", async () => {
		const { imageVerdict, captureProbeCount } = await load();
		const src = `${location.origin}/late.png`;
		expect(imageVerdict(image(src, false))).toBeNull();
		expect(captureProbeCount()).toBe(0);
		expect(imageVerdict(image(src))).toBe(true);
	});

	it("caches a failed probe", async () => {
		const { imageVerdict, captureProbeCount } = await load();
		vi.mocked(HTMLCanvasElement.prototype.getContext).mockImplementation((() => {
			const ctx = fake2D();
			return new Proxy(ctx, {
				get(t, key) {
					if (key === "getImageData")
						return () => {
							throw new DOMException("tainted", "SecurityError");
						};
					return Reflect.get(t, key);
				},
			});
		}) as unknown as HTMLCanvasElement["getContext"]);
		const src = "https://cdn.example/cors.png";
		expect(imageVerdict(image(src, true, "anonymous"))).toBe(false);
		expect(imageVerdict(image(src, true, "anonymous"))).toBe(false);
		expect(captureProbeCount()).toBe(1);
	});

	it("never reuses a CORS verdict for a no-CORS load of the same URL", async () => {
		const { imageVerdict, captureProbeCount } = await load();
		const src = "https://cdn.example/shared.png";
		expect(imageVerdict(image(src, true, "anonymous"))).toBe(true);
		expect(imageVerdict(image(src))).toBe(false);
		expect(captureProbeCount()).toBe(1);
	});

	it("paints the element's background colour for an image it cannot read", async () => {
		const { createPageCapture } = await load();
		page(
			`<img data-r="0,0,50,50" style="background-color: gray" src="https://elsewhere.example/c.png" />`
		);
		const img = document.querySelector("img")!;
		Object.defineProperty(img, "complete", { value: true });
		Object.defineProperty(img, "naturalWidth", { value: 10 });
		const cap = createPageCapture(document);
		cap.buildNow();
		calls = {};
		cap.paint(target(), RECT, 0.25);
		expect(calls.drawImage ?? 0).toBe(0);
		expect(calls.fill).toBe(1);
	});
});

describe("shared capture", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	it("invalidates a settling view once the page has been quiet", async () => {
		const { pageBackdrop, SETTLE_QUIET_MS } = await load();
		page(`<div data-r="0,0,10,10" style="background-color: red"></div>`);
		const provider = pageBackdrop(document, "settle");
		const invalidate = vi.fn();
		provider.subscribe!(invalidate);
		vi.advanceTimersByTime(100);
		invalidate.mockClear();
		document.body.append(document.createElement("div"));
		await Promise.resolve();
		vi.advanceTimersByTime(SETTLE_QUIET_MS - 10);
		expect(invalidate).not.toHaveBeenCalled();
		vi.advanceTimersByTime(200);
		expect(invalidate).toHaveBeenCalledTimes(1);
		provider.release();
	});

	it("ignores changes inside a glass host", async () => {
		const { pageBackdrop } = await load();
		page(`<div data-glass-host><span>label</span></div>`);
		const provider = pageBackdrop(document, "settle");
		const invalidate = vi.fn();
		provider.subscribe!(invalidate);
		vi.advanceTimersByTime(100);
		invalidate.mockClear();
		const host = document.querySelector("[data-glass-host]")!;
		host.setAttribute("data-glass", "on");
		host.querySelector("span")!.textContent = "changed";
		await Promise.resolve();
		vi.advanceTimersByTime(2000);
		expect(invalidate).not.toHaveBeenCalled();
		provider.release();
	});

	it("follows a live view at most LIVE_HZ times a second", async () => {
		const { pageBackdrop, LIVE_HZ } = await load();
		page(`<div id="a"></div>`);
		const provider = pageBackdrop(document, "live");
		const invalidate = vi.fn();
		provider.subscribe!(invalidate);
		vi.advanceTimersByTime(50);
		invalidate.mockClear();
		const a = document.getElementById("a")!;
		for (let t = 0; t < 1000; t += 10) {
			a.setAttribute("data-n", String(t));
			await Promise.resolve();
			vi.advanceTimersByTime(10);
		}
		vi.advanceTimersByTime(200);
		expect(invalidate.mock.calls.length).toBeGreaterThan(2);
		expect(invalidate.mock.calls.length).toBeLessThanOrEqual(LIVE_HZ + 1);
		provider.release();
	});

	it("starts no rebuild loop for an animation that never ends", async () => {
		const { pageBackdrop } = await load();
		page(`<div id="a" style="animation-name: spin; animation-iteration-count: infinite"></div>`);
		const provider = pageBackdrop(document, "live");
		const invalidate = vi.fn();
		provider.subscribe!(invalidate);
		vi.advanceTimersByTime(50);
		invalidate.mockClear();
		const a = document.getElementById("a")!;
		const start = new Event("animationstart", { bubbles: true });
		Object.assign(start, { animationName: "spin", pseudoElement: "" });
		a.dispatchEvent(start);
		vi.advanceTimersByTime(3000);
		// One rebuild for the start, then nothing.
		expect(invalidate).toHaveBeenCalledTimes(1);
		provider.release();
	});

	it("neither rebuilds nor repaints a view off screen, and catches up when it returns", async () => {
		const { pageBackdrop } = await load();
		page(`<div id="a"></div>`);
		const provider = pageBackdrop(document, "live");
		const invalidate = vi.fn();
		provider.subscribe!(invalidate);
		vi.advanceTimersByTime(50);
		invalidate.mockClear();
		provider.setVisible(false);
		const a = document.getElementById("a")!;
		for (let t = 0; t < 1000; t += 10) {
			a.setAttribute("data-n", String(t));
			await Promise.resolve();
			vi.advanceTimersByTime(10);
		}
		expect(invalidate).not.toHaveBeenCalled();
		provider.setVisible(true);
		vi.advanceTimersByTime(200);
		expect(invalidate).toHaveBeenCalledTimes(1);
		provider.release();
	});

	it("waits for the tab to come back before rebuilding", async () => {
		const { pageBackdrop, SETTLE_QUIET_MS } = await load();
		page(`<div id="a"></div>`);
		const provider = pageBackdrop(document, "settle");
		const invalidate = vi.fn();
		provider.subscribe!(invalidate);
		vi.advanceTimersByTime(50);
		invalidate.mockClear();
		const state = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
		document.getElementById("a")!.setAttribute("data-x", "1");
		await Promise.resolve();
		vi.advanceTimersByTime(5000);
		expect(invalidate).not.toHaveBeenCalled();
		state.mockReturnValue("visible");
		document.dispatchEvent(new Event("visibilitychange"));
		vi.advanceTimersByTime(SETTLE_QUIET_MS + 50);
		expect(invalidate).toHaveBeenCalledTimes(1);
		provider.release();
	});

	it("backs off when the page never goes quiet", async () => {
		const { pageBackdrop } = await load();
		page(`<div id="a"></div>`);
		const provider = pageBackdrop(document, "settle");
		const invalidate = vi.fn();
		provider.subscribe!(invalidate);
		vi.advanceTimersByTime(50);
		invalidate.mockClear();
		const a = document.getElementById("a")!;
		// A per-frame writer for 10 seconds: forced settles at about 1, 3 and 7 s.
		for (let t = 0; t < 10_000; t += 16) {
			a.style.opacity = String((t % 100) / 100);
			await Promise.resolve();
			vi.advanceTimersByTime(16);
		}
		expect(invalidate.mock.calls.length).toBeGreaterThanOrEqual(2);
		expect(invalidate.mock.calls.length).toBeLessThanOrEqual(4);
		provider.release();
	});

	it("rebuilds when the system theme or the viewport changes", async () => {
		const queries: EventTarget[] = [];
		vi.spyOn(window, "matchMedia").mockImplementation(() => {
			const q = new EventTarget();
			queries.push(q);
			return q as unknown as MediaQueryList;
		});
		const { pageBackdrop, SETTLE_QUIET_MS } = await load();
		page(`<div data-r="0,0,10,10" style="background-color: red"></div>`);
		const provider = pageBackdrop(document, "settle");
		const invalidate = vi.fn();
		provider.subscribe!(invalidate);
		vi.advanceTimersByTime(50);
		invalidate.mockClear();
		expect(queries.length).toBeGreaterThan(0);
		queries[0]!.dispatchEvent(new Event("change"));
		vi.advanceTimersByTime(SETTLE_QUIET_MS + 50);
		expect(invalidate).toHaveBeenCalledTimes(1);
		window.dispatchEvent(new Event("resize"));
		vi.advanceTimersByTime(SETTLE_QUIET_MS + 50);
		expect(invalidate).toHaveBeenCalledTimes(2);
		provider.release();
	});

	it("leaves the repaint to the caller when refresh() finds the list current", async () => {
		const { pageBackdrop } = await load();
		page(`<div id="a"></div>`);
		const provider = pageBackdrop(document, "manual");
		const invalidate = vi.fn();
		provider.subscribe!(invalidate);
		vi.advanceTimersByTime(50);
		invalidate.mockClear();
		provider.refresh();
		vi.advanceTimersByTime(50);
		expect(invalidate).not.toHaveBeenCalled();
		provider.release();
	});

	it("repaints a manual view only on refresh()", async () => {
		const { pageBackdrop } = await load();
		page(`<div id="a"></div>`);
		const provider = pageBackdrop(document, "manual");
		const invalidate = vi.fn();
		provider.subscribe!(invalidate);
		vi.advanceTimersByTime(50);
		invalidate.mockClear();
		document.getElementById("a")!.setAttribute("data-x", "1");
		await Promise.resolve();
		vi.advanceTimersByTime(2000);
		expect(invalidate).not.toHaveBeenCalled();
		provider.refresh();
		vi.advanceTimersByTime(50);
		expect(invalidate).toHaveBeenCalledTimes(1);
		provider.release();
	});

	it("shares one capture per document and tears it down on the last release", async () => {
		const { pageBackdrop, pageCaptureRefs } = await load();
		const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
		const removed = vi.spyOn(document, "removeEventListener");
		const a = pageBackdrop(document);
		const b = pageBackdrop(document, "live");
		expect(pageCaptureRefs(document)).toBe(2);
		a.release();
		a.release(); // idempotent
		expect(pageCaptureRefs(document)).toBe(1);
		expect(disconnect).not.toHaveBeenCalled();
		b.release();
		expect(pageCaptureRefs(document)).toBe(0);
		expect(disconnect).toHaveBeenCalled();
		const types = removed.mock.calls.map((c) => c[0]);
		expect(types).toEqual(
			expect.arrayContaining(["scroll", "load", "transitionrun", "animationstart"])
		);
		// A released provider paints nothing.
		expect(a.paint(target(), RECT, 0.25, glassView())).toBe(false);
	});

	it("paints once the first build is done", async () => {
		const { pageBackdrop } = await load();
		page(`<div data-r="0,0,10,10" style="background-color: red"></div>`);
		const provider = pageBackdrop(document);
		vi.advanceTimersByTime(50);
		expect(provider.paint(target(), RECT, 0.25, glassView())).toBe(true);
		provider.release();
	});
});

describe("engine wiring", () => {
	function fakeGL(): WebGL2RenderingContext {
		return new Proxy({} as WebGL2RenderingContext, {
			get(_t, key) {
				if (typeof key !== "string") return undefined;
				if (/^[A-Z0-9_]+$/.test(key)) return key.length;
				if (key === "getShaderParameter" || key === "getProgramParameter") return () => true;
				if (key === "getParameter") return () => 4096;
				if (key === "isContextLost") return () => false;
				if (key.startsWith("create") || key === "getUniformLocation") return () => ({});
				return () => undefined;
			},
		});
	}

	it('resolves backdrop "page" to the shared capture and gives it back on detach', async () => {
		vi.mocked(HTMLCanvasElement.prototype.getContext).mockImplementation(function (type: string) {
			return type === "webgl2" ? fakeGL() : type === "2d" ? fake2D() : null;
		} as unknown as HTMLCanvasElement["getContext"]);
		vi.useFakeTimers();
		vi.resetModules();
		const { attachGlass } = await import("./glass-engine.js");
		const { pageCaptureRefs } = await import("./glass-capture.js");
		const host = document.createElement("div");
		const canvas = document.createElement("canvas");
		host.append(canvas);
		document.body.append(host);
		const view = attachGlass({ host, canvas, backdrop: "page", refresh: "live" })!;
		expect(view).not.toBeNull();
		expect(pageCaptureRefs(document)).toBe(1);
		view.update({ refresh: "manual" });
		view.update({ backdrop: "none" });
		expect(pageCaptureRefs(document)).toBe(0);
		view.update({ backdrop: "page" });
		expect(pageCaptureRefs(document)).toBe(1);
		view.detach();
		expect(pageCaptureRefs(document)).toBe(0);
	});
});
