<!--
	SeasonLayer — the snow of the seasonal dressing. Mounted once in the root
	layout. It snows on the introduction page of the docs only (see
	`snowOnPath`). Nothing renders before mount: the pages are prerendered and the
	server knows neither the visitor's date nor their switch, so the prerendered
	HTML carries no season markup. The Snowfall module is imported only once the
	dressing is enabled, so a visitor out of season, switched off or with motion
	paused downloads nothing.

	Stacking: the host is fixed with `z-index: -1` in the root stacking context,
	so it paints over the page background and under everything else (text,
	cards, header, sidebar). On the dark site shell (`.fx-root`), whose own
	background would hide it, the background moves to <body> while the snow is
	up (see the global rules below).

	The light strand under the header lives in SeasonStrand.svelte, inside each
	header, so it follows the sticky header and its width without measuring.
-->
<script lang="ts">
	import { onMount, type Component } from "svelte";
	import { afterNavigate } from "$app/navigation";
	import { page } from "$app/state";
	import type { SnowfallProps } from "$lib/fancy-ui/snowfall/index.js";
	import { snowOnPath } from "./season.js";
	import { createSeasonState } from "./season.svelte.js";

	const season = createSeasonState();

	let mounted = $state(false);
	let dark = $state(true);
	let Snowfall: Component<SnowfallProps> | null = $state.raw(null);

	/** Dark when the theme says so, or when the page sits in the always-dark site shell. */
	function readDark(): boolean {
		return (
			document.documentElement.classList.contains("dark") ||
			document.querySelector(".fx-root") !== null
		);
	}

	onMount(() => {
		mounted = true;
		dark = readDark();
		const observer = new MutationObserver(() => (dark = readDark()));
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
		return () => observer.disconnect();
	});

	afterNavigate(() => {
		if (mounted) dark = readDark();
	});

	const show = $derived(mounted && season.enabled && snowOnPath(page.url.pathname));

	$effect(() => {
		if (!show || Snowfall) return;
		let cancelled = false;
		import("$lib/fancy-ui/snowfall/index.js").then(
			(mod) => {
				if (!cancelled) Snowfall = mod.Snowfall;
			},
			() => {
				// Chunk failed to load (offline): the dressing simply stays away.
			}
		);
		return () => {
			cancelled = true;
		};
	});

	// Lets the dark shell hand its background to <body> while the snow is up.
	$effect(() => {
		if (!show || !Snowfall) return;
		const root = document.documentElement;
		root.dataset.season = "winter";
		return () => {
			delete root.dataset.season;
		};
	});
</script>

{#if show && Snowfall}
	<div class="season-snow" aria-hidden="true" data-decorative data-season-layer>
		<Snowfall
			density={14}
			speed={0.6}
			wind={0.1}
			depth={0.3}
			size={0.7}
			glow={dark ? 0.3 : 0}
			color={dark ? "#dce8ff" : "#94a3b8"}
			blend={dark ? "glow" : "normal"}
		/>
	</div>
{/if}

<style>
	.season-snow {
		position: fixed;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		opacity: 0.8;
	}

	/* The dark site shell paints its own canvas colour, which would hide a
	   layer under it. While the snow is up, that same colour (the shell's
	   --fx-canvas, site.css) moves to <body>, and the shell goes clear. */
	:global(html[data-season] body:has(.fx-root)) {
		background: #09090b;
	}
	:global(html[data-season] .fx-root) {
		background: transparent;
	}
</style>
