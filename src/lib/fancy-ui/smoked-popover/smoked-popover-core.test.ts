import { describe, expect, it } from "vitest";
import {
	SMOKED_POPOVER_MARGIN,
	SMOKED_POPOVER_MIN_OVERLAP,
	SMOKED_POPOVER_NECK_MAX,
	SMOKED_POPOVER_NECK_MIN,
	SMOKED_POPOVER_THREAD,
	SMOKED_POPOVER_UNION_MAX,
	smokedPopoverLayout,
	smokedPopoverPlace,
	smokedPopoverUnion,
	type SmokedPopoverBox,
} from "./smoked-popover-core.js";

const viewport = { width: 1000, height: 800 };
const trigger = { x: 400, y: 300, width: 120, height: 40 };
const panel = { width: 280, height: 200 };

function place(over: Partial<Parameters<typeof smokedPopoverPlace>[0]> = {}) {
	return smokedPopoverPlace({
		trigger,
		panel,
		side: "bottom",
		align: "center",
		offset: 8,
		viewport,
		...over,
	});
}

function contains(outer: SmokedPopoverBox, inner: SmokedPopoverBox): boolean {
	return (
		inner.x >= outer.x - 1e-9 &&
		inner.y >= outer.y - 1e-9 &&
		inner.x + inner.width <= outer.x + outer.width + 1e-9 &&
		inner.y + inner.height <= outer.y + outer.height + 1e-9
	);
}

describe("smokedPopoverPlace", () => {
	it("keeps the requested side and alignment when the panel fits", () => {
		expect(place()).toEqual({ side: "bottom", align: "center", cross: (120 - 280) / 2 });
		expect(place({ align: "start" })).toEqual({ side: "bottom", align: "start", cross: 0 });
		expect(place({ align: "end" })).toEqual({ side: "bottom", align: "end", cross: -160 });
		expect(place({ side: "right", align: "start" }).side).toBe("right");
	});

	it("flips to the opposite side when only that one has room", () => {
		const low = { ...trigger, y: 700 };
		expect(place({ trigger: low }).side).toBe("top");
		const high = { ...trigger, y: 20 };
		expect(place({ trigger: high, side: "top" }).side).toBe("bottom");
		const right = { ...trigger, x: 900, width: 60 };
		expect(place({ trigger: right, side: "right", align: "start" }).side).toBe("left");
	});

	it("keeps the side with more room when neither fits", () => {
		const tall = { width: 280, height: 500 };
		expect(place({ panel: tall, trigger: { ...trigger, y: 420 } }).side).toBe("top");
		expect(place({ panel: tall, trigger: { ...trigger, y: 260 } }).side).toBe("bottom");
	});

	it("switches the alignment when the requested one leaves the viewport", () => {
		const nearRight = { ...trigger, x: 860 };
		expect(place({ trigger: nearRight, align: "start" })).toMatchObject({ align: "end" });
		const nearLeft = { ...trigger, x: 10 };
		expect(place({ trigger: nearLeft, align: "center" })).toMatchObject({
			align: "start",
			cross: 0,
		});
	});

	it("slides a panel wider than any alignment allows back inside the viewport", () => {
		const wide = { width: 900, height: 100 };
		const p = place({ panel: wide, trigger: { ...trigger, x: 700 }, align: "start" });
		expect(700 + p.cross).toBeGreaterThanOrEqual(SMOKED_POPOVER_MARGIN - 1e-9);
		expect(700 + p.cross + 900).toBeLessThanOrEqual(viewport.width - SMOKED_POPOVER_MARGIN + 1e-9);
	});

	it("always faces enough of the trigger for the neck", () => {
		const tiny = { x: 980, y: 300, width: 16, height: 16 };
		const p = place({ trigger: tiny, align: "start" });
		expect(p.cross).toBeLessThanOrEqual(16 - Math.min(SMOKED_POPOVER_MIN_OVERLAP, 16));
		expect(p.cross + 280).toBeGreaterThanOrEqual(16);
	});

	it("fits anything in an infinite viewport", () => {
		const p = place({ viewport: { width: Infinity, height: Infinity }, side: "left" });
		expect(p).toEqual({ side: "left", align: "center", cross: (40 - 200) / 2 });
	});
});

