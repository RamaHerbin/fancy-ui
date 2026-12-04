/**
 * Seasonal dressing state for the docs site: which season it is on this
 * visitor's clock, whether they switched the dressing off, and whether it may
 * run at all.
 *
 * `enabled` = in season AND not switched off AND decorative motion not paused
 * (the site's motion store, which already folds in the OS reduced-motion
 * setting and the visitor's own pause).
 *
 * Everything here is read on the client only. Components must not render from
 * it before mount: the pages are prerendered, and the server knows neither the
 * visitor's date nor their storage.
 *
 * Test hook: `?season=winter` forces the season on whatever the date, and
 * `?season=off` forces it off. It is read once, on the client, when this module
 * loads; the visitor's stored preference still applies on top of it.
 */

import { browser } from "$app/environment";
import { createMotionState } from "$lib/stores/motion.svelte.js";
import { activeSeason, seasonFromSearch, type Season } from "./season.js";

const STORAGE_KEY = "fancy-ui-season";

export type SeasonPreference = "on" | "off";

function isPreference(value: unknown): value is SeasonPreference {
	return value === "on" || value === "off";
}

let season = $state<Season | null>(null);
let preference = $state<SeasonPreference>("on");

if (browser) {
	const forced = seasonFromSearch(window.location.search);
	season = forced === undefined ? activeSeason(new Date()) : forced;
	try {
		const saved = localStorage.getItem(STORAGE_KEY);
		if (isPreference(saved)) preference = saved;
	} catch {
		// Storage blocked: the in-memory default still works for the session.
	}
	window.addEventListener("storage", (event) => {
		if (event.key === STORAGE_KEY && isPreference(event.newValue)) preference = event.newValue;
	});
}

export function setSeasonPreference(next: SeasonPreference): void {
	preference = next;
	if (!browser) return;
	try {
		localStorage.setItem(STORAGE_KEY, next);
	} catch {
		// Storage full or blocked — the in-memory state still works for the session.
	}
}

export function toggleSeasonPreference(): void {
	setSeasonPreference(preference === "off" ? "on" : "off");
}

/** Reactive accessor. Read it after mount only (see the note at the top). */
export function createSeasonState() {
	const motion = createMotionState();
	return {
		/** The season on the visitor's clock (or forced by `?season=`), null out of season. */
		get season(): Season | null {
			return season;
		},
		/** The visitor's switch: false once they turned the dressing off. */
		get on(): boolean {
			return preference !== "off";
		},
		/** True when motion is paused: the dressing then stays away, switch or not. */
		get motionPaused(): boolean {
			return motion.paused;
		},
		/** In season, switched on, and motion not paused. */
		get enabled(): boolean {
			return season !== null && preference !== "off" && !motion.paused;
		},
		set: setSeasonPreference,
		toggle: toggleSeasonPreference,
	};
}
