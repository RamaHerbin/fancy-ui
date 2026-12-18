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

	it("draws auto on a dark page exactly as night", async () => {
		document.body.style.backgroundColor = "#0b0b10";
		const log = await scene({});
		const before = JSON.parse(readFileSync(FIXTURE, "utf8")) as [string, number[]][];
		expect(log.filter(([n]) => n !== "uTone" && n !== "uPageLum")).toEqual(before);
		expect(log.filter(([n]) => n === "uTone").every(([, v]) => v[0] === 0)).toBe(true);
		const hosts = [...document.querySelectorAll("body > div")];
		expect(hosts.map((h) => h.getAttribute("data-glass-tone"))).toEqual(["night", "night"]);
	});

	it("auto picks day over a light backdrop and night over a dark one", async () => {
		const { attachGlass } = await load();
		const source = document.createElement("canvas");
		source.width = source.height = 8;
		backPixel = [236, 235, 230, 255];
		const light = host();
		attachGlass({ ...light, backdrop: source })!.addShape(null);
		backPixel = [11, 11, 16, 255];
		const dark = host();
		attachGlass({ ...dark, backdrop: source })!.addShape(null);
		calls = [];
		flush();
		const tones = uniformLog()
			.filter(([n]) => n === "uTone")
			.map(([, v]) => v[0]);
		expect(tones).toEqual([1, 0]);
		expect(light.host.getAttribute("data-glass-tone")).toBe("day");
		expect(dark.host.getAttribute("data-glass-tone")).toBe("night");
	});

	it("keeps its tone inside the hysteresis band, then cross-fades and flips half way", async () => {
		const { attachGlass, pickGlassTone, GLASS_TONE_DAY_ABOVE, GLASS_TONE_NIGHT_BELOW } =
			await load();
		expect(pickGlassTone(0.26, "day")).toBe("day");
		expect(pickGlassTone(0.26, "night")).toBe("night");
		expect(pickGlassTone(GLASS_TONE_NIGHT_BELOW - 0.01, "day")).toBe("night");
		expect(pickGlassTone(GLASS_TONE_DAY_ABOVE + 0.01, "night")).toBe("day");

		let invalidate: () => void = () => {};
		const provider = {
			paint: () => true,
			subscribe: (fn: () => void) => ((invalidate = fn), () => {}),
		};
		backPixel = [236, 235, 230, 255]; // relative luminance ≈ 0.82
		const h = host();
		attachGlass({ ...h, backdrop: provider })!.addShape(null);
		flush();
		expect(h.host.getAttribute("data-glass-tone")).toBe("day");
		// A mid grey between the two thresholds (≈ 0.26): no change.
		backPixel = [140, 140, 140, 255];
		invalidate();
		expect(frames.length).toBe(1); // the repaint, no fade
		calls = [];
		flush();
		expect(lastUniform("uTone")).toEqual([1]);
		// Clearly dark: night, cross-faded over GLASS_TONE_SECONDS.
		backPixel = [12, 12, 16, 255];
		invalidate();
		calls = [];
		const seen: [number, string | null][] = [];
		while (frames.length) {
			flush(1);
			seen.push([lastUniform("uTone")?.[0] ?? -1, h.host.getAttribute("data-glass-tone")]);
		}
		const mixes = seen.map(([m]) => m);
		expect(mixes.length).toBeGreaterThan(10);
		expect(mixes.at(-1)).toBe(0);
		for (let i = 1; i < mixes.length; i++) expect(mixes[i]!).toBeLessThanOrEqual(mixes[i - 1]!);
		for (const [m, tone] of seen) expect(tone).toBe(m > 0.5 ? "day" : "night");
	});

	it("reads the nearest painted ancestor without a backdrop, then the colour scheme", async () => {
		const { attachGlass } = await load();
		const panel = document.createElement("div");
		panel.style.backgroundColor = "rgba(255, 255, 255, 0.04)"; // a glaze, not a surface
		const card = document.createElement("section");
		card.style.backgroundColor = "rgb(236, 235, 230)";
		card.append(panel);
		document.body.append(card);
		const a = host(panel);
		attachGlass(a)!.addShape(null);
		expect(a.host.getAttribute("data-glass-tone")).toBe("day");
		// Nothing painted anywhere: the computed colour scheme decides.
		const lone = document.createElement("div");
		document.body.append(lone);
		vi.stubGlobal("matchMedia", (q: string) => ({
			matches: q.includes("dark"),
			media: q,
			addEventListener() {},
			removeEventListener() {},
		}));
		const b = host(lone);
		attachGlass(b)!.addShape(null);
		expect(b.host.getAttribute("data-glass-tone")).toBe("night");
		// Day without a backdrop draws the page luminance it read, for the floor.
		calls = [];
		flush();
		const pageLums = uniformLog()
			.filter(([n]) => n === "uPageLum")
			.map(([, v]) => v[0]!);
		expect(pageLums[0]!).toBeGreaterThan(0.85);
	});

	it("re-reads the tone when the theme changes", async () => {
		const { attachGlass } = await load();
		document.body.style.backgroundColor = "rgb(246, 246, 244)";
		const h = host();
		attachGlass(h)!.addShape(null);
		flush();
		expect(h.host.getAttribute("data-glass-tone")).toBe("day");
		// The theme toggle: a class on <html> repaints the page dark.
		document.body.style.backgroundColor = "rgb(9, 9, 11)";
		document.documentElement.className = "dark";
		await Promise.resolve();
		expect(frames.length).toBeGreaterThan(0); // a cross-fade is under way
		flush();
		expect(h.host.getAttribute("data-glass-tone")).toBe("night");
		expect(lastUniform("uTone")).toEqual([0]);
	});

	it("reads the page, not a self-painted backdrop, with toneFrom page, and tells the painter", async () => {
		const { attachGlass } = await load();
		document.body.style.backgroundColor = "rgb(246, 246, 244)";
		backPixel = [16, 16, 20, 255]; // the wrapper's own dark paint
		const tones: (string | undefined)[] = [];
		const provider = {
			paint: (_t: unknown, _r: unknown, _s: unknown, view: { tone?: string }) => {
				tones.push(view.tone);
				return true;
			},
		};
		const h = host();
		attachGlass({ ...h, backdrop: provider, toneFrom: "page" })!.addShape(null);
		flush();
		expect(h.host.getAttribute("data-glass-tone")).toBe("day");
		// Painted again once the tone is known, so the paint can follow it.
		expect(tones.at(-1)).toBe("day");
	});

	it("re-reads a page-tone view with its own backdrop when the theme changes", async () => {
		const { attachGlass } = await load();
		document.body.style.backgroundColor = "rgb(246, 246, 244)";
		backPixel = [16, 16, 20, 255];
		const tones: (string | undefined)[] = [];
		const provider = {
			paint: (_t: unknown, _r: unknown, _s: unknown, view: { tone?: string }) => {
				tones.push(view.tone);
				return true;
			},
		};
		const h = host();
		attachGlass({ ...h, backdrop: provider, toneFrom: "page" })!.addShape(null);
		flush();
		expect(h.host.getAttribute("data-glass-tone")).toBe("day");
		document.body.style.backgroundColor = "rgb(9, 9, 11)";
		document.documentElement.className = "dark";
		await Promise.resolve();
		flush();
		expect(h.host.getAttribute("data-glass-tone")).toBe("night");
		// The painter is asked again, for the new tone.
		expect(tones.at(-1)).toBe("night");
	});

	it("keeps a fixed tone whatever is behind, and leaves it on the host after detach", async () => {
		const { attachGlass } = await load();
		document.body.style.backgroundColor = "rgb(9, 9, 11)";
		const h = host();
		const view = attachGlass({ ...h, tone: "day" })!;
		view.addShape(null);
		calls = [];
		flush();
		expect(lastUniform("uTone")).toEqual([1]);
		expect(h.host.getAttribute("data-glass-tone")).toBe("day");
		view.update({ tone: "night" });
		calls = [];
		flush();
		expect(lastUniform("uTone")).toEqual([0]);
		view.detach();
		expect(h.host.getAttribute("data-glass-tone")).toBe("night");
		const auto = host();
		attachGlass(auto)!.detach();
		expect(auto.host.hasAttribute("data-glass-tone")).toBe(false);
	});

	it("holds dark ink at 4.5:1 or more on the day floor, ivory on the night cap", async () => {
		const { relativeLuminance } = await load();
		const { GLASS_DAY_TEXT_LUM_FLOOR, GLASS_DAY_INK, GLASS_NIGHT_TEXT_LUM_CAP } =
			await import("./glass-shader.js");
		const hex = (h: string) =>
			[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
		const ink = relativeLuminance(...hex(GLASS_DAY_INK));
		// The shader's units weigh sRGB-coded channels; for any colour the real
		// luminance is at least that of the grey of the same value (the transfer
		// curve is convex), so the grey is the worst case.
		const g = GLASS_DAY_TEXT_LUM_FLOOR;
		expect((relativeLuminance(g, g, g) + 0.05) / (ink + 0.05)).toBeGreaterThanOrEqual(4.5);
		// Night bounds from above: the real luminance never exceeds the value in
		// the shader's units (each channel's linear value is at most its code).
		const ivory = relativeLuminance(...hex("#f2f1ec"));
		const c = GLASS_NIGHT_TEXT_LUM_CAP;
		expect((ivory + 0.05) / (c + 0.05)).toBeGreaterThanOrEqual(4.5);
	});
});
