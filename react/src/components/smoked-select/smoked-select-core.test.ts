import { describe, expect, it } from "vitest";
import {
	SMOKED_SELECT_GAP,
	SMOKED_SELECT_MAX_HEIGHT,
	SMOKED_SELECT_NECK_UNION,
	SMOKED_SELECT_REST_UNION,
	SMOKED_SELECT_STRETCH,
	smokedSelectLensRect,
	smokedSelectListHeight,
	smokedSelectPour,
	smokedSelectPourDuration,
	smokedSelectRetract,
	smokedSelectRetractDuration,
	smokedSelectRide,
	smokedSelectSeed,
	smokedSelectSettleTime,
	smokedSelectClip,
	smokedSelectSide,
	smokedSelectSnapTime,
	smokedSelectSpring,
	type SmokedSelectGeometry,
} from "./smoked-select-core.js";

const below: SmokedSelectGeometry = {
	trigger: { x: 0, y: 0, width: 240, height: 44 },
	list: { x: 0, y: 44 + SMOKED_SELECT_GAP, width: 240, height: 156 },
	side: "bottom",
};
const above: SmokedSelectGeometry = {
	trigger: { x: 0, y: 156 + SMOKED_SELECT_GAP, width: 240, height: 44 },
	list: { x: 0, y: 0, width: 240, height: 156 },
	side: "top",
};

describe("smokedSelectSpring", () => {
	it("starts at 0 and settles on 1 for every damping", () => {
		for (const z of [0.4, 1, 1.6]) {
			expect(smokedSelectSpring(0, 3, z)).toBe(0);
			expect(smokedSelectSpring(-1, 3, z)).toBe(0);
			expect(smokedSelectSpring(5, 3, z)).toBeCloseTo(1, 4);
		}
	});

	it("overshoots only when underdamped", () => {
		const peak = (z: number) => {
			let m = 0;
			for (let t = 0; t < 2; t += 1 / 240) m = Math.max(m, smokedSelectSpring(t, 3, z));
			return m;
		};
		expect(peak(0.5)).toBeGreaterThan(1.1);
		expect(peak(1)).toBeLessThanOrEqual(1);
		expect(peak(1.5)).toBeLessThanOrEqual(1);
	});

	it("settles later with less damping", () => {
		expect(smokedSelectSettleTime(3, 0.4)).toBeGreaterThan(smokedSelectSettleTime(3, 0.9));
	});
});

describe("smokedSelectListHeight", () => {
	it("is rows plus padding, capped", () => {
		expect(smokedSelectListHeight(0)).toBe(0);
		expect(smokedSelectListHeight(4)).toBe(4 * 36 + 12);
		expect(smokedSelectListHeight(40)).toBe(SMOKED_SELECT_MAX_HEIGHT);
		expect(smokedSelectListHeight(40, 100)).toBe(100);
	});
});

describe("smokedSelectSide", () => {
	it("keeps the preferred side when it fits", () => {
		expect(smokedSelectSide({ top: 100, bottom: 144 }, 800, 200)).toBe("bottom");
		expect(smokedSelectSide({ top: 400, bottom: 444 }, 800, 200, "top")).toBe("top");
	});

	it("flips when only the other side fits", () => {
		expect(smokedSelectSide({ top: 600, bottom: 644 }, 800, 200)).toBe("top");
		expect(smokedSelectSide({ top: 60, bottom: 104 }, 800, 200, "top")).toBe("bottom");
	});

	it("takes the roomier side when neither fits", () => {
		expect(smokedSelectSide({ top: 150, bottom: 194 }, 300, 280)).toBe("top");
		expect(smokedSelectSide({ top: 100, bottom: 144 }, 300, 280)).toBe("bottom");
	});

	it("counts room inside a clipping ancestor, not only the viewport", () => {
		// Room below in the viewport, but the card clips 60 px under the button.
		const card = { top: 0, bottom: 204 };
		expect(
			smokedSelectSide({ top: 300, bottom: 344 }, 800, 200, "bottom", 8, 8, { top: 0, bottom: 400 })
		).toBe("top");
		expect(smokedSelectSide({ top: 150, bottom: 194 }, 800, 100, "bottom", 8, 8, card)).toBe("top");
	});

	it("on a short viewport, never opens toward a clip edge that would cut the list", () => {
		// Phone: the button sits low in the viewport (little room below on screen),
		// in a card whose top edge is just above it and whose bottom runs off screen.
		// The viewport favours the top, but the card would cut the list there for
		// good; below, the page can scroll it into view.
		const trigger = { top: 620, bottom: 664 };
		expect(smokedSelectSide(trigger, 839, 192)).toBe("top");
		expect(smokedSelectSide(trigger, 839, 192, "bottom", 8, 8, { top: 560, bottom: 1200 })).toBe(
			"bottom"
		);
	});
});

describe("smokedSelectClip", () => {
	it("intersects the ancestors that clip their overflow", () => {
		const outer = document.createElement("div");
		const inner = document.createElement("div");
		const leaf = document.createElement("button");
		outer.style.overflow = "hidden";
		inner.style.overflowY = "auto";
		inner.append(leaf);
		outer.append(inner);
		document.body.append(outer);
		outer.getBoundingClientRect = () => ({ top: 10, bottom: 500 }) as DOMRect;
		inner.getBoundingClientRect = () => ({ top: 40, bottom: 600 }) as DOMRect;
		expect(smokedSelectClip(leaf)).toEqual({ top: 40, bottom: 500 });
		outer.remove();
	});

	it("is null with no clipping ancestor or no element", () => {
		const leaf = document.createElement("button");
		document.body.append(leaf);
		expect(smokedSelectClip(leaf)).toBeNull();
		expect(smokedSelectClip(null)).toBeNull();
		leaf.remove();
	});
});

