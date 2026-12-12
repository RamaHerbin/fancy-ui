import { describe, expect, it } from "vitest";
import {
	REEL_FRICTION,
	REEL_ROW,
	REEL_SNAP_SPEED,
	REEL_VISIBLE_ROWS,
	clampParts,
	createReelMotion,
	daysInMonth,
	fieldBounds,
	fieldLabels,
	fieldName,
	fieldPage,
	fieldValue,
	fieldValues,
	formatReelValue,
	matchTyped,
	normaliseMinuteStep,
	parseReelValue,
	partsOf,
	reelDisplay,
	reelFields,
	reelGrab,
	reelIndex,
	reelLanding,
	reelRelease,
	reelSeek,
	reelUndisplay,
	reelVelocity,
	rubberBand,
	snapParts,
	stepReel,
	withField,
	type ReelMotion,
	type ReelParts,
} from "./smoked-date-reel-core";

/** Run the wheel at 60 Hz until it rests; returns the frames it took and every position. */
function settle(m: ReelMotion, limit = 600): { frames: number; xs: number[] } {
	const xs: number[] = [];
	let frames = 0;
	while (stepReel(m, 1 / 60) && frames < limit) {
		frames++;
		xs.push(m.x);
	}
	return { frames, xs };
}

describe("velocity from pointer samples", () => {
	it("is the slope over the recent window, in px/s", () => {
		const samples = [0, 16, 32, 48, 64].map((t) => ({ t, y: t * 2 }));
		expect(reelVelocity(samples, 64)).toBeCloseTo(2000, 6);
	});

	it("ignores samples older than the window and a pointer that stopped before letting go", () => {
		const samples = [
			{ t: 0, y: 0 },
			{ t: 10, y: 500 },
			{ t: 200, y: 510 },
			{ t: 216, y: 526 },
		];
		expect(reelVelocity(samples, 216)).toBeCloseTo(1000, 6);
		expect(reelVelocity(samples, 400)).toBe(0);
		expect(reelVelocity([{ t: 0, y: 0 }], 0)).toBe(0);
	});

	it("caps a wild sample pair", () => {
		expect(
			reelVelocity(
				[
					{ t: 0, y: 0 },
					{ t: 1, y: 1000 },
				],
				1
			)
		).toBe(6000);
	});
});

describe("rubber band", () => {
	const size = REEL_ROW * REEL_VISIBLE_ROWS;

	it("gives a share of a small pull and never more than the wheel", () => {
		expect(rubberBand(0, size)).toBe(0);
		expect(rubberBand(10, size)).toBeLessThan(10 * 0.55 + 1e-9);
		expect(rubberBand(10, size)).toBeGreaterThan(5);
		expect(rubberBand(1e9, size)).toBeLessThan(size);
		expect(rubberBand(200, size)).toBeGreaterThan(rubberBand(100, size));
	});

	it("only stretches past the ends, and undoes itself", () => {
		const end = 9 * REEL_ROW;
		expect(reelDisplay(40, 10)).toBe(40);
		expect(reelDisplay(-50, 10)).toBeGreaterThan(-50);
		expect(reelDisplay(-50, 10)).toBeLessThan(0);
		expect(reelDisplay(end + 50, 10)).toBeLessThan(end + 50);
		for (const x of [-120, -3, 0, 77, end, end + 4, end + 300]) {
			expect(reelUndisplay(reelDisplay(x, 10), 10)).toBeCloseTo(x, 6);
		}
	});
});

