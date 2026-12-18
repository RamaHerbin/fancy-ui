/**
 * Dev-only capture stage, in two shapes:
 *
 * - an Inspiration entry (`scripts/build-inspiration-media.mjs`): the entry's
 *   live demo alone in a card-sized 16:10 box (400×250 CSS px, shot at
 *   1.8x → 720×450);
 * - a registry component (`scripts/record-clips.mjs`): the component's doc
 *   preview, the same demo the docs page shows, centred on a stage that fills
 *   the viewport, so a recording at any size is all stage.
 *
 * A name can be both. The Inspiration shape is the default; the recorder asks
 * for the component with `?stage=component`. Never prerendered and a 404
 * outside `vite dev`, so it cannot ship. Server-rendered so that the gate in
 * +page.server.ts answers the HTML request; the demo itself only mounts in
 * the browser.
 */

import { error } from "@sveltejs/kit";
import { dev } from "$app/environment";
import { getEntry, isFancyUI } from "$lib/inspiration/catalog.js";
import { getComponent } from "$lib/fancy-ui/registry.js";
import type { PageLoad } from "./$types";

export const prerender = false;

export const load: PageLoad = ({ params, url }) => {
	// `dev` follows the `development` export condition, which a dev server
	// started with `--mode test` drops; Vite's own flag still says "serve".
	if (!(dev || import.meta.env.DEV)) error(404, "Not found");
	if (url.searchParams.get("stage") !== "component") {
		const entry = getEntry(params.slug);
		if (entry && isFancyUI(entry)) return { entry, component: null };
	}
	const component = getComponent(params.slug);
	if (component?.status === "done") return { entry: null, component: { slug: component.slug } };
	error(404, "Not found");
};
