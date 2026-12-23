<!--
	/lab/[slug] — one reference: the stage (our surface, and the publisher's
	player once the visitor asks for it), the author and the way to the
	original, our notes, the closest FancyUI components, and the neighbours.
-->
<script lang="ts">
	import "$lib/components/site/site.css";
	import { onMount } from "svelte";
	import { page } from "$app/state";
	import SiteFonts from "$lib/components/site/SiteFonts.svelte";
	import CommandSearch from "$lib/components/docs/CommandSearch.svelte";
	import JsonLd from "$lib/components/JsonLd.svelte";
	import Seo from "$lib/components/Seo.svelte";
	import { SiteFooter, SiteHeader } from "$lib/components/site/index.js";
	import CardGrid from "$lib/components/lab/CardGrid.svelte";
	import CopyBrief from "$lib/components/lab/CopyBrief.svelte";
	import LabPlayer from "$lib/components/lab/LabPlayer.svelte";
	import VariantPanel from "$lib/components/lab/VariantPanel.svelte";
	import { byline } from "$lib/components/lab/labels.js";
	import { FRAMEWORK_LABELS } from "$lib/frameworks.js";
	import { embedFor } from "$lib/lab/embed.js";
	import { buildBrief } from "$lib/lab/brief.js";
	import { KNOWN_IDS, getPublished, neighbours } from "$lib/lab/catalog.js";
	import {
		APPROACH_LABELS,
		CODE_AVAILABILITY_LABELS,
		INTERACTION_LABELS,
		STYLE_LABELS,
		type Reference,
	} from "$lib/lab/types.js";
	import { createFrameworkState } from "$lib/stores/framework.svelte.js";
	import { createSavedState } from "$lib/stores/saved.svelte.js";
	import { SCHEMA_WEBSITE_ID, SITE_URL } from "$lib/site.js";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	const entry = $derived(data.entry);
	const path = $derived(`/lab/${entry.slug}`);

	let mounted = $state(false);
	onMount(() => (mounted = true));

	const saved = createSavedState(KNOWN_IDS);
	const isSaved = (id: string) => mounted && saved.list.includes(id);
	const pressed = $derived(isSaved(entry.id));

	const framework = createFrameworkState();
	const getBrief = () => buildBrief(entry, framework.framework, data.variants);

	const relatedEntries = $derived(
		data.related.map((slug) => getPublished(slug)).filter((e): e is Reference => !!e)
	);

	const around = $derived(neighbours(entry.slug));
	const embed = $derived(embedFor(entry.sourceUrl));

	const metaRows = $derived(
		[
			["Interaction", entry.interactionTags.map((tag) => INTERACTION_LABELS[tag]).join(", ")],
			["Style", entry.styleTags.map((tag) => STYLE_LABELS[tag]).join(", ")],
			["We would build it in", entry.approachTags.map((tag) => APPROACH_LABELS[tag]).join(", ")],
			[
				"Made with",
				entry.sourceFramework && entry.sourceFramework !== "other"
					? FRAMEWORK_LABELS[entry.sourceFramework]
					: "",
			],
			[
				"Available for",
				(entry.implementationFrameworks ?? []).map((fw) => FRAMEWORK_LABELS[fw]).join(", "),
			],
			["Code of the original", CODE_AVAILABILITY_LABELS[entry.codeAvailability]],
		].filter(([, value]) => value) as [string, string][]
	);

	const description = $derived(
		`${entry.summary} By ${entry.creator}. Why it works, when to use it and how we would build it.`
	);

	const jsonLd = $derived({
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "WebPage",
				"@id": `${SITE_URL}${path}`,
				url: `${SITE_URL}${path}`,
				name: entry.title,
				description: entry.summary,
				isPartOf: { "@id": SCHEMA_WEBSITE_ID },
				breadcrumb: { "@id": `${SITE_URL}${path}#breadcrumb` },
			},
			{
				"@type": "BreadcrumbList",
				"@id": `${SITE_URL}${path}#breadcrumb`,
				itemListElement: [
					{ "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
					{
						"@type": "ListItem",
						position: 2,
						name: "Lab",
						item: `${SITE_URL}/lab`,
					},
					{ "@type": "ListItem", position: 3, name: entry.title, item: `${SITE_URL}${path}` },
				],
			},
		],
	});

	let searchOpen = $state(false);
</script>

