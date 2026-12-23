/**
 * Dev-only capture stage (`scripts/record-clips.mjs`): a registry component's
 * doc preview, the same demo the docs page shows, centred on a stage that
 * fills the viewport, so a recording at any size is all stage.
 *
 * Never prerendered and a 404 outside `vite dev`, so it cannot ship.
 * Server-rendered so that the gate in +page.server.ts answers the HTML
 * request; the demo itself only mounts in the browser.
 */

import { error } from "@sveltejs/kit";
import { dev } from "$app/environment";
import { getComponent } from "$lib/fancy-ui/registry.js";
import type { PageLoad } from "./$types";

export const prerender = false;

export const load: PageLoad = ({ params }) => {
	// `dev` follows the `development` export condition, which a dev server
	// started with `--mode test` drops; Vite's own flag still says "serve".
	if (!(dev || import.meta.env.DEV)) error(404, "Not found");
	const component = getComponent(params.slug);
	if (component?.status !== "done") error(404, "Not found");
	return { component: { slug: component.slug } };
};
