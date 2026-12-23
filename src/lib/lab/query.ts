/**
 * Gallery state ↔ URL. Pure functions, no SvelteKit imports, so the page can
 * stay prerendered and the tests need no browser.
 *
 * Semantics: OR inside a facet (`?style=glass,liquid` = glass or liquid), AND
 * across facets, substring search on `q`. Serialisation is canonical (fixed
 * key order, sorted values, defaults omitted) so two visitors who pick the
 * same filters share the same URL.
 */

import {
	APPROACHES,
	COLLECTIONS,
	INTERACTIONS,
	SORTS,
	STYLES,
	type Approach,
	type Collection,
	type Interaction,
	type Reference,
	type Sort,
	type Style,
} from "./types.js";

export interface Filters {
	q: string;
	interaction: Interaction[];
	style: Style[];
	approach: Approach[];
	collection: Collection | null;
	sort: Sort;
}

/** The multi-value facets, in the order they are serialised. */
export const FACETS = ["interaction", "style", "approach"] as const;
export type Facet = (typeof FACETS)[number];

const FACET_VALUES: Record<Facet, readonly string[]> = {
	interaction: INTERACTIONS,
	style: STYLES,
	approach: APPROACHES,
};

/** URL parameter names, in canonical order. */
const KEYS = ["q", ...FACETS, "collection", "sort"] as const;

export const EMPTY_FILTERS: Readonly<Filters> = Object.freeze({
	q: "",
	interaction: [],
	style: [],
	approach: [],
	collection: null,
	sort: "curated",
});

function parseList(facet: Facet, raw: string | null): string[] {
	if (!raw) return [];
	const allowed = FACET_VALUES[facet];
	const seen = new Set<string>();
	for (const part of raw.split(",")) {
		const value = part.trim();
		if (value && allowed.includes(value)) seen.add(value);
	}
	return [...seen].sort();
}

/** Reads a URL; unknown keys and values are ignored, never thrown on. */
export function parseFilters(params: URLSearchParams): Filters {
	const collection = params.get("collection");
	const sort = params.get("sort");
	return {
		q: (params.get("q") ?? "").trim().slice(0, 80),
		interaction: parseList("interaction", params.get("interaction")) as Interaction[],
		style: parseList("style", params.get("style")) as Style[],
		approach: parseList("approach", params.get("approach")) as Approach[],
		collection:
			collection && (COLLECTIONS as readonly string[]).includes(collection)
				? (collection as Collection)
				: null,
		sort: sort && (SORTS as readonly string[]).includes(sort) ? (sort as Sort) : "curated",
	};
}

/** Writes the query string (including the leading `?`), or "" when nothing is set. */
export function serializeFilters(filters: Filters): string {
	const params = new URLSearchParams();
	for (const key of KEYS) {
		if (key === "q") {
			const q = filters.q.trim();
			if (q) params.set("q", q);
		} else if (key === "collection") {
			if (filters.collection) params.set("collection", filters.collection);
		} else if (key === "sort") {
			if (filters.sort !== "curated") params.set("sort", filters.sort);
		} else {
			const values = [...filters[key]].sort();
			if (values.length) params.set(key, values.join(","));
		}
	}
	const out = params.toString();
	return out ? `?${out}` : "";
}

/** Adds or removes one facet value. */
export function toggleFacet<F extends Facet>(
	filters: Filters,
	facet: F,
	value: Filters[F][number]
): Filters {
	const current = filters[facet] as string[];
	const next = current.includes(value)
		? current.filter((entry) => entry !== value)
		: [...current, value].sort();
	return { ...filters, [facet]: next };
}

export function clearFilters(filters: Filters): Filters {
	// Sort is a view preference, not a filter: a reset keeps it.
	return { ...EMPTY_FILTERS, sort: filters.sort };
}

export function hasActiveFilters(filters: Filters): boolean {
	return (
		filters.q.trim() !== "" ||
		filters.collection !== null ||
		FACETS.some((facet) => filters[facet].length > 0)
	);
}