describe("landing", () => {
	it("projects the glide through friction and rounds to a row", () => {
		expect(reelLanding(0, 0, 31)).toBe(0);
		expect(reelLanding(17, 0, 31)).toBe(0);
		expect(reelLanding(19, 0, 31)).toBe(1);
		expect(reelLanding(0, 10 * REEL_ROW * REEL_FRICTION, 31)).toBe(10);
		expect(reelLanding(0, 1e6, 31)).toBe(30);
		expect(reelLanding(5 * REEL_ROW, -1e6, 31)).toBe(0);
		expect(reelIndex(-400, 12)).toBe(0);
		expect(reelIndex(9999, 12)).toBe(11);
	});

	it("a flick glides, then lands exactly on its row by spring", () => {
		const m = createReelMotion(2);
		reelGrab(m, 31);
		const index = reelRelease(m, 1800, 31);
		expect(m.phase).toBe("glide");
		expect(index).toBe(reelLanding(2 * REEL_ROW, 1800, 31));
		const { frames, xs } = settle(m);
		expect(frames).toBeLessThan(600);
		expect(m.phase).toBe("rest");
		expect(m.x).toBe(index * REEL_ROW);
		// It moves forward all the way, and any settle past the row is small.
		const peak = Math.max(...xs);
		expect(peak - index * REEL_ROW).toBeLessThan(REEL_ROW / 4);
	});

	it("a slow release snaps to the nearest row", () => {
		const m = createReelMotion(0);
		reelGrab(m, 12);
		m.x = 1.4 * REEL_ROW;
		const index = reelRelease(m, REEL_SNAP_SPEED / 2, 12);
		expect(index).toBe(1);
		expect(m.phase).toBe("snap");
		settle(m);
		expect(m.x).toBe(REEL_ROW);
	});

	it("a release past an end springs back to it", () => {
		const m = createReelMotion(0);
		reelGrab(m, 12);
		m.x = -80;
		const index = reelRelease(m, -900, 12);
		expect(index).toBe(0);
		expect(m.x).toBeCloseTo(reelDisplay(-80, 12), 9);
		expect(m.phase).toBe("snap");
		settle(m);
		expect(m.x).toBe(0);
	});

	it("a grab mid-glide stops the wheel where it shows", () => {
		const m = createReelMotion(0);
		reelRelease(m, 3000, 60);
		stepReel(m, 1 / 60);
		const shown = reelDisplay(m.x, 60);
		reelGrab(m, 60);
		expect(m.phase).toBe("drag");
		expect(m.v).toBe(0);
		expect(reelDisplay(m.x, 60)).toBeCloseTo(shown, 9);
		expect(stepReel(m, 1 / 60)).toBe(false);
	});

	it("a seek animates or jumps", () => {
		const m = createReelMotion(0);
		reelSeek(m, 4, false);
		expect(m.x).toBe(4 * REEL_ROW);
		expect(m.phase).toBe("rest");
		reelSeek(m, 6, true);
		expect(m.phase).toBe("snap");
		settle(m);
		expect(m.x).toBe(6 * REEL_ROW);
	});

	it("is frame-rate independent within a few px", () => {
		const a = createReelMotion(0);
		const b = createReelMotion(0);
		reelRelease(a, 2500, 100);
		reelRelease(b, 2500, 100);
		for (let i = 0; i < 30; i++) stepReel(a, 1 / 60);
		for (let i = 0; i < 60; i++) stepReel(b, 1 / 120);
		expect(Math.abs(a.x - b.x)).toBeLessThan(3);
	});

	it("never runs away on a bad step", () => {
		const m = createReelMotion(0);
		reelSeek(m, 3, true);
		expect(stepReel(m, Number.NaN)).toBe(true);
		expect(stepReel(m, 10)).toBe(true);
		settle(m);
		expect(m.x).toBe(3 * REEL_ROW);
	});
});

