<!--
	SeasonStrand — a thin string of warm lights hanging just under a header,
	part of the seasonal dressing (see SeasonLayer.svelte for the snow).

	Place it as a direct child of a positioned header (sticky, fixed or
	relative). It hangs from the header's bottom edge (`top: 100%`), spans the
	header's width, and takes no room in the layout: the header's height does
	not change. It clips sideways, so the glow of the end bulbs never adds a
	horizontal scrollbar, and it lets every click through.

	Nothing renders before mount (prerendered pages), and StringLights is
	imported only once the dressing is enabled.
-->
<script lang="ts">
	import { onMount, type Component } from "svelte";
	import type { StringLightsProps } from "$lib/fancy-ui/string-lights/index.js";
	import { createSeasonState } from "./season.svelte.js";

	interface Props {
		/** Pull the strand up over the header's bottom edge by this many px, for a
		 *  header whose lower band is empty and whose page starts right under it. */
		lift?: number;
	}

	let { lift = 0 }: Props = $props();

	const season = createSeasonState();

	let mounted = $state(false);
	let width = $state(0);
	let StringLights: Component<StringLightsProps> | null = $state.raw(null);

	onMount(() => {
		mounted = true;
	});

	const show = $derived(mounted && season.enabled);

	$effect(() => {
		if (!show || StringLights) return;
		let cancelled = false;
		import("$lib/fancy-ui/string-lights/index.js").then(
			(mod) => {
				if (!cancelled) StringLights = mod.StringLights;
			},
			() => {
				// Chunk failed to load (offline): the dressing simply stays away.
			}
		);
		return () => {
			cancelled = true;
		};
	});

	// About one bulb every 64 px and one drape every 280 px: the strand stays
	// sparse and shallow whatever the header's width.
	const swags = $derived(Math.max(1, Math.round(width / 280)));
	const count = $derived(Math.max(swags * 3, Math.round(width / 64 / swags) * swags));
</script>

{#if show && StringLights}
	<div
		class="season-strand"
		style:margin-top={lift ? `-${lift}px` : undefined}
		bind:clientWidth={width}
		data-decorative
		data-season-strand
	>
		{#if width > 0}
			<StringLights
				{count}
				{swags}
				sag={7}
				size={7}
				glow={0.35}
				colors={["#ffe4bc"]}
				pattern="wave"
				speed={0.35}
			/>
		{/if}
	</div>
{/if}

<style>
	.season-strand {
		position: absolute;
		top: 100%;
		inset-inline: 0;
		z-index: 1;
		overflow-x: clip;
		pointer-events: none;
		/* The wire's own colour: a dim, warm line that reads on both themes. */
		--string-lights-wire: rgb(120 110 96 / 0.55);
	}
</style>
