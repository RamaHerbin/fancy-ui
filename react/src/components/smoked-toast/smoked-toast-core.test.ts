import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	SMOKED_TOAST_GAP,
	SMOKED_TOAST_INSET,
	SMOKED_TOAST_MAX_LIMIT,
	SMOKED_TOAST_PEEK,
	SMOKED_TOAST_SCALE_STEP,
	SMOKED_TOAST_SWIPE_DISTANCE,
	createSmokedToastAnnouncer,
	createSmokedToastStore,
	smokedToastBox,
	smokedToastDrag,
	smokedToastEnterSlot,
	smokedToastExtent,
	smokedToastRipple,
	smokedToastStack,
	smokedToastSwipeDismisses,
	smokedToastSwipeSide,
} from "./smoked-toast-core.js";

describe("smoked-toast-core: store", () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it("adds toasts oldest first with the default duration and fires timeout", () => {
		const s = createSmokedToastStore({ duration: 1000 });
		const onClose = vi.fn();
		const id = s.add({ title: "Saved", onClose });
		expect(s.items.map((x) => x.title)).toEqual(["Saved"]);
		expect(s.items[0]!.variant).toBe("default");
		vi.advanceTimersByTime(999);
		expect(s.items).toHaveLength(1);
		vi.advanceTimersByTime(1);
		expect(s.items).toHaveLength(0);
		expect(onClose).toHaveBeenCalledWith("timeout");
		expect(id).toMatch(/^smoked-toast-/);
	});

	it("keeps loading toasts until updated, then times the new message", () => {
		const s = createSmokedToastStore({ duration: 500 });
		const id = s.add({ title: "Uploading", variant: "loading" });
		vi.advanceTimersByTime(10_000);
		expect(s.items).toHaveLength(1);
		s.add({ id, title: "Done", variant: "success" });
		expect(s.items[0]).toMatchObject({ id, title: "Done", variant: "success", version: 1 });
		vi.advanceTimersByTime(500);
		expect(s.items).toHaveLength(0);
	});

	it("evicts the oldest past max and clamps max", () => {
		const s = createSmokedToastStore({ max: 2 });
		const evicted = vi.fn();
		s.add({ title: "a", onClose: evicted });
		s.add({ title: "b" });
		s.add({ title: "c" });
		expect(s.items.map((x) => x.title)).toEqual(["b", "c"]);
		expect(evicted).toHaveBeenCalledWith("evicted");
		s.configure({ max: 99 });
		expect(s.config.max).toBe(SMOKED_TOAST_MAX_LIMIT);
		s.configure({ max: 1 });
		expect(s.items.map((x) => x.title)).toEqual(["c"]);
	});

	it("pauses and resumes every countdown from where it stopped", () => {
		const s = createSmokedToastStore({ duration: 1000 });
		s.add({ title: "a" });
		vi.advanceTimersByTime(600);
		s.pause();
		vi.advanceTimersByTime(5000);
		expect(s.items).toHaveLength(1);
		s.resume();
		vi.advanceTimersByTime(399);
		expect(s.items).toHaveLength(1);
		vi.advanceTimersByTime(1);
		expect(s.items).toHaveLength(0);
	});

	it("suspends timers until configured again", () => {
		const s = createSmokedToastStore({ duration: 1000 });
		s.add({ title: "a" });
		s.suspend();
		vi.advanceTimersByTime(5000);
		expect(s.items).toHaveLength(1);
		s.configure({});
		vi.advanceTimersByTime(1000);
		expect(s.items).toHaveLength(0);
	});

	it("settles an action once, then dismiss does not fire again", () => {
		const s = createSmokedToastStore();
		const onClose = vi.fn();
		const id = s.add({ title: "a", onClose });
		s.settleAction(id);
		s.settleAction(id);
		s.dismiss(id);
		expect(onClose).toHaveBeenCalledTimes(1);
		expect(onClose).toHaveBeenCalledWith("action");
	});

	it("dismisses one or all, with a reason, and notifies subscribers", () => {
		const s = createSmokedToastStore();
		const seen = vi.fn();
		const off = s.subscribe(seen);
		const onClose = vi.fn();
		const a = s.add({ title: "a", onClose });
		s.add({ title: "b" });
		s.dismiss(a, "swipe");
		expect(onClose).toHaveBeenCalledWith("swipe");
		s.dismiss();
		expect(s.items).toHaveLength(0);
		expect(seen).toHaveBeenCalled();
		off();
		seen.mockClear();
		s.add({ title: "c" });
		expect(seen).not.toHaveBeenCalled();
	});
});

