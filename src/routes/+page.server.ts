import { collections, PUBLISHED } from "$lib/lab/catalog.js";
import { frameworksForAll } from "$lib/server/variants.js";
import { COMPONENT_COUNT } from "$lib/site.js";
import type { PageServerLoad } from "./$types";

// The library components on show; PreviewCard holds a working example of each.
const previews = [
	"gradient-button",
	"liquid-glass",
	"animated-beam",
	"text-roll",
	"flip-card",
	"pulse-beam",
];

export const load: PageServerLoad = () => ({
	featured: previews.map((slug) => ({ slug })),
	collections: collections(),
	frameworks: frameworksForAll(previews),
	stats: {
		components: COMPONENT_COUNT,
		published: PUBLISHED.length,
	},
});