/** One chip per active value, in facet order — what the "active filters" row renders. */
export function activeChips(
	filters: Filters
): { facet: Facet | "q" | "collection"; value: string }[] {
	const chips: { facet: Facet | "q" | "collection"; value: string }[] = [];
	if (filters.q.trim()) chips.push({ facet: "q", value: filters.q.trim() });
	for (const facet of FACETS) for (const value of filters[facet]) chips.push({ facet, value });
	if (filters.collection) chips.push({ facet: "collection", value: filters.collection });
	return chips;
}

// ─── Matching ──────────────────────────────────────────────────────────────

function haystack(entry: Reference): string {
	return [
		entry.title,
		entry.summary,
		entry.creator,
		entry.handle ?? "",
		entry.product ?? "",
		...entry.interactionTags,
		...entry.styleTags,
		...entry.approachTags,
		...entry.analysis.clues,
		...entry.components.map((link) => link.slug),
	]
		.join(" ")
		.toLowerCase()
		.replace(/[-_]/g, " ");
}

/** Filler words a described interaction carries ("a card that tilts toward…"). */
const STOP_WORDS = new Set(
	"a an and as at by for from in into is it its of on or that the this to toward towards when with".split(
		" "
	)
);

/**
 * The query as search terms: lower-cased words, filler dropped, a light
 * plural / -ing strip, so a sentence matches when every content word does.
 */
export function searchTerms(q: string): string[] {
	return q
		.toLowerCase()
		.split(/[^\p{L}\p{N}]+/u)
		.filter((word) => word && !STOP_WORDS.has(word))
		.map((word) =>
			word.replace(/(?:ing|es|s)$/, (end) => (word.length - end.length >= 3 ? "" : end))
		);
}

function facetValues(entry: Reference, facet: Facet): readonly string[] {
	if (facet === "interaction") return entry.interactionTags;
	if (facet === "style") return entry.styleTags;
	return entry.approachTags;
}

function matchesFacet(values: readonly string[], have: readonly string[]): boolean {
	return values.length === 0 || values.some((value) => have.includes(value));
}

export function matches(entry: Reference, filters: Filters): boolean {
	const terms = searchTerms(filters.q);
	if (terms.length) {
		const hay = haystack(entry);
		if (!terms.every((term) => hay.includes(term))) return false;
	}
	if (!FACETS.every((facet) => matchesFacet(filters[facet], facetValues(entry, facet)))) {
		return false;
	}
	return !filters.collection || (entry.collections ?? []).includes(filters.collection);
}

/** Curated: ranked first (ascending), then newest; ties keep catalog order. Latest: newest first. */
export function sortEntries(entries: readonly Reference[], sort: Sort): Reference[] {
	const items = [...entries];
	if (sort === "latest") {
		return items.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
	}
	return items.sort((a, b) => {
		const ra = a.curatedRank ?? Number.POSITIVE_INFINITY;
		const rb = b.curatedRank ?? Number.POSITIVE_INFINITY;
		if (ra !== rb) return ra - rb;
		return b.addedAt.localeCompare(a.addedAt);
	});
}

/** The one function the gallery's `$derived` calls. Deterministic. */
export function applyFilters(entries: readonly Reference[], filters: Filters): Reference[] {
	return sortEntries(
		entries.filter((entry) => matches(entry, filters)),
		filters.sort
	);
}

export interface FacetCount {
	value: string;
	label: string;
	count: number;
}

/**
 * Counts per facet value over the given entries (usually the published set,
 * so the chips reflect the catalog, not the current result). Zero-count
 * values are dropped: the gallery only offers filters that lead somewhere.
 */
export function facetCounts(
	entries: readonly Reference[],
	facet: Facet,
	labels: Record<string, string>
): FacetCount[] {
	const counts = new Map<string, number>();
	for (const entry of entries) {
		for (const value of facetValues(entry, facet)) counts.set(value, (counts.get(value) ?? 0) + 1);
	}
	return FACET_VALUES[facet]
		.filter((value) => counts.has(value))
		.map((value) => ({ value, label: labels[value] ?? value, count: counts.get(value)! }));
}
