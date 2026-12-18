import { dev } from "$app/environment";
import { error } from "@sveltejs/kit";

// Client-only: the skin switcher and provider are interactive.
export const ssr = false;

// Internal design-system sheet: available in development, absent from the
// public build. With `ssr = false` this load only runs in the browser, so it
// covers client-side navigation; hooks.server.ts answers the HTTP request
// itself with a 404.
export const load = () => {
	if (!dev) error(404, "Not found");
};
