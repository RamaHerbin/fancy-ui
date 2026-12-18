/**
 * Dev-only listening bench for the sound themes: every cue of the default
 * theme next to the round one, with knobs on the round recipe, a theme
 * literal to copy and a WAV export. Never prerendered and a 404 outside
 * `vite dev`, so it cannot ship.
 */

import { error } from "@sveltejs/kit";
import { dev } from "$app/environment";
import type { PageLoad } from "./$types";

export const prerender = false;

export const load: PageLoad = () => {
	if (!(dev || import.meta.env.DEV)) error(404, "Not found");
	return {};
};