<Seo
	title="{entry.title} by {entry.creator} — Lab | FancyUI"
	{description}
	{path}
	type="article"
	image={entry.media?.src}
	imageWidth={entry.media?.width}
	imageHeight={entry.media?.height}
	imageAlt={entry.media?.alt}
/>
<JsonLd data={jsonLd} />
<SiteFonts />

<div class="fx-root dark page">
	<SiteHeader current="lab" onSearchClick={() => (searchOpen = true)} />

	<main>
		<nav class="crumbs fx-mono" aria-label="Breadcrumb">
			<a href="/lab">Lab</a>
			<span aria-hidden="true">/</span>
			<span aria-current="page" class="here">{entry.title}</span>
		</nav>

		<div class="layout">
			<div class="media">
				<!-- Keyed: going to another reference starts at rest again. -->
				{#key entry.slug}
					<LabPlayer {entry} autoplay={page.state.play === entry.slug} />
				{/key}
			</div>

			<div class="side">
				<header>
					<h1>{entry.title}</h1>
					<p class="byline">
						by {byline(entry)}{#if entry.handle}<span class="fx-mono">@{entry.handle}</span>{/if}
					</p>
					<p class="summary">{entry.summary}</p>
				</header>

				<div class="actions">
					<a class="btn primary" href={entry.sourceUrl} target="_blank" rel="noopener noreferrer"
						>View original{embed ? ` on ${embed.provider}` : ""}
						<span aria-hidden="true">↗</span></a
					>
					<button
						type="button"
						class="btn"
						aria-pressed={pressed}
						onclick={() => saved.toggleSaved(entry.id)}
					>
						<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
							<path
								d="M4 2.5h8v11l-4-2.8-4 2.8z"
								fill={pressed ? "currentColor" : "none"}
								stroke="currentColor"
								stroke-width="1.4"
								stroke-linejoin="round"
							/>
						</svg>
						{pressed ? "Saved" : "Save"}
					</button>
					<CopyBrief {getBrief} class="btn-brief" />
				</div>

				{#if metaRows.length}
					<dl class="facts">
						{#each metaRows as [term, value] (term)}
							<div>
								<dt class="fx-mono">{term}</dt>
								<dd>{value}</dd>
							</div>
						{/each}
					</dl>
				{/if}

				{#if entry.components.length}
					<VariantPanel links={entry.components} variants={data.variants} names={data.names} />
				{/if}
			</div>

			<div class="notes">
				<section class="analysis" aria-label="Our notes">
					<div>
						<h2>Why it works</h2>
						<p>{entry.analysis.why}</p>
					</div>
					<div>
						<h2>When to use it</h2>
						<p>{entry.analysis.whenToUse}</p>
					</div>
					<div>
						<h2>Things to watch</h2>
						<p>{entry.analysis.watch}</p>
					</div>
				</section>

				{#if entry.analysis.clues.length}
					<section class="clues" aria-labelledby="clues-title">
						<h2 id="clues-title">If you build something in this spirit</h2>
						<ul class="fx-mono">
							{#each entry.analysis.clues as clue (clue)}<li>{clue}</li>{/each}
						</ul>
					</section>
				{/if}
			</div>
		</div>

		<nav class="around" aria-label="Previous and next reference">
			{#if around.previous}
				<a href="/lab/{around.previous.slug}" rel="prev" style:--tint={around.previous.tint}>
					<span class="fx-mono"><span aria-hidden="true">←</span> Previous</span>
					{around.previous.title}
				</a>
			{/if}
			{#if around.next}
				<a href="/lab/{around.next.slug}" rel="next" class="next" style:--tint={around.next.tint}>
					<span class="fx-mono">Next <span aria-hidden="true">→</span></span>
					{around.next.title}
				</a>
			{/if}
		</nav>

		{#if relatedEntries.length}
			<section class="related" aria-labelledby="related-title">
				<h2 id="related-title">More like this</h2>
				<CardGrid
					entries={relatedEntries}
					{isSaved}
					onToggleSaved={(e) => saved.toggleSaved(e.id)}
					label="More like this"
				/>
			</section>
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
		padding: 0 40px 96px;
	}

	.crumbs {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		padding: 24px 0 20px;
		font-size: 11.5px;
		color: var(--fx-ink-3);
		white-space: nowrap;
	}

	.crumbs a:hover {
		color: var(--fx-ink);
	}

	.here {
		overflow: hidden;
		text-overflow: ellipsis;
		color: var(--fx-ink-2);
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 400px;
		grid-template-rows: auto 1fr;
		gap: 40px;
		align-items: start;
	}

	/* Beside the stage and the notes; between them on one column. */
	.side {
		grid-column: 2;
		grid-row: 1 / span 2;
	}

	.side {
		display: flex;
		flex-direction: column;
		gap: 24px;
		min-width: 0;
	}

	h1 {
		font-size: 40px;
		line-height: 1.02;
		font-weight: 620;
		letter-spacing: -0.042em;
		text-wrap: balance;
	}

	.byline {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 10px;
		margin-top: 14px;
		font-size: 15px;
		color: var(--fx-ink);
	}
	.byline span {
		font-size: 12px;
		color: var(--fx-ink-3);
	}

	.summary {
		margin-top: 14px;
		font-size: 16px;
		line-height: 1.5;
		color: var(--fx-ink-2);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.btn,
	.actions :global(.btn-brief) {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 40px;
		padding: 0 14px;
		border-radius: 10px;
		font-size: 14px;
		font-weight: 500;
		color: var(--fx-ink);
		box-shadow: inset 0 0 0 1px var(--fx-hairline-strong);
		cursor: pointer;
		transition:
			box-shadow 180ms var(--fx-ease),
			background-color 180ms var(--fx-ease);
	}

	.btn:hover {
		box-shadow: inset 0 0 0 1px rgb(242 241 236 / 0.32);
	}

	.btn.primary {
		color: var(--fx-canvas);
		background: var(--fx-ink);
		box-shadow: none;
	}

	.btn.primary:hover {
		background: #fff;
	}

	.facts {
		display: flex;
		flex-direction: column;
	}

	.facts > div {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		padding: 10px 0;
		box-shadow: inset 0 -1px 0 var(--fx-hairline);
		font-size: 13.5px;
	}

	dt {
		flex: none;
		font-size: 11.5px;
		color: var(--fx-ink-3);
		padding-top: 1px;
	}

	dd {
		text-align: right;
		color: var(--fx-ink-2);
	}

	.analysis {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 32px 40px;
	}
	.analysis > :first-child {
		grid-column: 1 / -1;
	}
	.analysis > :first-child p {
		max-width: 62ch;
		font-size: 19px;
		line-height: 1.55;
		color: var(--fx-ink);
	}

	.analysis h2 {
		font-size: 15px;
		font-weight: 600;
	}

	.analysis p {
		margin-top: 10px;
		font-size: 16px;
		line-height: 1.6;
		color: var(--fx-ink-2);
	}

	.clues {
		margin-top: 40px;
	}

	.clues h2 {
		font-size: 15px;
		font-weight: 600;
	}

	.clues ul {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 12px;
	}

	.clues li {
		padding: 5px 10px;
		border-radius: 7px;
		font-size: 12px;
		color: var(--fx-ink-2);
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
	}

	.around {
		display: flex;
		flex-wrap: wrap;
		gap: 14px;
		margin-top: 64px;
	}
	.around a {
		flex: 1 1 260px;
		display: grid;
		gap: 6px;
		padding: 20px 22px;
		border-radius: 18px;
		font-size: 18px;
		font-weight: 550;
		letter-spacing: -0.025em;
		background: radial-gradient(
			90% 160% at 0% 0%,
			color-mix(in oklab, var(--tint) 13%, transparent),
			transparent 70%
		);
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
		transition: box-shadow 200ms var(--fx-ease);
	}
	.around a.next {
		justify-items: end;
		text-align: right;
		background: radial-gradient(
			90% 160% at 100% 0%,
			color-mix(in oklab, var(--tint) 13%, transparent),
			transparent 70%
		);
	}
	.around a:hover {
		box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--tint) 48%, var(--fx-hairline-strong));
	}
	.around span {
		font-size: 11.5px;
		font-weight: 400;
		letter-spacing: 0;
		color: var(--fx-ink-3);
	}

	.related {
		margin-top: 72px;
	}

	.related h2 {
		margin-bottom: 20px;
		font-size: 22px;
		font-weight: 650;
		letter-spacing: -0.02em;
	}

	@media (max-width: 1099px) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: none;
		}
		.side {
			grid-column: auto;
			grid-row: auto;
		}
		.analysis {
			grid-template-columns: minmax(0, 1fr);
			gap: 28px;
		}
	}

	@media (max-width: 700px) {
		main {
			padding: 0 16px 64px;
		}
		h1 {
			font-size: 34px;
		}
		.analysis p,
		.analysis > :first-child p {
			font-size: 16px;
		}
	}
</style>
