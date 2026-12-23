import { redirect } from "@sveltejs/kit";
import { legacyTarget } from "$lib/lab/legacy.js";
import type { RequestHandler } from "./$types";

// The gallery moved to /lab. Not prerendered: on the self-hosted build a
// prerendered redirect is a 200 page with a meta refresh, and it would drop
// the query string.
export const prerender = false;

export const GET: RequestHandler = ({ params, url }) => {
	redirect(301, legacyTarget(params.path, url.search));
};
