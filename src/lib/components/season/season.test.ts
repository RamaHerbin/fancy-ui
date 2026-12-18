import { describe, expect, it } from "vitest";
import { activeSeason, seasonFromSearch, snowOnPath } from "./season.js";

/** Local-time date; months are 1-based here for readability. */
function day(year: number, month: number, date: number, hour = 12): Date {
	return new Date(year, month - 1, date, hour);
}

describe("activeSeason", () => {
	it("is off on 30 November", () => {
		expect(activeSeason(day(2026, 11, 30))).toBeNull();
		expect(activeSeason(day(2026, 11, 30, 23))).toBeNull();
	});

	it("starts on 1 December, from midnight", () => {
		expect(activeSeason(day(2026, 12, 1, 0))).toBe("winter");
	});

	it("is on through 31 December and 1 January", () => {
		expect(activeSeason(day(2026, 12, 31, 23))).toBe("winter");
		expect(activeSeason(day(2027, 1, 1, 0))).toBe("winter");
	});

	it("is on until the end of 6 January", () => {
		expect(activeSeason(day(2027, 1, 6, 23))).toBe("winter");
	});

	it("is off from 7 January", () => {
		expect(activeSeason(day(2027, 1, 7, 0))).toBeNull();
	});

	it("is off in the middle of the year", () => {
		expect(activeSeason(day(2026, 7, 15))).toBeNull();
		expect(activeSeason(day(2026, 6, 1))).toBeNull();
	});
});

describe("seasonFromSearch", () => {
	it("forces the season on or off", () => {
		expect(seasonFromSearch("?season=winter")).toBe("winter");
		expect(seasonFromSearch("?lang=fr&season=off")).toBeNull();
	});

	it("leaves the date in charge otherwise", () => {
		expect(seasonFromSearch("")).toBeUndefined();
		expect(seasonFromSearch("?season=summer")).toBeUndefined();
	});
});

describe("snowOnPath", () => {
	it("snows on the introduction page only", () => {
		expect(snowOnPath("/docs/getting-started/introduction")).toBe(true);
		expect(snowOnPath("/docs/getting-started/introduction/")).toBe(true);
		expect(snowOnPath("/")).toBe(false);
		expect(snowOnPath("/docs/getting-started/installation")).toBe(false);
		expect(snowOnPath("/docs/components/snowfall")).toBe(false);
	});
});
