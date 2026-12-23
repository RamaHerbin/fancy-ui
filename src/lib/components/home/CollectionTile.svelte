<!--
	CollectionTile — one editorial collection: a short stack of its drawn tiles,
	the title, the blurb and how many references it holds. The whole tile is
	a single link into the gallery, pre-filtered.
-->
<script lang="ts">
	import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
	import LabSurface from "$lib/components/lab/LabSurface.svelte";
	import type { CollectionSummary } from "$lib/lab/catalog.js";
	import { COLLECTION_META } from "$lib/lab/types.js";

	interface Props {
		collection: CollectionSummary;
	}

	let { collection }: Props = $props();

	const meta = $derived(COLLECTION_META[collection.id]);
</script>

<a href="/lab?collection={collection.id}" class="tile">
	<span class="stack" aria-hidden="true">
		{#each collection.sample as entry, i (entry.slug)}
			<span class="tile-face" style:--i={i} style:--tint={entry.tint}><LabSurface {entry} /></span>
		{/each}
	</span>
	<span class="text">
		<span class="title">{meta.title}</span>
		<span class="blurb">{meta.blurb}</span>
	</span>
	<span class="count fx-mono">{collection.count}<span class="sr-only"> references</span></span>
	<ArrowUpRight size={17} strokeWidth={1.6} aria-hidden="true" />
</a>

<style>
	.tile {
		--rest: max(0, 1 - var(--enter, 1) * 1.15);
		--slide: calc(var(--rest) * var(--rest));
		transform: translateX(calc(min(4vw, 38px) * var(--slide)));
		display: flex;
		align-items: center;
		min-height: 104px;
		gap: 18px;
		color: var(--fx-ink-3);
	}
	.tile:focus-visible {
		--slide: 0;
	}
	.stack {
		opacity: calc(1 - 0.54 * var(--slide));
		flex: none;
		position: relative;
		width: 90px;
		height: 58px;
	}
	.tile-face {
		position: absolute;
		left: 8px;
		top: 5px;
		width: 74px;
		height: 48px;
		border-radius: 6px;
		overflow: hidden;
		box-shadow:
			0 0 0 1px var(--fx-hairline-strong),
			0 7px 12px #0007;
		transform: translateX(calc((var(--i) - 1) * 7px)) rotate(calc((var(--i) - 1) * 8deg));
		translate: calc((var(--i) - 1) * -22px * var(--slide))
			calc((var(--i) - 1) * 20px * var(--slide));
		rotate: calc((var(--i) - 1) * -29deg * var(--slide));
		z-index: calc(3 - var(--i));
	}
	/* At this size the pattern only reads close up, around its light. */
	.tile-face :global(svg) {
		inset: -40% auto auto -150%;
		width: 300%;
		height: 300%;
	}
	.text {
		display: grid;
		gap: 3px;
		margin-right: auto;
	}
	.title {
		font-size: 17px;
		font-weight: 510;
		letter-spacing: -0.025em;
		color: var(--fx-ink);
	}
	.blurb {
		font-size: 13px;
	}
	.count {
		font-size: 12px;
	}
	.tile:is(:hover, :focus-visible) {
		color: var(--fx-ink);
	}
	@media (prefers-reduced-motion: no-preference) {
		.tile-face {
			transition: transform 360ms var(--fx-ease);
		}
		.tile:is(:hover, :focus-visible) .tile-face {
			transform: translate(calc((var(--i) - 1) * 14px), -4px) rotate(calc((var(--i) - 1) * 15deg));
		}
	}
	@media (max-width: 1050px) {
		.blurb {
			display: none;
		}
		.tile {
			min-height: 88px;
		}
	}
	@media (max-width: 500px) {
		.title {
			font-size: 15px;
		}
		.tile {
			gap: 12px;
		}
	}
</style>