describe("smoked-toast-core: stack", () => {
	const H = 560;

	it("collapsed bottom stack: front at the edge, older ones step back above it", () => {
		const slots = smokedToastStack([80, 60, 70, 50], {
			expanded: false,
			position: "bottom-right",
			hostHeight: H,
		});
		expect(slots[0]).toMatchObject({
			y: H - SMOKED_TOAST_INSET - 80,
			height: 80,
			scale: 1,
			opacity: 1,
		});
		expect(slots[1]).toMatchObject({
			y: H - SMOKED_TOAST_INSET - 80 - SMOKED_TOAST_PEEK,
			height: 80,
			scale: 1 - SMOKED_TOAST_SCALE_STEP,
			opacity: 0,
		});
		// Past the peeking ones, a toast hides behind the last that peeks.
		expect(slots[3]!.y).toBe(slots[2]!.y);
		expect(slots[3]!.scale).toBe(slots[2]!.scale);
	});

	it("collapsed top stack: older ones peek below the front", () => {
		const slots = smokedToastStack([80, 60], {
			expanded: false,
			position: "top-center",
			hostHeight: H,
		});
		expect(slots[0]!.y).toBe(SMOKED_TOAST_INSET);
		const s1 = slots[1]!;
		expect(s1.y + s1.height * s1.scale).toBeCloseTo(SMOKED_TOAST_INSET + 80 + SMOKED_TOAST_PEEK);
	});

	it("expanded: a column with a gap, from the anchored edge", () => {
		const bottom = smokedToastStack([80, 60], {
			expanded: true,
			position: "bottom-left",
			hostHeight: H,
		});
		expect(bottom.map((s) => s.y)).toEqual([
			H - SMOKED_TOAST_INSET - 80,
			H - SMOKED_TOAST_INSET - 80 - SMOKED_TOAST_GAP - 60,
		]);
		const top = smokedToastStack([80, 60], { expanded: true, position: "top-left", hostHeight: H });
		expect(top.map((s) => s.y)).toEqual([
			SMOKED_TOAST_INSET,
			SMOKED_TOAST_INSET + 80 + SMOKED_TOAST_GAP,
		]);
		expect(top.every((s) => s.opacity === 1 && s.scale === 1)).toBe(true);
	});

	it("enters from beyond the anchored edge", () => {
		const slot = { y: 400, height: 80, scale: 1, opacity: 1, depth: 0 };
		expect(smokedToastEnterSlot(slot, "bottom-right", H).y).toBe(H);
		expect(smokedToastEnterSlot(slot, "top-right", H).y).toBe(-80);
	});

	it("boxes a slot centred on its width and reports the extent", () => {
		const b = smokedToastBox({ y: 10, height: 100, scale: 0.9, opacity: 0, depth: 1 }, 16, 300);
		expect(b).toEqual({ x: 31, y: 10, width: 270, height: 90 });
		expect(smokedToastExtent([])).toBeNull();
		expect(
			smokedToastExtent([
				{ y: 10, height: 100, scale: 1, opacity: 1, depth: 0 },
				{ y: 0, height: 50, scale: 0.5, opacity: 0, depth: 1 },
			])
		).toEqual({ top: 0, bottom: 110 });
	});

	it("swipes toward the anchored side, resists the other way", () => {
		expect(smokedToastSwipeSide("bottom-right")).toBe(1);
		expect(smokedToastSwipeSide("top-left")).toBe(-1);
		expect(smokedToastSwipeSide("bottom-center")).toBe(0);
		expect(smokedToastSwipeSide("bottom-right", true)).toBe(-1);
		expect(smokedToastDrag(40, 1)).toBe(40);
		expect(smokedToastDrag(-40, 1)).toBeCloseTo(-7.2);
		expect(smokedToastSwipeDismisses(SMOKED_TOAST_SWIPE_DISTANCE, 0, 1)).toBe(true);
		expect(smokedToastSwipeDismisses(20, 0.6, 1)).toBe(true);
		expect(smokedToastSwipeDismisses(20, 0.1, 1)).toBe(false);
		expect(smokedToastSwipeDismisses(-200, -1, 1)).toBe(false);
		expect(smokedToastSwipeDismisses(-200, 0, 0)).toBe(true);
	});

	it("ripples newest first, one step per toast", () => {
		expect(smokedToastRipple(3, 70)).toEqual([
			{ depth: 0, delay: 0 },
			{ depth: 1, delay: 70 },
			{ depth: 2, delay: 140 },
		]);
	});
});

describe("smoked-toast-core: announcer", () => {
	it("returns each toast version once, across callers, and forgets toasts that left", () => {
		const store = createSmokedToastStore();
		const announcer = createSmokedToastAnnouncer();
		const a = store.add({ title: "Saved" });
		expect(announcer.fresh(store.items).map((i) => i.id)).toEqual([a]);
		// A second toaster taking over sees nothing new.
		expect(announcer.fresh(store.items)).toEqual([]);
		// The same text in a new toast is a new announcement.
		const b = store.add({ title: "Saved" });
		expect(announcer.fresh(store.items).map((i) => i.id)).toEqual([b]);
		// An update in place is a new version.
		store.add({ id: a, title: "Saved again" });
		expect(announcer.fresh(store.items).map((i) => i.id)).toEqual([a]);
		store.dismiss();
		expect(announcer.fresh(store.items)).toEqual([]);
	});
});