describe("calendar fields", () => {
	const p: ReelParts = { year: 2024, month: 0, day: 31, hour: 14, minute: 37 };

	it("knows month lengths, leap years included", () => {
		expect(daysInMonth(2024, 1)).toBe(29);
		expect(daysInMonth(2023, 1)).toBe(28);
		expect(daysInMonth(2026, 3)).toBe(30);
		expect(daysInMonth(2026, 11)).toBe(31);
	});

	it("clamps the day when the month or the year changes", () => {
		expect(withField(p, "month", 1)).toMatchObject({ month: 1, day: 29 });
		expect(withField({ ...p, month: 1, day: 29 }, "year", 2023)).toMatchObject({ day: 28 });
		expect(withField(p, "month", 2)).toMatchObject({ month: 2, day: 31 });
	});

	it("maps 12-hour wheels onto the 24-hour value", () => {
		const o = { hour12: true };
		expect(fieldValue("hour", p, o)).toBe(2);
		expect(fieldValue("period", p, o)).toBe(1);
		expect(fieldValue("hour", { ...p, hour: 0 }, o)).toBe(12);
		expect(withField(p, "hour", 12, o).hour).toBe(12);
		expect(withField({ ...p, hour: 3 }, "hour", 12, o).hour).toBe(0);
		expect(withField(p, "period", 0, o).hour).toBe(2);
		expect(withField({ ...p, hour: 2 }, "period", 1, o).hour).toBe(14);
		expect(fieldValues("hour", p, o)).toEqual([12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
	});

	it("steps minutes and rounds the shown minute down", () => {
		expect(fieldValues("minute", p, { minuteStep: 15 })).toEqual([0, 15, 30, 45]);
		expect(fieldValue("minute", p, { minuteStep: 15 })).toBe(30);
		expect(fieldValues("minute", p, { minuteStep: 7 })).toHaveLength(9);
		expect(normaliseMinuteStep(0)).toBe(1);
		expect(normaliseMinuteStep(90)).toBe(30);
		expect(normaliseMinuteStep(Number.NaN)).toBe(1);
	});

	it("snaps the minute onto the step, except on a date-only reel", () => {
		const at = { year: 2026, month: 2, day: 9, hour: 18, minute: 47 };
		expect(snapParts(at, "time", 15)).toEqual({ ...at, minute: 45 });
		expect(snapParts(at, "datetime", 5)).toEqual({ ...at, minute: 45 });
		expect(snapParts(at, "date", 15)).toBe(at);
		const on = { ...at, minute: 30 };
		expect(snapParts(on, "time", 15)).toBe(on);
		expect(snapParts(at, "time", 1)).toBe(at);
	});

	it("offers the years in range", () => {
		expect(fieldValues("year", p, { years: [2020, 2025] })).toEqual([
			2020, 2021, 2022, 2023, 2024, 2025,
		]);
		expect(fieldValues("year", p, { years: [2025, 2023] })).toEqual([2023, 2024, 2025]);
	});

	it("clamps into min and max at the mode's granularity", () => {
		const min = { year: 2024, month: 2, day: 10, hour: 9, minute: 0 };
		const max = { year: 2024, month: 5, day: 20, hour: 17, minute: 30 };
		expect(clampParts(p, "date", min, max)).toMatchObject({ month: 2, day: 10, hour: 14 });
		expect(clampParts({ ...p, hour: 20 }, "time", min, max)).toMatchObject({
			month: 0,
			hour: 17,
			minute: 30,
		});
		expect(clampParts(p, "datetime", min, max)).toEqual(min);
		const inside = { ...p, month: 3 };
		expect(clampParts(inside, "date", min, max)).toBe(inside);
	});

	it("bounds each wheel by what min and max let it reach", () => {
		const min = { year: 2024, month: 2, day: 10, hour: 0, minute: 0 };
		const max = { year: 2025, month: 1, day: 5, hour: 0, minute: 0 };
		const at = { year: 2024, month: 2, day: 15, hour: 0, minute: 0 };
		const years = { years: [2024, 2025] as const };
		expect(fieldBounds("month", at, "date", min, max, years)).toEqual([2, 11]);
		expect(fieldBounds("day", at, "date", min, max, years)).toEqual([9, 30]);
		expect(fieldBounds("month", { ...at, year: 2025 }, "date", min, max, years)).toEqual([0, 1]);
		expect(fieldBounds("year", at, "date", min, max, years)).toEqual([0, 1]);
		expect(fieldBounds("day", at, "date", null, null)).toEqual([0, 30]);
	});

	it("pages by a calendar-sized step", () => {
		expect(fieldPage("day")).toBe(7);
		expect(fieldPage("year")).toBe(10);
		expect(fieldPage("minute", { minuteStep: 5 })).toBe(3);
	});
});

describe("values in and out", () => {
	const base = new Date(2026, 4, 6, 8, 0);

	it("reads the shapes a form submits, in local time", () => {
		expect(partsOf(parseReelValue("2026-12-24")!)).toMatchObject({
			year: 2026,
			month: 11,
			day: 24,
		});
		expect(partsOf(parseReelValue("2026-12-24T18:05")!)).toMatchObject({ hour: 18, minute: 5 });
		expect(partsOf(parseReelValue("07:30", base)!)).toMatchObject({
			year: 2026,
			month: 4,
			day: 6,
			hour: 7,
			minute: 30,
		});
		expect(parseReelValue("2026-02-30")).toBeNull();
		expect(parseReelValue("25:00")).toBeNull();
		expect(parseReelValue("")).toBeNull();
		expect(parseReelValue(null)).toBeNull();
		expect(parseReelValue(new Date(Number.NaN))).toBeNull();
		expect(parseReelValue(base)).not.toBe(base);
	});

	it("writes the shapes a form submits", () => {
		const p = { year: 2026, month: 0, day: 5, hour: 9, minute: 3 };
		expect(formatReelValue(p, "date")).toBe("2026-01-05");
		expect(formatReelValue(p, "time")).toBe("09:03");
		expect(formatReelValue(p, "datetime")).toBe("2026-01-05T09:03");
	});
});

describe("locale", () => {
	it("orders the wheels as the locale writes dates", () => {
		expect(reelFields("date", "en-US")).toEqual(["month", "day", "year"]);
		expect(reelFields("date", "en-GB")).toEqual(["day", "month", "year"]);
		expect(reelFields("date", "ja-JP")).toEqual(["year", "month", "day"]);
		expect(reelFields("time", "en-GB")).toEqual(["hour", "minute"]);
		expect(reelFields("time", "en-US", true)).toEqual(["hour", "minute", "period"]);
		expect(reelFields("datetime", "en-GB")).toHaveLength(5);
	});

	it("labels months and periods in the locale", () => {
		expect(fieldLabels("month", [0, 11], "en-GB")).toEqual(["Jan", "Dec"]);
		expect(fieldLabels("minute", [0, 5])).toEqual(["00", "05"]);
		expect(fieldLabels("period", [0, 1], "en-US")).toEqual(["AM", "PM"]);
		expect(fieldName("month", "en")).toBe("Month");
	});

	it("matches typed digits and letters", () => {
		const months = fieldValues("month", { year: 2026, month: 0, day: 1, hour: 0, minute: 0 });
		const labels = fieldLabels("month", months, "en-GB");
		expect(matchTyped("3", months, labels, "month")).toBe(2);
		expect(matchTyped("12", months, labels, "month")).toBe(11);
		expect(matchTyped("se", months, labels, "month")).toBe(8);
		expect(matchTyped("x", months, labels, "month")).toBe(-1);
		const years = [2019, 2020, 2021];
		expect(matchTyped("202", years, years.map(String), "year")).toBe(1);
		expect(matchTyped("2021", years, years.map(String), "year")).toBe(2);
	});
});
