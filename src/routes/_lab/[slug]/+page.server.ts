/**
 * Server-side gate for the dev-only lab stage. The route server-renders, so
 * this load answers the HTML request itself: outside dev the answer is a real
 * 404 and the page module, which carries the experiment loader, never ships.
 */

import { error } from "@sveltejs/kit";
import { labGate } from "$lib/lab/guard.js";
import { lab } from "$lib/lab/registry.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params }) => {
	labGate();
	if (!lab.get(params.slug)) error(404, "Not found");
	return {};
};
