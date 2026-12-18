import { describe, expect, it } from "vitest";
import {
	announcement,
	cancel,
	createActionState,
	detachFrame,
	DROPLET,
	dropletLayout,
	dropletRect,
	dropletRoom,
	expire,
	hoverFrame,
	isBusy,
	isThenable,
	melted,
	meltFrame,
	press,
	settle,
	UNION_APART,
	UNION_JOINED,
	visibleLabel,
} from "./smoked-action-button-core.js";

const labels = { pending: "Saving", success: "Saved", error: "Failed" };

describe("action state machine", () => {
	it("runs idle → pending → settling → outcome → idle", () => {
		const a = press(createActionState())!;
		expect(a.state.phase).toBe("pending");
		const b = settle(a.state, a.ticket, true);
		expect(b).toEqual({ phase: "settling", ticket: a.ticket, outcome: "success" });
		const c = melted(b, a.ticket);
		expect(c.phase).toBe("success");
		expect(expire(c, a.ticket).phase).toBe("idle");
	});

	it("refuses presses while pending and while the droplet melts back", () => {
		const a = press(createActionState())!;
		expect(press(a.state)).toBeNull();
		expect(press(settle(a.state, a.ticket, false))).toBeNull();
		expect(isBusy(a.state)).toBe(true);
	});

	it("a rejection settles to error, never stays pending", () => {
		const a = press(createActionState())!;
		const s = melted(settle(a.state, a.ticket, false), a.ticket);
		expect(s.phase).toBe("error");
		expect(isBusy(s)).toBe(false);
	});

	it("retries from an outcome, and the old attempt's timer cannot end the new one", () => {
		const a = press(createActionState())!;
		const err = melted(settle(a.state, a.ticket, false), a.ticket);
		const b = press(err)!;
		expect(b.ticket).toBe(a.ticket + 1);
		expect(expire(b.state, a.ticket)).toBe(b.state);
		expect(settle(b.state, a.ticket, true)).toBe(b.state);
	});

	it("ignores everything from before a cancel (unmount)", () => {
		const a = press(createActionState())!;
		const gone = cancel(a.state);
		expect(gone.phase).toBe("idle");
		expect(settle(gone, a.ticket, true)).toBe(gone);
		expect(melted(gone, a.ticket)).toBe(gone);
	});

	it("picks the visible label and the announcement per phase", () => {
		const idle = createActionState();
		const a = press(idle)!;
		expect(visibleLabel(idle, labels)).toBe("label");
		expect(visibleLabel(a.state, labels)).toBe("pending");
		expect(visibleLabel(a.state, { success: "Saved", error: "Failed" })).toBe("label");
		expect(announcement(a.state, labels)).toBe("Saving");
		const done = melted(settle(a.state, a.ticket, true), a.ticket);
		expect(visibleLabel(done, labels)).toBe("success");
		expect(announcement(done, labels)).toBe("Saved");
		expect(announcement(idle, labels)).toBe("");
	});

	it("recognises a thenable", () => {
		expect(isThenable(Promise.resolve())).toBe(true);
		expect(isThenable({ then() {} })).toBe(true);
		expect(isThenable(undefined)).toBe(false);
		expect(isThenable(42)).toBe(false);
	});
});

describe("droplet timeline", () => {
	const body = { x: 0, y: 0, width: 120, height: 44 };
	const icon = { x: 88, y: 14, width: 16, height: 16 };
	const L = dropletLayout(body, icon, "md");

	it("starts as a bead over the icon and docks a gap past the body", () => {
		expect(L.fromX).toBe(96);
		expect(L.fromY).toBe(22);
		expect(L.toX).toBe(120 + DROPLET.md.gap + DROPLET.md.radius);
		expect(L.toY).toBe(22);
		expect(dropletRoom("md")).toBe(DROPLET.md.gap + 2 * DROPLET.md.radius);
	});

	it("leaves from the start edge in right-to-left", () => {
		const rtl = dropletLayout(body, { ...icon, x: 16 }, "md", -1);
		expect(rtl.toX).toBe(-(DROPLET.md.gap + DROPLET.md.radius));
	});

	it("holds the neck early and lets go by the end of the detach", () => {
		const start = detachFrame(L, 0);
		expect(start.x).toBeCloseTo(L.fromX);
		expect(start.union).toBeCloseTo(UNION_JOINED);
		const end = detachFrame(L, 1);
		expect(end.x).toBeCloseTo(L.toX);
		expect(end.union).toBeCloseTo(UNION_APART);
		// once apart, the union radius is under the gap: no bridge is left
		expect(end.union).toBeLessThan(DROPLET.md.gap);
		// the union thins monotonically
		let prev = Infinity;
		for (let p = 0; p <= 1; p += 0.05) {
			const u = detachFrame(L, p).union;
			expect(u).toBeLessThanOrEqual(prev + 1e-9);
			prev = u;
		}
	});

	it("stretches along the travel mid-flight and is round at both ends", () => {
		const mid = detachFrame(L, 0.5);
		expect(mid.hw).toBeGreaterThan(mid.hh);
		const end = detachFrame(L, 1);
		expect(end.hw).toBeCloseTo(end.hh, 5);
	});

	it("bobs in place while docked, never leaving the dock column", () => {
		for (let t = 0; t < 2000; t += 125) {
			const f = hoverFrame(L, t);
			expect(f.x).toBe(L.toX);
			expect(Math.abs(f.y - L.toY)).toBeLessThanOrEqual(1.6 + 1e-9);
			expect(f.union).toBe(UNION_APART);
			expect(f.light).toBeGreaterThan(0);
		}
	});

	it("melts back from wherever it was, rejoining and ending as the starting bead", () => {
		const mid = detachFrame(L, 0.4);
		const end = meltFrame(L, 1, mid);
		expect(end.x).toBeCloseTo(L.fromX);
		expect(end.y).toBeCloseTo(L.fromY);
		expect((end.hw + end.hh) / 2).toBeCloseTo(L.fromR);
		expect(end.union).toBeCloseTo(UNION_JOINED);
		expect(end.light).toBeCloseTo(0);
		expect(meltFrame(L, 0, mid).x).toBeCloseTo(mid.x);
	});

	it("clamps progress and maps a frame to a shape box", () => {
		expect(detachFrame(L, 7)).toEqual(detachFrame(L, 1));
		expect(detachFrame(L, Number.NaN)).toEqual(detachFrame(L, 1));
		const { rect, radius } = dropletRect(hoverFrame(L, 0));
		expect(rect.x + rect.width / 2).toBeCloseTo(L.toX);
		expect(radius).toBeLessThanOrEqual(rect.width / 2);
	});
});
