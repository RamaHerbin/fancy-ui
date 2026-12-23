<!--
	/lab — the gallery. Prerendered unfiltered; the filters live in the
	URL and apply after mount (`ready`), so a deep link like ?style=glass works
	on a static host and the server never reads search params.

	Navigation: facet and sort changes push a history entry; typing pushes one
	for the first committed query and replaces it while the visitor keeps
	typing. The search field is re-synced from the URL only when the URL
	changed under it (Back/Forward, first load), never while typing.
-->
<script lang="ts">
	import "$lib/components/site/site.css";
	import { onMount, tick } from "svelte";
	import { page } from "$app/state";
	import { beforeNavigate, goto } from "$app/navigation";
	import SiteFonts from "$lib/components/site/SiteFonts.svelte";
	import CommandSearch from "$lib/components/docs/CommandSearch.svelte";
	import Seo from "$lib/components/Seo.svelte";
	import { SiteFooter, SiteHeader } from "$lib/components/site/index.js";
	import { Button } from "$lib/fancy-ui/button/index.js";
	import ActiveFilters from "$lib/components/lab/ActiveFilters.svelte";
	import CardGrid from "$lib/components/lab/CardGrid.svelte";
	import EmptyState from "$lib/components/lab/EmptyState.svelte";
	import GalleryToolbar from "$lib/components/lab/GalleryToolbar.svelte";
	import { FACET_LABELS, FACET_TITLES } from "$lib/components/lab/labels.js";
	import { KNOWN_IDS, PUBLISHED } from "$lib/lab/catalog.js";
	import {
		EMPTY_FILTERS,
		FACETS,
		activeChips,
		applyFilters,
		clearFilters,
		facetCounts,
		parseFilters,
		serializeFilters,
		toggleFacet,
		type Facet,
		type Filters,
	} from "$lib/lab/query.js";
	import type { Reference, Sort } from "$lib/lab/types.js";
	import { createSavedState } from "$lib/stores/saved.svelte.js";

	const PAGE_SIZE = 24;
	const SEARCH_DEBOUNCE_MS = 200;

	let ready = $state(false);
	onMount(() => (ready = true));

	const entries = PUBLISHED;

	const filters = $derived<Filters>(ready ? parseFilters(page.url.searchParams) : EMPTY_FILTERS);
	const results = $derived(applyFilters(entries, filters));
	const total = entries.length;

	const groups = $derived(
		FACETS.map((facet) => ({
			facet,
			title: FACET_TITLES[facet],
			counts: facetCounts(entries, facet, FACET_LABELS[facet]),
		})).filter((group) => group.counts.length >= 2)
	);

	// "Load more", reset whenever the filters change.
	let limit = $state(PAGE_SIZE);
	const filterKey = $derived(serializeFilters(filters));
	$effect(() => {
		void filterKey;
		limit = PAGE_SIZE;
	});
	const visible = $derived(results.slice(0, limit));

	const saved = createSavedState(KNOWN_IDS);
	const isSaved = (id: string) => ready && saved.list.includes(id);
	const toggleSaved = (entry: Reference) => saved.toggleSaved(entry.id);

	let searchOpen = $state(false);

	// ─── URL writes ─────────────────────────────────────────────────────────
	let query = $state("");
	let searchTimer: ReturnType<typeof setTimeout> | undefined;
	/** The `q` this page last put in the URL; any other value came from outside. */
	let lastWrittenQ: string | null = null;

	const normalizeQ = (q: string) => q.trim().slice(0, 80);

	function cancelSearch() {
		clearTimeout(searchTimer);
		searchTimer = undefined;
	}

	/** Every write carries the field's current text, so a pending search never lands as a second entry. */
	function navigate(next: Filters, replaceState = false): Promise<void> {
		cancelSearch();
		const target = { ...next, q: normalizeQ(next.q) };
		const search = serializeFilters(target);
		if (search === serializeFilters(filters)) return Promise.resolve();
		lastWrittenQ = target.q;
		return goto(`/lab${search}`, { replaceState, keepFocus: true, noScroll: true });
	}

	function commitQuery() {
		// One history entry per search: the first committed query pushes, the
		// keystrokes after it refine that same entry.
		navigate({ ...filters, q: query }, filters.q !== "");
	}

	function onQueryInput() {
		clearTimeout(searchTimer);
		searchTimer = setTimeout(commitQuery, SEARCH_DEBOUNCE_MS);
	}

	$effect(() => cancelSearch);

	// Leaving (a card, the header, Back): a search still pending must not
	// pull the visitor back to the gallery.
	beforeNavigate(cancelSearch);

	// The URL changed under the field (Back/Forward, the home search, the
	// header link): show its query. Our own writes are skipped, so typing is
	// never overwritten.
	$effect(() => {
		if (!ready) return;
		const q = filters.q;
		if (q === lastWrittenQ) return;
		lastWrittenQ = q;
		query = q;
	});

	function onToggle(facet: Facet, value: string) {
		return navigate({ ...toggleFacet(filters, facet, value as never), q: query });
	}

	function onSort(sort: Sort) {
		navigate({ ...filters, sort, q: query });
	}

	// Removing a chip unmounts the button that had focus: hand focus to the
	// chip that took its place (or the one before it), else the search field.
	async function refocusAfter(done: Promise<void>, index: number) {
		await done;
		await tick();
		const chips = document.querySelectorAll<HTMLElement>('.gt [aria-label="Active filters"] .chip');
		const target =
			chips[Math.min(index, chips.length - 1)] ??
			document.querySelector<HTMLElement>(".gt .search input");
		target?.focus();
	}

	function onRemove(chip: ReturnType<typeof activeChips>[number]) {
		const index = activeChips(filters).findIndex(
			(other) => other.facet === chip.facet && other.value === chip.value
		);
		let done: Promise<void>;
		if (chip.facet === "q") {
			query = "";
			done = navigate({ ...filters, q: "" });
		} else if (chip.facet === "collection") {
			done = navigate({ ...filters, collection: null, q: query });
		} else {
			done = onToggle(chip.facet, chip.value);
		}
		void refocusAfter(done, Math.max(index, 0));
	}

	function onClear() {
		query = "";
		void refocusAfter(navigate(clearFilters(filters)), 0);
	}
