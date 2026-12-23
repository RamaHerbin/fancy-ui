import { describe, expect, it } from "vitest";
import {
	EMPTY_FILTERS,
	activeChips,
	applyFilters,
	clearFilters,
	facetCounts,
	hasActiveFilters,
	parseFilters,
	serializeFilters,
	toggleFacet,
	type Filters,
} from "./query.js";
import { STYLE_LABELS, type Reference } from "./types.js";
import { PUBLISHED } from "./catalog.js";
import { SEARCH_SUGGESTIONS } from "$lib/components/home/suggestions.js";

const base = (over: Partial<Reference> & Pick<Reference, "id" | "slug">): Reference =>
	({
		title: over.slug,
		summary: "",
		creator: "Author",
		sourceUrl: "https://example.com",
		addedAt: "2026-09-26",
		verifiedAt: "2026-09-26",
		status: "published",
		interactionTags: ["hover"],
		styleTags: ["liquid"],
		approachTags: ["css"],
		tint: "#ffffff",
		codeAvailability: "open-source",
		analysis: { why: "", whenToUse: "", watch: "", clues: ["radial-gradient at pointer"] },
		components: [{ slug: "card-spotlight", note: "close" }],
		...over,
	}) as Reference;

const entries: Reference[] = [
	base({ id: "a", slug: "a", curatedRank: 2, addedAt: "2026-09-01" }),
	base({
		id: "b",
		slug: "b",
		curatedRank: 1,
		addedAt: "2026-08-01",
		styleTags: ["glass"],
		interactionTags: ["press", "hover"],
	}),
	base({
		id: "c",
		slug: "c",
		creator: "Someone",
		product: "Product X",
		addedAt: "2026-09-30",
		styleTags: ["liquid", "glass"],
		interactionTags: ["drag"],
		codeAvailability: "unknown",
		approachTags: ["webgl"],
		collections: ["light-and-material"],
		components: [{ slug: "pulse-beam", note: "close" }],
	}),
];

describe("parseFilters / serializeFilters", () => {
	it("round-trips a full state in canonical order", () => {
		const filters: Filters = {
			q: "foil",
			interaction: ["press", "hover"],
			style: ["glass"],
			approach: ["css"],
			collection: "light-and-material",
			sort: "latest",
		};
		const query = serializeFilters(filters);
		expect(query).toBe(
			"?q=foil&interaction=hover%2Cpress&style=glass&approach=css&collection=light-and-material&sort=latest"
		);
		expect(parseFilters(new URLSearchParams(query))).toEqual({
			...filters,
			interaction: ["hover", "press"],
		});
	});

	it("omits defaults and serialises an empty state to an empty string", () => {
		expect(serializeFilters({ ...EMPTY_FILTERS })).toBe("");
		expect(serializeFilters({ ...EMPTY_FILTERS, sort: "curated" })).toBe("");
	});

	it("drops unknown keys and values without throwing", () => {
		const parsed = parseFilters(
			new URLSearchParams(
				"?style=liquid,neon,,glass&origin=fancyui&sort=random&collection=nope&foo=1"
			)
		);
		expect(parsed.style).toEqual(["glass", "liquid"]);
		expect(parsed).not.toHaveProperty("origin");
		expect(parsed.sort).toBe("curated");
		expect(parsed.collection).toBeNull();
	});

	it("dedupes and sorts facet values", () => {
		expect(parseFilters(new URLSearchParams("?interaction=press,hover,press")).interaction).toEqual(
			["hover", "press"]
		);
	});

	it("trims and caps the query", () => {
		expect(parseFilters(new URLSearchParams(`?q=${"x".repeat(100)}`)).q).toHaveLength(80);
		expect(parseFilters(new URLSearchParams("?q=%20%20hi%20")).q).toBe("hi");
	});
});

