/**
 * The Lab catalog: every entry file under `./entries/`, collected once, with
 * the one place that decides what is public. Listings, counts, the sitemap,
 * prerender entries and briefs all read `PUBLISHED`; drafts and archived
 * entries exist only for the editor and the bookmark store.
 */

import { sortEntries } from "./query.js";
import { COLLECTIONS, type Collection, type Reference } from "./types.js";

const modules = import.meta.glob("./entries/*.ts", { eager: true }) as Record<
	string,
	{ default?: Reference }
>;

/** Every entry, in file-name order. Drafts included. */
export const ENTRIES: readonly Reference[] = Object.keys(modules)
	.sort()
	.map((path) => {
		const entry = modules[path].default;
		if (!entry) throw new Error(`Lab entry ${path} has no default export`);
		return entry;
	});

/** Published entries, in curated order. */
export const PUBLISHED: readonly Reference[] = sortEntries(
	ENTRIES.filter((entry) => entry.status === "published"),
	"curated"
);

const bySlug = new Map(PUBLISHED.map((entry) => [entry.slug, entry]));

/** Undefined for drafts and archived entries: the detail route 404s on it. */
export function getPublished(slug: string): Reference | undefined {
	return bySlug.get(slug);
}

export function publishedSlugs(): string[] {
	return PUBLISHED.map((entry) => entry.slug);
}

/** Ids of every entry (any status): the saved store prunes against this, not against PUBLISHED. */
export const KNOWN_IDS: ReadonlySet<string> = new Set(ENTRIES.map((entry) => entry.id));

/** The references before and after one in curated order; undefined at the ends. */
export function neighbours(slug: string): { previous?: Reference; next?: Reference } {
	const index = PUBLISHED.findIndex((entry) => entry.slug === slug);
	if (index < 0) return {};
	return { previous: PUBLISHED[index - 1], next: PUBLISHED[index + 1] };
}

export interface CollectionSummary {
	id: Collection;
	count: number;
	/** Up to three published entries, curated order, for the homepage tiles. */
	sample: Pick<Reference, "slug" | "tint" | "interactionTags">[];
}

/** Collections that have at least one published entry, in canonical order. */
export function collections(entries: readonly Reference[] = PUBLISHED): CollectionSummary[] {
	return COLLECTIONS.map((id) => {
		const members = entries.filter((entry) => entry.collections?.includes(id));
		return {
			id,
			count: members.length,
			sample: members
				.slice(0, 3)
				.map(({ slug, tint, interactionTags }) => ({ slug, tint, interactionTags })),
		};
	}).filter((summary) => summary.count > 0);
}