describe("smokedSelectSeed", () => {
	it("sits inside the button, at its centre, on the side the list pours from", () => {
		const s = smokedSelectSeed(below);
		expect(s.x + s.width / 2).toBe(120);
		expect(s.y).toBeGreaterThan(0);
		expect(s.y + s.height).toBeLessThan(44);
		const t = smokedSelectSeed(above);
		expect(t.y).toBeGreaterThan(above.trigger.y);
		expect(t.y + t.height).toBeLessThan(above.trigger.y + 44);
	});
});

describe("smokedSelectPour", () => {
	it("starts at the seed on a wide neck", () => {
		const f = smokedSelectPour(0, below);
		expect(f.rect).toEqual(smokedSelectSeed(below));
		expect(f.union).toBe(SMOKED_SELECT_NECK_UNION);
		expect(f.snapped).toBe(false);
	});

	it("stretches past its place, then lets go and recoils", () => {
		const ts = smokedSelectSnapTime();
		const before = smokedSelectPour(ts - 0.01, below);
		expect(before.snapped).toBe(false);
		expect(before.union).toBe(SMOKED_SELECT_NECK_UNION);
		// Near edge past the rest place: the neck is stretched.
		expect(before.rect.y).toBeGreaterThan(below.list.y + SMOKED_SELECT_STRETCH * 0.6);
		const after = smokedSelectPour(ts + 0.08, below);
		expect(after.snapped).toBe(true);
		expect(after.union).toBeLessThan(SMOKED_SELECT_NECK_UNION / 2);
		expect(after.rect.y).toBeLessThan(before.rect.y);
	});

	it("never bridges the gap once it has let go and settled", () => {
		const end = smokedSelectPour(smokedSelectPourDuration(), below);
		expect(end.done).toBe(true);
		expect(end.rect).toEqual(below.list);
		expect(end.union).toBe(SMOKED_SELECT_REST_UNION);
		expect(SMOKED_SELECT_REST_UNION).toBeLessThan(SMOKED_SELECT_GAP * 2);
	});

	it("never grows past the list's own size", () => {
		for (let t = 0; t < smokedSelectPourDuration(); t += 1 / 60) {
			const f = smokedSelectPour(t, below);
			expect(f.rect.height).toBeLessThanOrEqual(below.list.height + 1e-6);
			expect(f.rect.width).toBeLessThanOrEqual(below.list.width + 1e-6);
			// Stays within the canvas bleed around the host.
			expect(f.rect.y + f.rect.height).toBeLessThanOrEqual(
				below.list.y + below.list.height + SMOKED_SELECT_STRETCH * 1.01
			);
		}
	});

	it("mirrors for a list above the button", () => {
		const ts = smokedSelectSnapTime();
		const f = smokedSelectPour(ts - 0.01, above);
		// The near edge (the list's bottom) is pulled up past its place.
		expect(f.rect.y + f.rect.height).toBeLessThan(above.list.y + above.list.height - 8);
		expect(smokedSelectPour(smokedSelectPourDuration(), above).rect).toEqual(above.list);
	});
});

describe("smokedSelectRetract", () => {
	it("draws the list back into the seed and forms the neck again", () => {
		const mid = smokedSelectRetract(0.08, below, below.list);
		expect(mid.rect.height).toBeLessThan(below.list.height);
		expect(mid.union).toBeGreaterThan(SMOKED_SELECT_REST_UNION);
		const end = smokedSelectRetract(smokedSelectRetractDuration(), below, below.list);
		expect(end.done).toBe(true);
		expect(end.rect).toEqual(smokedSelectSeed(below));
		expect(smokedSelectRetractDuration()).toBeLessThanOrEqual(0.36);
	});
});

describe("smokedSelectRide", () => {
	it("moves the rows with the near and start edges and clips them to the glass", () => {
		const rect = { x: 20, y: below.list.y + 10, width: 200, height: 100 };
		const r = smokedSelectRide(rect, below.list, "bottom");
		expect(r.y).toBe(10);
		expect(r.x).toBe(20);
		expect(r.top).toBe(0);
		expect(r.bottom).toBe(56);
		expect(r.left).toBe(0);
		expect(r.right).toBe(40);
		const rtl = smokedSelectRide(rect, below.list, "bottom", true);
		expect(rtl.x).toBe(-20);
		expect(rtl.left).toBe(40);
		expect(rtl.right).toBe(0);
		const up = smokedSelectRide({ x: 0, y: 40, width: 240, height: 100 }, above.list, "top");
		expect(up.y).toBe(-16);
		expect(up.bottom).toBe(0);
		expect(up.top).toBe(56);
	});
});

describe("smokedSelectLensRect", () => {
	it("follows the scrolled row and clamps it inside the list", () => {
		const list = { x: 0, y: 54, width: 240, height: 120 };
		expect(smokedSelectLensRect({ x: 6, y: 6, width: 228, height: 36 }, list, 0)).toEqual({
			x: 6,
			y: 60,
			width: 228,
			height: 36,
		});
		expect(smokedSelectLensRect({ x: 6, y: 6, width: 228, height: 36 }, list, 100)).toBeNull();
		const clamped = smokedSelectLensRect({ x: 6, y: 6, width: 228, height: 36 }, list, 10);
		expect(clamped!.y).toBe(58);
	});
});
