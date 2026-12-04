import { afterEach, describe, expect, it, vi } from "vitest";
import {
	bulbPoints,
	bulbStyle,
	bulbTiming,
	createStringLights,
	effectivePattern,
	FALLBACK_WIDTH,
	haloStyle,
	mulberry32,
	PATTERN_PERIODS,
	reservedHeight,
	resolveOptions,
	STRING_LIGHTS_DEFAULTS,
	stringLightsLayout,
	styleText,
	WIRE_TOP,
	wirePath,
} from "./string-lights-core";

describe("resolveOptions", () => {
	it("fills defaults and clamps what would break the layout", () => {
		const o = resolveOptions({
			count: -3,
			swags: 0,
			sag: Number.NaN,
			colors: [],
			pattern: "disco" as never,
			glow: 4,
			size: 0,
		});
		expect(o.count).toBe(0);
		expect(o.swags).toBe(1);
		expect(o.sag).toBe(STRING_LIGHTS_DEFAULTS.sag);
		expect(o.colors).toEqual(STRING_LIGHTS_DEFAULTS.colors);
		expect(o.pattern).toBe(STRING_LIGHTS_DEFAULTS.pattern);
		expect(o.glow).toBe(1);
		expect(o.size).toBe(2);
	});

	it("drops empty colours", () => {
		expect(resolveOptions({ colors: ["", "#f00", "  "] }).colors).toEqual(["#f00"]);
	});
});

describe("effectivePattern", () => {
	it("holds steady under reduced motion or a speed of 0", () => {
		expect(effectivePattern("twinkle", 1, true)).toBe("steady");
		expect(effectivePattern("wave", 0, false)).toBe("steady");
		expect(effectivePattern("wave", -1, false)).toBe("steady");
		expect(effectivePattern("breathe", 2, false)).toBe("breathe");
	});
});

describe("wirePath", () => {
	it("is one quadratic per drape with the control point at twice the sag", () => {
		expect(wirePath(400, 1, 30)).toBe(`M0 ${WIRE_TOP} Q200 ${WIRE_TOP + 60} 400 ${WIRE_TOP}`);
		expect(wirePath(400, 2, 10).match(/Q/g)).toHaveLength(2);
	});
});

describe("bulbPoints", () => {
	it("spreads bulbs evenly by arc length, half a step in from each end", () => {
		const points = bulbPoints(600, 1, 0, 6);
		expect(points.map((p) => Math.round(p.x))).toEqual([50, 150, 250, 350, 450, 550]);
		for (const p of points) expect(p.y).toBeCloseTo(WIRE_TOP);
	});

	it("follows the curve: symmetric, lowest in the middle, sloping down then up", () => {
		const points = bulbPoints(800, 1, 50, 5);
		const mid = points[2]!;
		expect(mid.x).toBeCloseTo(400, 3);
		expect(mid.y).toBeGreaterThan(points[0]!.y);
		expect(mid.y).toBeLessThanOrEqual(WIRE_TOP + 50);
		expect(points[0]!.slope).toBeGreaterThan(0);
		expect(points[4]!.slope).toBeCloseTo(-points[0]!.slope, 6);
		expect(points[0]!.x + points[4]!.x).toBeCloseTo(800, 3);
	});

	it("packs bulbs closer in x where the wire is steep", () => {
		const points = bulbPoints(400, 1, 120, 8);
		const gapEnd = points[1]!.x - points[0]!.x;
		const gapMid = points[4]!.x - points[3]!.x;
		expect(gapEnd).toBeLessThan(gapMid);
	});

	it("is empty for no bulbs or no width", () => {
		expect(bulbPoints(400, 1, 20, 0)).toEqual([]);
		expect(bulbPoints(0, 1, 20, 5)).toEqual([]);
	});
});

describe("bulbTiming", () => {
	const rand = () => 0.5;

	it("runs a wave from the first bulb to the last", () => {
		const a = bulbTiming("wave", 0, 10, 1, rand);
		const b = bulbTiming("wave", 5, 10, 1, rand);
		expect(a.duration).toBeCloseTo(PATTERN_PERIODS.wave);
		expect(b.delay - a.delay).toBeCloseTo(PATTERN_PERIODS.wave / 2);
		expect(a.delay).toBeLessThanOrEqual(0);
	});

	it("puts odd and even bulbs half a period apart", () => {
		const even = bulbTiming("alternate", 2, 10, 1, rand);
		const odd = bulbTiming("alternate", 3, 10, 1, rand);
		expect(even.delay - odd.delay).toBeCloseTo(PATTERN_PERIODS.alternate / 2);
	});

	it("breathes all together and scales with speed", () => {
		expect(bulbTiming("breathe", 7, 10, 2, rand)).toEqual({
			delay: 0,
			duration: PATTERN_PERIODS.breathe / 2,
		});
	});

	it("does not animate when steady", () => {
		expect(bulbTiming("steady", 1, 10, 1, rand)).toEqual({ delay: 0, duration: 0 });
	});
});

