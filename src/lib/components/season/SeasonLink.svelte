<!--
	SeasonLink — a discreet way to the winter page (/christmas), placed inline
	at the end of a one-line eyebrow.

	Shown only after mount, in season (1 December to 6 January, or forced by
	`?season=`), and while the visitor has not switched the seasonal dressing
	off. Nothing renders on the server, so the prerendered HTML does not change;
	it is plain inline text on a line that already exists, so the layout does
	not move when it appears. Not tied to the motion switch: it is a link, not
	an animation.
-->
<script lang="ts">
	import { onMount } from "svelte";
	import { createSeasonState } from "./season.svelte.js";

	interface Props {
		class?: string;
	}

	let { class: className = "" }: Props = $props();

	const season = createSeasonState();
	let mounted = $state(false);
	onMount(() => (mounted = true));

	const visible = $derived(mounted && season.season === "winter" && season.on);
</script>

{#if visible}<span class="season-link {className}"
		><span class="sep" aria-hidden="true">{" / "}</span><a href="/christmas" data-season-link
			>Winter edition</a
		></span
	>{/if}

<style>
	.season-link {
		white-space: nowrap;
	}

	/* Below 360 px the line would wrap and push the page down: stay away. */
	@media (max-width: 359px) {
		.season-link {
			display: none;
		}
	}

	a {
		color: #f3d4a0;
		text-decoration: underline;
		text-decoration-color: rgb(243 212 160 / 0.4);
		text-decoration-thickness: 1px;
		text-underline-offset: 4px;
		transition: text-decoration-color 180ms ease;
	}

	a:hover {
		text-decoration-color: currentColor;
	}
</style>
