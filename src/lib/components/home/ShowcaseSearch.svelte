<script lang="ts">
	import { SearchGlow } from "$lib/components/site/materials/index.js";
	import { SEARCH_SUGGESTIONS } from "./suggestions.js";

	let panel: HTMLDivElement;
	let expanded = $state(false);
	let query = $state("");
</script>

<svelte:window
	onkeydown={(e) => {
		if (expanded && e.key === "Escape") {
			panel.querySelector("input")?.focus();
			expanded = false;
		}
	}}
/>

<div
	class="search-panel"
	bind:this={panel}
	onfocusin={() => (expanded = true)}
	onfocusout={(e) => {
		if (!e.currentTarget.contains(e.relatedTarget as Node | null)) expanded = false;
	}}
	role="group"
	aria-label="Find an interaction"
>
	<SearchGlow bind:value={query} placeholder="Search inspiration…" seed={2} class="field" />
	{#if expanded && !query}
		<ul>
			{#each SEARCH_SUGGESTIONS as phrase (phrase)}
				<li><a href="/inspiration?q={encodeURIComponent(phrase)}">{phrase}</a></li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.search-panel {
		position: relative;
		z-index: 3;
		width: min(100%, 410px);
	}

	ul {
		position: absolute;
		inset: calc(100% + 6px) 0 auto auto;
		width: 100%;
		padding: 6px;
		border-radius: 12px;
		background: var(--fx-card-raised);
		box-shadow:
			inset 0 0 0 1px var(--fx-hairline),
			0 14px 28px #0007;
	}
	a {
		display: block;
		padding: 10px;
		border-radius: 7px;
		color: var(--fx-ink-2);
		font-size: 13px;
	}
	a:is(:focus-visible, :hover) {
		background: #ffffff09;
		color: var(--fx-ink);
	}
	@media (max-width: 700px) {
		.search-panel :global(input) {
			font-size: 16px;
		}
	}
</style>