describe("stringLightsLayout", () => {
	it("reserves a height that depends only on sag and size", () => {
		const narrow = stringLightsLayout(300, { sag: 40, size: 12 });
		const wide = stringLightsLayout(1200, { sag: 40, size: 12 });
		expect(narrow.height).toBe(wide.height);
		expect(narrow.height).toBe(reservedHeight(40, 12));
		for (const b of wide.bulbs) expect(b.cy + 12 / 2).toBeLessThanOrEqual(wide.height);
	});

	it("keeps x as a share of the width, so the fallback layout stays on the wire", () => {
		const layout = stringLightsLayout(0, { count: 3 });
		expect(layout.width).toBe(FALLBACK_WIDTH);
		for (const b of layout.bulbs) {
			expect(b.x).toBeGreaterThan(0);
			expect(b.x).toBeLessThan(1);
		}
	});

	it("gives colours out in turn and hangs the glass below the socket", () => {
		const layout = stringLightsLayout(600, { count: 5, colors: ["#a", "#b"], sag: 0 });
		expect(layout.bulbs.map((b) => b.color)).toEqual(["#a", "#b", "#a", "#b", "#a"]);
		for (const b of layout.bulbs) {
			expect(b.angle).toBeCloseTo(0);
			expect(b.cy).toBeGreaterThan(b.y);
			expect(b.cx).toBeCloseTo(b.x, 4);
		}
	});

	it("tilts the bulbs with the slope: left of the dip one way, right the other", () => {
		const { bulbs } = stringLightsLayout(600, { count: 4, sag: 60 });
		expect(bulbs[0]!.angle).toBeGreaterThan(0);
		expect(bulbs[3]!.angle).toBeLessThan(0);
		// A clockwise swing moves the glass to the left of its socket.
		expect(bulbs[0]!.cx).toBeLessThan(bulbs[0]!.x);
	});

	it("is deterministic for a seed and changes with it", () => {
		const a = stringLightsLayout(600, { pattern: "twinkle", seed: 3 });
		const b = stringLightsLayout(600, { pattern: "twinkle", seed: 3 });
		const c = stringLightsLayout(600, { pattern: "twinkle", seed: 4 });
		expect(a).toEqual(b);
		expect(a.bulbs.map((x) => x.delay)).not.toEqual(c.bulbs.map((x) => x.delay));
	});
});

describe("styles", () => {
	it("writes positions and custom properties", () => {
		const [bulb] = stringLightsLayout(600, { count: 1 }).bulbs;
		const style = bulbStyle(bulb!);
		expect(style.left).toBe("50%");
		expect(style["--sl-color"]).toBe(STRING_LIGHTS_DEFAULTS.colors[0]);
		expect(haloStyle(bulb!).top).toBe(`${bulb!.cy}px`);
		expect(styleText({ left: "1%", "--a": "b" })).toBe("left:1%;--a:b");
	});
});

describe("mulberry32", () => {
	it("repeats for a seed", () => {
		const a = mulberry32(9);
		const b = mulberry32(9);
		expect([a(), a(), a()]).toEqual([b(), b(), b()]);
	});
});

describe("createStringLights", () => {
	const original = globalThis.ResizeObserver;
	afterEach(() => {
		globalThis.ResizeObserver = original;
	});

	function fakeObserver() {
		const ledger = { observed: [] as Element[], disconnected: 0, callback: undefined as unknown };
		globalThis.ResizeObserver = class {
			constructor(callback: ResizeObserverCallback) {
				ledger.callback = callback;
			}
			observe(el: Element) {
				ledger.observed.push(el);
			}
			unobserve() {}
			disconnect() {
				ledger.disconnected++;
			}
		} as unknown as typeof ResizeObserver;
		return ledger;
	}

	function rootOf(width: number) {
		const root = document.createElement("div");
		root.getBoundingClientRect = () => ({ width }) as DOMRect;
		return root;
	}

	function resize(ledger: ReturnType<typeof fakeObserver>, width: number) {
		(ledger.callback as ResizeObserverCallback)(
			[{ contentRect: { width } } as ResizeObserverEntry],
			{} as ResizeObserver
		);
	}

	it("returns null without ResizeObserver", () => {
		globalThis.ResizeObserver = undefined as unknown as typeof ResizeObserver;
		expect(createStringLights({ root: rootOf(100) })).toBeNull();
	});

	it("reports the width now and on change, rounded and without repeats", () => {
		const ledger = fakeObserver();
		const onResize = vi.fn();
		const root = rootOf(500.4);
		const engine = createStringLights({ root }, { onResize })!;
		expect(ledger.observed).toEqual([root]);
		expect(onResize).toHaveBeenLastCalledWith(500);
		resize(ledger, 500.2);
		expect(onResize).toHaveBeenCalledTimes(1);
		resize(ledger, 720);
		expect(onResize).toHaveBeenLastCalledWith(720);
		resize(ledger, 0);
		expect(onResize).toHaveBeenCalledTimes(2);

		const next = vi.fn();
		engine.setOptions({ onResize: next });
		resize(ledger, 640);
		expect(next).toHaveBeenCalledWith(640);

		engine.destroy();
		expect(ledger.disconnected).toBe(1);
		resize(ledger, 900);
		expect(next).toHaveBeenCalledTimes(1);
	});
});
