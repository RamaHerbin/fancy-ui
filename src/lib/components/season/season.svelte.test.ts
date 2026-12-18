import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "fancy-ui-season";

function mockReducedMotion(matches: boolean) {
	vi.spyOn(window, "matchMedia").mockImplementation(
		(query: string) =>
			({
				matches: query.includes("reduce") ? matches : false,
				media: query,
				onchange: null,
				addEventListener: () => {},
				removeEventListener: () => {},
				dispatchEvent: () => false,
				addListener: () => {},
				removeListener: () => {},
			}) as MediaQueryList
	);
}

/** Fresh store modules (season + motion) at a given date and URL. */
async function load(date: Date, search = "") {
	vi.resetModules();
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(date);
	window.history.replaceState(null, "", `/${search}`);
	return await import("./season.svelte.js");
}

describe("season store", () => {
	beforeEach(() => {
		localStorage.clear();
		delete document.documentElement.dataset.motion;
		mockReducedMotion(false);
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
		window.history.replaceState(null, "", "/");
	});

	it("is enabled in season and off out of season", async () => {
		const inSeason = (await load(new Date(2026, 11, 3))).createSeasonState();
		expect(inSeason.season).toBe("winter");
		expect(inSeason.enabled).toBe(true);

		const summer = (await load(new Date(2026, 6, 15))).createSeasonState();
		expect(summer.season).toBeNull();
		expect(summer.enabled).toBe(false);
	});

	it("persists the switch under fancy-ui-season", async () => {
		const state = (await load(new Date(2026, 11, 3))).createSeasonState();
		state.toggle();
		expect(state.on).toBe(false);
		expect(state.enabled).toBe(false);
		expect(localStorage.getItem(KEY)).toBe("off");

		const reloaded = (await load(new Date(2026, 11, 3))).createSeasonState();
		expect(reloaded.on).toBe(false);
		reloaded.toggle();
		expect(localStorage.getItem(KEY)).toBe("on");
		expect(reloaded.enabled).toBe(true);
	});

	it("stays away while motion is paused", async () => {
		localStorage.setItem("fancy-ui-motion", "paused");
		const paused = (await load(new Date(2026, 11, 3))).createSeasonState();
		expect(paused.motionPaused).toBe(true);
		expect(paused.enabled).toBe(false);

		localStorage.clear();
		mockReducedMotion(true);
		const reduced = (await load(new Date(2026, 11, 3))).createSeasonState();
		expect(reduced.enabled).toBe(false);
	});

	it("honours the ?season= test hook", async () => {
		const forcedOn = (await load(new Date(2026, 6, 15), "?season=winter")).createSeasonState();
		expect(forcedOn.season).toBe("winter");
		expect(forcedOn.enabled).toBe(true);

		const forcedOff = (await load(new Date(2026, 11, 3), "?season=off")).createSeasonState();
		expect(forcedOff.season).toBeNull();
		expect(forcedOff.enabled).toBe(false);
	});

	it("survives blocked storage", async () => {
		vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
			throw new Error("blocked");
		});
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new Error("blocked");
		});
		const state = (await load(new Date(2026, 11, 3))).createSeasonState();
		expect(state.on).toBe(true);
		state.toggle();
		expect(state.on).toBe(false);
	});
});
