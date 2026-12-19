import { collections, getPublished, PUBLISHED } from "$lib/inspiration/catalog.js";
import { frameworksForAll } from "$lib/server/variants.js";
import { COMPONENT_COUNT } from "$lib/site.js";
import type { PageServerLoad } from "./$types";

// A working example for each of these references lives in PreviewCard.
// The selection is local to the landing page, independent of gallery rank.
const previews = [
	"gradient-button",
	"liquid-glass",
	"animated-beam",
	"text-roll",
	"flip-card",
	"pulse-beam",
];

export const load: PageServerLoad = () => {
	const featured = previews.map(getPublished).filter((entry) => entry !== undefined);
	return {
		featured,
		collections: collections(),
		frameworks: frameworksForAll(previews),
		stats: {
			components: COMPONENT_COUNT,
			published: PUBLISHED.length,
		},
	};
};
