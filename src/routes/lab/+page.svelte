<!--
	/lab: the gallery of visual experiments. Every tile is the live experiment
	itself, mounted only while it is near the viewport. Prerendered; the style
	filter is local state, so the static page needs no query string.
-->
<script lang="ts">
	import "$lib/components/site/site.css";
	import { onMount } from "svelte";
	import { dev } from "$app/environment";
	import CommandSearch from "$lib/components/docs/CommandSearch.svelte";
	import Seo from "$lib/components/Seo.svelte";
	import SiteFonts from "$lib/components/site/SiteFonts.svelte";
	import { SiteFooter, SiteHeader } from "$lib/components/site/index.js";
	import LabTile from "$lib/lab/LabTile.svelte";
	import { lab } from "$lib/lab/registry.js";
	import { createMotionState } from "$lib/stores/motion.svelte.js";

	const families = lab.families();
	let family = $state<string | null>(null);
	let searchOpen = $state(false);

	// The site's motion switch and the OS setting, read after mount so the
	// hydrated markup matches the server's.
	const motion = createMotionState();
	let mounted = $state(false);
	onMount(() => (mounted = true));
	const reducedMotion = $derived(mounted && motion.paused);

	const real = lab.entries.filter((e) => !e.sample);
	const shown = $derived(
		lab.entries.filter((e) => family === null || e.meta.styleFamily === family)
	);
</script>

<Seo
	title="Lab — visual experiments in motion and material | FancyUI"
	description="Live visual experiments from FancyUI: shaders, physics, text art and tactile UI studies you can open and tune. Explorations, not library components."
	path="/lab"
/>
<SiteFonts />

<div class="fx-root dark page">
	<SiteHeader onSearchClick={() => (searchOpen = true)} />

	<main>
		<header class="head">
			<!-- A still wash of light behind the title; nothing here moves. -->
			<div class="ambient" aria-hidden="true"></div>
			<p class="eyebrow fx-mono">{real.length} experiments</p>
			<h1>Lab</h1>
			<p class="lede">
				Studies in motion, light and material. Each tile is running live: open one to tune it.
			</p>
		</header>

		<aside class="notice" aria-label="About the lab">
			<span class="notice-dot" aria-hidden="true"></span>
			<p>
				<strong>Experiments, not components.</strong>
				These are explorations. They are not part of the npm packages, carry no support promise and may
				change or disappear.
			</p>
		</aside>

		{#if dev && lab.problems.length > 0}
			<section class="problems" aria-label="Contract problems">
				<h2>Contract problems</h2>
				<ul>
					{#each lab.problems as p (p)}<li>{p}</li>{/each}
				</ul>
			</section>
		{/if}

		<div class="filters" role="group" aria-label="Style family">
			<button
				type="button"
				class="chip fx-mono"
				aria-pressed={family === null}
				onclick={() => (family = null)}
			>
				all
			</button>
			{#each families as f (f)}
				<button
					type="button"
					class="chip fx-mono"
					aria-pressed={family === f}
					onclick={() => (family = family === f ? null : f)}>{f}</button
				>
			{/each}
		</div>

		{#if shown.length > 0}
			<ul class="grid" aria-label="Experiments">
				{#each shown as entry (entry.meta.slug)}
					<li><LabTile {entry} {reducedMotion} /></li>
				{/each}
			</ul>
		{:else}
			<p class="empty">No experiments yet.</p>
		{/if}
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
		padding: 0 40px 112px;
	}

	.head {
		position: relative;
		padding: 56px 0 28px;
	}
	.ambient {
		position: absolute;
		z-index: 0;
		top: -120px;
		left: -10%;
		width: min(900px, 120%);
		height: 420px;
		background:
			radial-gradient(
				40% 55% at 22% 45%,
				color-mix(in oklab, var(--g-violet) 22%, transparent),
				transparent 70%
			),
			radial-gradient(
				35% 45% at 48% 40%,
				color-mix(in oklab, var(--g-cyan) 12%, transparent),
				transparent 70%
			),
			radial-gradient(30% 40% at 12% 30%, rgb(242 241 236 / 0.06), transparent 70%);
		filter: blur(20px);
		pointer-events: none;
	}
	.head > :not(.ambient) {
		position: relative;
		z-index: 1;
	}
	.eyebrow {
		margin: 0 0 10px;
		font-size: 11.5px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--fx-ink-3);
	}
	h1 {
		margin: 0;
		font-size: 56px;
		line-height: 1;
		font-weight: 700;
		letter-spacing: -0.035em;
		text-shadow: 0 0 36px rgb(242 241 236 / 0.18);
	}
	.lede {
		max-width: 46ch;
		margin: 14px 0 0;
		font-size: 16px;
		line-height: 1.55;
		color: var(--fx-ink-2);
	}

	.notice {
		display: flex;
		align-items: baseline;
		gap: 12px;
		max-width: 760px;
		margin: 0 0 28px;
		padding: 12px 16px;
		border-radius: 14px;
		background: var(--fx-panel-smoke);
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
	}
	.notice p {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.55;
		color: var(--fx-ink-2);
	}
	.notice strong {
		font-weight: 600;
		color: var(--fx-ink);
	}
	.notice-dot {
		flex: none;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		translate: 0 -1px;
		background: var(--g-amber);
		box-shadow: 0 0 10px 1px color-mix(in oklab, var(--g-amber) 60%, transparent);
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 0 0 24px;
	}
	.chip {
		padding: 5px 12px;
		border: 0;
		border-radius: 999px;
		font-size: 11.5px;
		letter-spacing: 0.02em;
		text-transform: lowercase;
		color: var(--fx-ink-3);
		background: transparent;
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
		cursor: pointer;
		transition:
			color 200ms var(--fx-ease),
			box-shadow 200ms var(--fx-ease),
			background-color 200ms var(--fx-ease);
	}
	.chip:hover {
		color: var(--fx-ink);
		box-shadow: inset 0 0 0 1px var(--fx-hairline-strong);
	}
	.chip[aria-pressed="true"] {
		color: var(--fx-canvas);
		background: var(--fx-ink);
		box-shadow:
			inset 0 0 0 1px var(--fx-ink),
			0 0 16px -2px rgb(242 241 236 / 0.35);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 360px), 1fr));
		gap: 36px 18px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.problems {
		margin: 0 0 24px;
		padding: 10px 14px;
		border-radius: 12px;
		box-shadow: inset 0 0 0 1px #6b2b2b;
		color: #e0a0a0;
		font-family: var(--fx-font-mono);
		font-size: 12px;
	}
	.problems h2 {
		margin: 0 0 4px;
		font-size: 12px;
	}
	.problems ul {
		margin: 0;
		padding-left: 16px;
	}
	.empty {
		color: var(--fx-ink-3);
	}

	@media (max-width: 720px) {
		main {
			padding: 0 16px 80px;
		}
		.head {
			padding: 32px 0 20px;
		}
		h1 {
			font-size: 40px;
		}
		.lede {
			font-size: 15px;
		}
		.grid {
			gap: 28px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.chip {
			transition: none;
		}
	}
</style>
