/**
 * The lab is a dev-only surface, gated exactly like `_capture`: the routes
 * server-render, so their server load answers the HTML request itself and a
 * production build replies with a real 404 before any experiment ships.
 */

import { error } from "@sveltejs/kit";
import { dev } from "$app/environment";

/**
 * Throws SvelteKit's 404 unless running under `vite dev`. `dev` follows the
 * `development` export condition, which a dev server started with
 * `--mode test` drops; Vite's own flag still says "serve".
 */
export function labGate(isDev: boolean = dev || import.meta.env.DEV): void {
	if (!isDev) error(404, "Not found");
}
