import { describe, it, expect } from "vitest";
import {
	GIFT_REVEAL_DEFAULTS,
	GIFT_REVEAL_PHASE_NAMES,
	GIFT_REVEAL_TOKENS,
	clampSpeed,
	giftRevealStyle,
	giftRevealTimeline,
	giftRevealVars,
	nextOpenOnPress,
	normalizeHex,
} from "./gift-reveal-core.js";

describe("giftRevealTimeline", () => {
	it("opens in the documented order, each phase starting no earlier than the one before", () => {
		const { phases } = giftRevealTimeline("open");
		expect(phases.map((p) => p.name)).toEqual([...GIFT_REVEAL_PHASE_NAMES]);
		for (let i = 1; i < phases.length; i++) {
			expect(phases[i]!.start).toBeGreaterThanOrEqual(phases[i - 1]!.start);
		}
	});

	it("overlaps the phases, except that the lid waits for the ribbon to come off", () => {
		const { phases } = giftRevealTimeline("open");
		const end = (p: { start: number; duration: number }) => p.start + p.duration;
		for (let i = 1; i < phases.length; i++) {
			const prev = phases[i - 1]!;
			const cur = phases[i]!;
			if (cur.name === "lid") expect(cur.start).toBe(end(prev));
			else expect(cur.start).toBeLessThan(end(prev));
		}
	});

	it("builds every opening number from the motion tokens", () => {
		const unit = GIFT_REVEAL_TOKENS.fast / 3; // 50 ms, the common divisor of the rungs used
		for (const p of giftRevealTimeline("open").phases) {
			expect(p.start % unit).toBe(0);
			expect(p.duration % unit).toBe(0);
		}
	});

	it("reports the end of the last phase as the total", () => {
		const t = giftRevealTimeline("open");
		expect(t.total).toBe(Math.max(...t.phases.map((p) => p.start + p.duration)));
		expect(t.total).toBe(2100);
	});

	it("closes faster than it opens, with no anticipation", () => {
		const open = giftRevealTimeline("open");
		const close = giftRevealTimeline("close");
		expect(close.total).toBeLessThan(open.total / 2);
		expect(close.phases.find((p) => p.name === "anticipate")!.duration).toBe(0);
		// the content leaves first
		expect(close.phases.find((p) => p.name === "reveal")!.start).toBe(0);
	});

	it("divides every time by speed", () => {
		const one = giftRevealTimeline("open");
		const two = giftRevealTimeline("open", { speed: 2 });
		expect(two.total).toBe(one.total / 2);
		two.phases.forEach((p, i) => {
			expect(p.start).toBe(Math.round(one.phases[i]!.start / 2));
			expect(p.duration).toBe(Math.round(one.phases[i]!.duration / 2));
		});
	});

	it("collapses to one short cross-fade under reduced motion", () => {
		for (const dir of ["open", "close"] as const) {
			const t = giftRevealTimeline(dir, { reducedMotion: true });
			expect(t.total).toBe(GIFT_REVEAL_TOKENS.base);
			for (const p of t.phases) {
				expect(p.start).toBe(0);
				expect(p.duration).toBe(GIFT_REVEAL_TOKENS.base);
			}
		}
	});
});

describe("clampSpeed", () => {
	it("keeps a speed in range and replaces nonsense with 1", () => {
		expect(clampSpeed(1.5)).toBe(1.5);
		expect(clampSpeed(0)).toBe(0.1);
		expect(clampSpeed(-3)).toBe(0.1);
		expect(clampSpeed(100)).toBe(10);
		expect(clampSpeed(Number.NaN)).toBe(1);
		expect(clampSpeed(undefined)).toBe(1);
	});
});

describe("normalizeHex", () => {
	it("accepts #rgb and #rrggbb, lower-cased and expanded", () => {
		expect(normalizeHex("#ABC", "#000000")).toBe("#aabbcc");
		expect(normalizeHex(" #A1b2C3 ", "#000000")).toBe("#a1b2c3");
	});

	it("falls back on anything else", () => {
		expect(normalizeHex("red", "#123456")).toBe("#123456");
		expect(normalizeHex("#12345", "#123456")).toBe("#123456");
		expect(normalizeHex(undefined, "#123456")).toBe("#123456");
	});
});

describe("giftRevealVars", () => {
	it("writes colours, size and both timelines with the defaults", () => {
		const v = giftRevealVars();
		expect(v["--gr-color"]).toBe(GIFT_REVEAL_DEFAULTS.color);
		expect(v["--gr-ribbon"]).toBe(GIFT_REVEAL_DEFAULTS.ribbonColor);
		expect(v["--gr-glow"]).toBe(GIFT_REVEAL_DEFAULTS.glowColor);
		expect(v["--gr-size"]).toBe("160px");
		for (const key of ["o", "c"]) {
			for (const name of GIFT_REVEAL_PHASE_NAMES) {
				expect(v[`--gr-${key}-${name}-delay`]).toMatch(/^\d+ms$/);
				expect(v[`--gr-${key}-${name}-dur`]).toMatch(/^\d+ms$/);
			}
			expect(v[`--gr-${key}-total`]).toMatch(/^\d+ms$/);
		}
		expect(v["--gr-o-lid-delay"]).toBe("900ms");
	});

	it("follows the options, and ignores a size that is not a positive number", () => {
		const v = giftRevealVars({ color: "#f00", size: 220, speed: 2 });
		expect(v["--gr-color"]).toBe("#ff0000");
		expect(v["--gr-size"]).toBe("220px");
		expect(v["--gr-o-lid-delay"]).toBe("450ms");
		expect(giftRevealVars({ size: -4 })["--gr-size"]).toBe("160px");
		expect(giftRevealVars({ size: Number.NaN })["--gr-size"]).toBe("160px");
	});

	it("uses the reduced timeline when asked", () => {
		const v = giftRevealVars({ reducedMotion: true });
		expect(v["--gr-o-lid-delay"]).toBe("0ms");
		expect(v["--gr-o-total"]).toBe(`${GIFT_REVEAL_TOKENS.base}ms`);
	});

	it("joins the same properties into one style string", () => {
		const s = giftRevealStyle({ size: 100 });
		expect(s).toContain("--gr-size: 100px");
		expect(s.split("; ")).toHaveLength(Object.keys(giftRevealVars()).length);
	});
});

describe("nextOpenOnPress", () => {
	it("toggles on click", () => {
		expect(nextOpenOnPress(false)).toBe(true);
		expect(nextOpenOnPress(true)).toBe(false);
	});

	it("does nothing with a manual trigger", () => {
		expect(nextOpenOnPress(false, { trigger: "manual" })).toBeNull();
		expect(nextOpenOnPress(true, { trigger: "manual" })).toBeNull();
	});

	it("opens but never closes with once", () => {
		expect(nextOpenOnPress(false, { once: true })).toBe(true);
		expect(nextOpenOnPress(true, { once: true })).toBeNull();
	});
});
