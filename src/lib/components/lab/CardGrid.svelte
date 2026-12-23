<!--
	The card grid shared by the gallery, the saved page and "More like this":
	3 / 2 / 1 columns. With `rhythm`, three cards in every eighteen take a
	double width on the three-column layout: seven full rows that do not repeat.
-->
<script lang="ts">
	import type { Reference } from "$lib/lab/types.js";
	import LabCard from "./LabCard.svelte";

	interface Props {
		entries: readonly Reference[];
		isSaved: (id: string) => boolean;
		onToggleSaved: (entry: Reference) => void;
		rhythm?: boolean;
		/** Accessible name of the list. */
		label?: string;
	}

	let { entries, isSaved, onToggleSaved, rhythm = false, label }: Props = $props();
</script>

<ul class:rhythm aria-label={label}>
	{#each entries as entry (entry.id)}
		<li><LabCard {entry} saved={isSaved(entry.id)} {onToggleSaved} /></li>
	{/each}
</ul>

<style>
	ul {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 14px;
	}

	li {
		display: flex;
		min-width: 0;
	}
	li > :global(.lc) {
		flex: 1;
	}

	@media (min-width: 1100px) {
		.rhythm li:is(:nth-child(18n + 1), :nth-child(18n + 7), :nth-child(18n + 11)) {
			grid-column: span 2;
		}
		.rhythm li:is(:nth-child(18n + 1), :nth-child(18n + 7), :nth-child(18n + 11)) :global(h3) {
			font-size: 44px;
			letter-spacing: -0.042em;
		}
		.rhythm
			li:is(:nth-child(18n + 1), :nth-child(18n + 7), :nth-child(18n + 11))
			:global(.summary) {
			font-size: 15px;
		}
	}

	@media (max-width: 1099px) {
		ul {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 700px) {
		ul {
			grid-template-columns: minmax(0, 1fr);
			gap: 12px;
		}
	}
</style>
