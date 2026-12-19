/** Dev-only lab index. Never prerendered; a 404 outside `vite dev` (see +page.server.ts). */

import { labGate } from "$lib/lab/guard.js";
import type { PageLoad } from "./$types";

export const prerender = false;

export const load: PageLoad = () => {
	labGate();
	return {};
};