describe("smokedPopoverLayout", () => {
	const base = {
		trigger: { width: 120, height: 40 },
		panel,
		side: "bottom" as const,
		cross: -80,
		offset: 8,
		open: true,
	};

	it("wraps trigger and panel in the host and keeps the trigger where it is", () => {
		const l = smokedPopoverLayout(base);
		expect(l.host).toEqual({ x: -80, y: 0, width: 280, height: 248 });
		expect(l.trigger).toEqual({ x: 80, y: 0, width: 120, height: 40 });
		expect(l.panel).toEqual({ x: 0, y: 48, width: 280, height: 200 });
		expect(l.panelGlass).toEqual(l.panel);
	});

	it("puts the panel on each side, offset from the trigger", () => {
		const top = smokedPopoverLayout({ ...base, side: "top" });
		expect(top.panel.y + top.panel.height + 8).toBe(top.trigger.y);
		const right = smokedPopoverLayout({ ...base, side: "right", cross: 0 });
		expect(right.panel.x).toBe(right.trigger.x + 120 + 8);
		const left = smokedPopoverLayout({ ...base, side: "left", cross: 0 });
		expect(left.panel.x + left.panel.width + 8).toBe(left.trigger.x);
		for (const l of [top, right, left]) {
			expect(contains({ x: 0, y: 0, width: l.host.width, height: l.host.height }, l.trigger)).toBe(
				true
			);
			expect(contains({ x: 0, y: 0, width: l.host.width, height: l.host.height }, l.panel)).toBe(
				true
			);
			// The trigger stays put on screen: the host moves around it.
			expect(l.host.x + l.trigger.x).toBe(0);
			expect(l.host.y + l.trigger.y).toBe(0);
		}
	});

	it("bridges the gap with a neck that bites into both bodies", () => {
		const l = smokedPopoverLayout(base);
		expect(l.neck.y).toBeLessThan(l.trigger.y + 40);
		expect(l.neck.y + l.neck.height).toBeGreaterThan(l.panel.y);
		expect(l.neck.width).toBeGreaterThanOrEqual(SMOKED_POPOVER_NECK_MIN);
		expect(l.neck.width).toBeLessThanOrEqual(SMOKED_POPOVER_NECK_MAX);
		// Centred on the trigger.
		expect(l.neck.x + l.neck.width / 2).toBe(l.trigger.x + 60);
	});

	it("keeps the neck where trigger and panel face each other", () => {
		const l = smokedPopoverLayout({ ...base, cross: 100 }); // panel starts 100 px in
		const lo = l.trigger.x + 100;
		expect(l.neck.x).toBeGreaterThanOrEqual(lo - 1e-9);
		expect(l.neck.x + l.neck.width).toBeLessThanOrEqual(l.trigger.x + 120 + 1e-9);
	});

	it("draws a closed panel and neck as threads inside the trigger", () => {
		const l = smokedPopoverLayout({ ...base, open: false });
		expect(l.panel).toEqual(smokedPopoverLayout(base).panel); // the element stays put
		expect(l.panelGlass.height).toBe(SMOKED_POPOVER_THREAD);
		expect(contains(l.trigger, l.panelGlass)).toBe(true);
		expect(l.neck.width).toBe(SMOKED_POPOVER_THREAD);
		expect(contains(l.trigger, l.neck)).toBe(true);
		const side = smokedPopoverLayout({ ...base, side: "left", cross: 0, open: false });
		expect(side.panelGlass.width).toBe(SMOKED_POPOVER_THREAD);
		expect(contains(side.trigger, side.panelGlass)).toBe(true);
	});

	it("treats an empty panel as closed and non-finite input as zero", () => {
		const empty = smokedPopoverLayout({ ...base, panel: { width: 0, height: 0 } });
		expect(empty.neck.width).toBe(SMOKED_POPOVER_THREAD);
		const bad = smokedPopoverLayout({ ...base, cross: NaN, offset: Infinity });
		expect(Number.isFinite(bad.panel.x)).toBe(true);
		expect(Number.isFinite(bad.host.height)).toBe(true);
	});
});

describe("smokedPopoverUnion", () => {
	it("stays under twice the gap and under the cap", () => {
		expect(smokedPopoverUnion(8)).toBe(12);
		expect(smokedPopoverUnion(4)).toBeLessThan(8);
		expect(smokedPopoverUnion(40)).toBe(SMOKED_POPOVER_UNION_MAX);
		expect(smokedPopoverUnion(-3)).toBe(0);
		expect(smokedPopoverUnion(NaN)).toBe(0);
	});
});