</script>

<Seo
	title="Lab — interface work we admire, with its authors | FancyUI"
	description="A curated gallery of interactions published by other designers and developers. Each one links to its author and the original, with notes on why it works."
	path="/lab"
/>
<SiteFonts />

<div class="fx-root dark page">
	<SiteHeader current="lab" onSearchClick={() => (searchOpen = true)} />

	<main data-ready={ready || undefined}>
		<header class="head">
			<!-- A still wash of light behind the title; nothing here moves. -->
			<div class="ambient" aria-hidden="true"></div>
			<h1>Lab</h1>
			<p class="lede">
				Interface work by other people that we admire. Every piece belongs to its author and links
				to the original; the notes are ours.
			</p>
		</header>

		<GalleryToolbar
			{filters}
			bind:query
			{groups}
			{total}
			shown={results.length}
			{onQueryInput}
			onQuerySubmit={commitQuery}
			{onToggle}
			{onSort}
			{onRemove}
			{onClear}
		/>

		<section class="results" aria-label="References">
			{#if results.length === 0}
				<EmptyState
					title="Nothing matches these filters"
					body="Remove a filter or try a broader word."
				>
					<ActiveFilters {filters} {onRemove} {onClear} />
				</EmptyState>
			{:else}
				<CardGrid
					entries={visible}
					{isSaved}
					onToggleSaved={toggleSaved}
					rhythm
					label="References"
				/>
				{#if results.length > limit}
					<div class="more">
						<Button variant="outline" onclick={() => (limit += PAGE_SIZE)}>
							Load more <span class="fx-mono more-count">{results.length - limit}</span>
						</Button>
					</div>
				{/if}
			{/if}
		</section>
	</main>

	<SiteFooter />
</div>

<CommandSearch bind:open={searchOpen} />

<style>
	.page {
		min-height: 100vh;
		overflow-x: clip;
	}

	main {
		max-width: 1440px;
		margin: 0 auto;
		padding: 0 40px 96px;
	}

	.head {
		position: relative;
		padding: 64px 0 36px;
	}

	.ambient {
		position: absolute;
		top: -140px;
		left: -12%;
		width: min(1000px, 124%);
		height: 460px;
		background:
			radial-gradient(
				40% 55% at 24% 45%,
				color-mix(in oklab, var(--g-violet) 24%, transparent),
				transparent 70%
			),
			radial-gradient(
				35% 45% at 52% 38%,
				color-mix(in oklab, var(--g-cyan) 13%, transparent),
				transparent 70%
			),
			radial-gradient(30% 40% at 12% 34%, rgb(242 241 236 / 0.07), transparent 70%);
		filter: blur(20px);
		pointer-events: none;
	}

	h1 {
		position: relative;
		font-size: 88px;
		line-height: 0.92;
		font-weight: 650;
		letter-spacing: -0.055em;
		text-shadow: 0 0 44px rgb(242 241 236 / 0.22);
	}

	.lede {
		position: relative;
		max-width: 52ch;
		margin-top: 22px;
		font-size: 17px;
		line-height: 1.5;
		color: var(--fx-ink-2);
		text-wrap: pretty;
	}

	.results {
		margin-top: 16px;
	}

	.more {
		display: flex;
		justify-content: center;
		margin-top: 40px;
	}

	.more-count {
		font-size: 11px;
		color: var(--fx-ink-3);
	}

	@media (max-width: 700px) {
		main {
			padding: 0 16px 64px;
		}
		.head {
			padding: 36px 0 28px;
		}
		h1 {
			font-size: 60px;
		}
		.lede {
			font-size: 15.5px;
		}
	}
</style>
