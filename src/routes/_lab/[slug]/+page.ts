/**
 * Dev-only lab stage: one experiment on a full-viewport stage. Never
 * prerendered; a 404 outside `vite dev` (see +page.server.ts). Query string:
 * `bare=1` hides all chrome, `rm=1|0` forces reduced motion, `stage=dark|light`
 * picks the surface, and any declared control key sets that control.
 */

import { error } from "@sveltejs/kit";
import { labGate } from "$lib/lab/guard.js";
import { lab } from "$lib/lab/registry.js";
import type { PageLoad } from "./$types";

export const prerender = false;

export const load: PageLoad = ({ params }) => {
	labGate();
	const entry = lab.get(params.slug);
	if (!entry) error(404, "Not found");
	const { prev, next } = lab.neighbours(params.slug)!;
	return { entry, prev: prev.meta, next: next.meta };
};
