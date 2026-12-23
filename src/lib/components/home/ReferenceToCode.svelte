<script lang="ts">
	import ArrowRight from "@lucide/svelte/icons/arrow-right";
	import type { CollectionSummary } from "$lib/lab/catalog.js";
	import CollectionTile from "./CollectionTile.svelte";
	import ShowcaseSearch from "./ShowcaseSearch.svelte";

	let { collections, published }: { collections: CollectionSummary[]; published: number } =
		$props();
</script>

<section aria-labelledby="home-collections">
	<div class="intro" data-scroll="intro">
		<h2 id="home-collections"><span>From reference</span> <span>to <em>code.</em></span></h2>
		<p>
			Interface work we admire, credited to its authors, with notes on how it works and the closest
			component in your framework.
		</p>
		<ShowcaseSearch />
		<a href="/lab">View all {published} references <ArrowRight size={15} aria-hidden="true" /></a>
	</div>
	<ul>
		{#each collections as collection (collection.id)}
			<li data-scroll="collection"><CollectionTile {collection} /></li>
		{/each}
	</ul>
</section>

<style>
	section {
		display: grid;
		grid-template-columns: 1fr 1.15fr;
		gap: 6%;
		align-items: center;
		padding-block: 16px 12px;
	}
	h2 {
		font-weight: 490;
		font-size: clamp(40px, 5vw, 72px);
		perspective: 700px;
		letter-spacing: -0.05em;
		line-height: 1.12;
	}
	h2 span {
		display: block;
		transform-origin: 50% 100%;
		--rest: max(0, 1 - var(--enter, 1) * 1.65);
		transform: translateY(calc(24px * var(--rest))) rotateX(calc(-58deg * var(--rest)));
		opacity: calc(1 - 0.46 * var(--rest));
	}
	h2 span + span {
		--rest: clamp(0, (0.78 - var(--enter, 1)) * 1.7, 1);
	}
	em {
		font: italic 1.18em/0.85 var(--fx-font-serif);
		letter-spacing: -0.025em;
		padding-right: 0.12em;
		color: transparent;
		filter: var(--palette-filter);
		background: var(--spectrum);
		background-clip: text;
	}
	p {
		margin: 20px 0 22px;
		color: var(--fx-ink-2);
		letter-spacing: -0.012em;
		font-size: 16px;
		max-width: 390px;
	}
	a {
		display: inline-flex;
		gap: 8px;
		align-items: center;
		margin-top: 18px;
		font-size: 14px;
		font-weight: 470;
	}
	a:hover {
		color: #c9b9ff;
	}
	li + li {
		border-top: 1px solid var(--fx-hairline);
	}
	@media (max-width: 800px) {
		section {
			grid-template-columns: minmax(0, 1fr);
			gap: 24px;
			padding-block: 0;
		}
	}
</style>
