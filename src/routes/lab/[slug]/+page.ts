/**
 * One experiment on a full-viewport stage, prerendered per experiment. The
 * `_sample-*` folders exist only under `vite dev` (see the registry), so a
 * production build has no page for them. Query string, read after mount:
 * `bare=1` hides all chrome, `rm=1|0` forces reduced motion, `stage=dark|light`
 * picks the surface, and any declared control key sets that control.
 */

import { error } from "@sveltejs/kit";
import { lab } from "$lib/lab/registry.js";
import type { EntryGenerator, PageLoad } from "./$types";

export const prerender = true;

export const entries: EntryGenerator = () =>
	lab.entries.filter((e) => !e.sample).map((e) => ({ slug: e.meta.slug }));

export const load: PageLoad = ({ params }) => {
	const entry = lab.get(params.slug);
	if (!entry) error(404, "Not found");
	const { prev, next } = lab.neighbours(params.slug)!;
	return { entry, prev: prev.meta, next: next.meta };
};
