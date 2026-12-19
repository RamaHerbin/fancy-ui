/**
 * Server-side gate for the dev-only lab index. The route server-renders, so
 * this load answers the HTML request itself: outside dev the answer is a real
 * 404 and no experiment chunk is ever referenced by a shipped page.
 */

import { labGate } from "$lib/lab/guard.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = () => {
	labGate();
	return {};
};