describe("toggleFacet / clearFilters / activeChips", () => {
	it("toggles a value on and off, keeping values sorted", () => {
		let f = toggleFacet({ ...EMPTY_FILTERS }, "style", "liquid");
		f = toggleFacet(f, "style", "glass");
		expect(f.style).toEqual(["glass", "liquid"]);
		expect(toggleFacet(f, "style", "liquid").style).toEqual(["glass"]);
	});

	it("clear keeps the sort but drops everything else", () => {
		const f: Filters = { ...EMPTY_FILTERS, q: "x", style: ["liquid"], sort: "latest" };
		expect(hasActiveFilters(f)).toBe(true);
		const cleared = clearFilters(f);
		expect(hasActiveFilters(cleared)).toBe(false);
		expect(cleared.sort).toBe("latest");
	});

	it("lists one chip per active value, query first", () => {
		const f: Filters = {
			...EMPTY_FILTERS,
			q: "x",
			style: ["liquid"],
			interaction: ["press"],
			collection: "tools",
		};
		expect(activeChips(f)).toEqual([
			{ facet: "q", value: "x" },
			{ facet: "interaction", value: "press" },
			{ facet: "style", value: "liquid" },
			{ facet: "collection", value: "tools" },
		]);
	});
});

describe("applyFilters", () => {
	it("ORs inside a facet and ANDs across facets", () => {
		const liquidOrGlass = applyFilters(entries, { ...EMPTY_FILTERS, style: ["liquid", "glass"] });
		expect(liquidOrGlass.map((e) => e.id)).toEqual(["b", "a", "c"]);
		const glassAndDrag = applyFilters(entries, {
			...EMPTY_FILTERS,
			style: ["glass"],
			interaction: ["drag"],
		});
		expect(glassAndDrag.map((e) => e.id)).toEqual(["c"]);
	});

	it("searches title, creator, product, tags, clues and component slugs", () => {
		expect(applyFilters(entries, { ...EMPTY_FILTERS, q: "product x" }).map((e) => e.id)).toEqual([
			"c",
		]);
		expect(applyFilters(entries, { ...EMPTY_FILTERS, q: "pulse-beam" }).map((e) => e.id)).toEqual([
			"c",
		]);
		expect(applyFilters(entries, { ...EMPTY_FILTERS, q: "radial" })).toHaveLength(3);
		expect(applyFilters(entries, { ...EMPTY_FILTERS, q: "zzz" })).toHaveLength(0);
	});

	it("matches every content word of a described query, in any order", () => {
		expect(applyFilters(entries, { ...EMPTY_FILTERS, q: "beam pulse" }).map((e) => e.id)).toEqual([
			"c",
		]);
		expect(
			applyFilters(entries, { ...EMPTY_FILTERS, q: "A gradient at the pointers" })
		).toHaveLength(3);
		expect(applyFilters(entries, { ...EMPTY_FILTERS, q: "radial zzz" })).toHaveLength(0);
	});

	it("gives every home search suggestion at least one published reference", () => {
		for (const q of SEARCH_SUGGESTIONS) {
			expect(applyFilters(PUBLISHED, { ...EMPTY_FILTERS, q }).length, q).toBeGreaterThan(0);
		}
	});

	it("filters by the way we would build it", () => {
		expect(
			applyFilters(entries, { ...EMPTY_FILTERS, approach: ["webgl"] }).map((e) => e.id)
		).toEqual(["c"]);
	});

	it("sorts curated by rank then date, latest by date", () => {
		expect(applyFilters(entries, { ...EMPTY_FILTERS }).map((e) => e.id)).toEqual(["b", "a", "c"]);
		expect(applyFilters(entries, { ...EMPTY_FILTERS, sort: "latest" }).map((e) => e.id)).toEqual([
			"c",
			"a",
			"b",
		]);
	});

	it("is deterministic", () => {
		const f: Filters = { ...EMPTY_FILTERS, q: "a" };
		expect(applyFilters(entries, f)).toEqual(applyFilters(entries, f));
	});
});

describe("facetCounts", () => {
	it("counts values over the catalog and drops empty ones", () => {
		expect(facetCounts(entries, "style", STYLE_LABELS)).toEqual([
			{ value: "liquid", label: "Liquid", count: 2 },
			{ value: "glass", label: "Glass", count: 2 },
		]);
		expect(facetCounts(entries, "approach", {}).map((c) => c.value)).toEqual(["css", "webgl"]);
	});
});
