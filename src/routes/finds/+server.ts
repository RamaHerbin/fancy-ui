import { redirect } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

// The gallery's oldest address. Not prerendered, for a real 301 everywhere
// (see /inspiration).
export const prerender = false;

export const GET: RequestHandler = () => {
	redirect(301, "/lab");
};
