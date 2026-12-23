/** Display helpers shared by the card, the detail page and the gallery toolbar. */

import type { Facet } from "$lib/lab/query.js";
import {
	APPROACH_LABELS,
	INTERACTION_LABELS,
	STYLE_LABELS,
	type Reference,
} from "$lib/lab/types.js";

export const FACET_LABELS: Record<Facet, Record<string, string>> = {
	interaction: INTERACTION_LABELS,
	style: STYLE_LABELS,
	approach: APPROACH_LABELS,
};

export const FACET_TITLES: Record<Facet | "q" | "collection", string> = {
	q: "Search",
	interaction: "Interaction",
	style: "Style",
	approach: "Buildable in",
	collection: "Collection",
};

/** "Creator", or "Creator · Product" when the two differ. */
export function byline(entry: Pick<Reference, "creator" | "product">): string {
	return [...new Set([entry.creator, entry.product].filter(Boolean))].join(" · ");
}

/** The styles, then the first way to build it: the small line under a card. */
export function cardTags(entry: Pick<Reference, "styleTags" | "approachTags">): string[] {
	const approach = entry.approachTags[0];
	return [
		...entry.styleTags.slice(0, 2).map((tag) => STYLE_LABELS[tag]),
		...(approach ? [APPROACH_LABELS[approach]] : []),
	];
}
