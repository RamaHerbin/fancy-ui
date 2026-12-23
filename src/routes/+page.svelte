<script lang="ts">
	import "$lib/components/site/site.css";
	import SiteFonts from "$lib/components/site/SiteFonts.svelte";
	import CommandSearch from "$lib/components/docs/CommandSearch.svelte";
	import Seo from "$lib/components/Seo.svelte";
	import JsonLd from "$lib/components/JsonLd.svelte";
	import ArrowRight from "@lucide/svelte/icons/arrow-right";
	import { FrameworkSwitch, SiteFooter, SiteHeader } from "$lib/components/site/index.js";
	import { watchScroll } from "$lib/components/home/scroll.js";
	import ScrollRibbon from "$lib/components/home/ScrollRibbon.svelte";
	import ParticleWordmark from "$lib/components/home/ParticleWordmark.svelte";
	import HomeHero from "$lib/components/home/HomeHero.svelte";
	import PreviewCard from "$lib/components/home/PreviewCard.svelte";
	import CompositionHeading from "$lib/components/home/CompositionHeading.svelte";
	import CompositionFrame from "$lib/components/home/CompositionFrame.svelte";
	import ChatComposition from "$lib/components/home/ChatComposition.svelte";
	import SettingsComposition from "$lib/components/home/SettingsComposition.svelte";
	import ReferenceToCode from "$lib/components/home/ReferenceToCode.svelte";
	import InstallHeading from "$lib/components/home/InstallHeading.svelte";
	import InstallStrip from "$lib/components/home/InstallStrip.svelte";
	import { createMotionState } from "$lib/stores/motion.svelte.js";
	import {
		DEFAULT_OG_IMAGE,
		GITHUB_URL,
		LICENSE_URL,
		PACKAGE_NAME,
		PACKAGE_VERSION,
		REACT_PACKAGE_NAME,
		REACT_PACKAGE_URL,
		SCHEMA_APP_ID,
		SCHEMA_WEBSITE_ID,
		SITE_NAME,
		SITE_URL,
		VUE_PACKAGE_NAME,
		VUE_PACKAGE_URL,
		absoluteUrl,
	} from "$lib/site.js";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	let searchOpen = $state(false);
	const motion = createMotionState();
	let landing: HTMLDivElement;
	let palette = $state(0);
	let ribbon = $state(0.5);
	let formation = $state(1);

	$effect(() => {
		if (motion.paused) return;
		return watchScroll(landing, {
			ribbon: (value) => (ribbon = value),
			wordmark: (value) => (formation = value),
		});
	});

	const description = $derived(
		`${data.stats.components} expressive, open-source UI components for Svelte, React, and Vue, plus the Lab: a curated gallery of interface work by other designers, credited and explained.`
	);

	const COMPOSITIONS = {
		chat: [
			{ slug: "chat-panel", name: "ChatPanel" },
			{ slug: "chat-message", name: "ChatMessage" },
			{ slug: "thinking-indicator", name: "ThinkingIndicator" },
			{ slug: "composer", name: "Composer" },
		],
		settings: [
			{ slug: "tabs", name: "Tabs" },
			{ slug: "toggle-group", name: "ToggleGroup" },
			{ slug: "slider", name: "Slider" },
			{ slug: "switch", name: "Switch" },
		],
	};

	/**
	 * Site-level graph, emitted once from the home page. Both nodes carry a
	 * stable `@id` so deeper pages can reference them instead of restating them.
	 */
	const graph = $derived({
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "WebSite",
				"@id": SCHEMA_WEBSITE_ID,
				name: SITE_NAME,
				url: SITE_URL,
				description,
				inLanguage: "en",
			},
			{
				"@type": "SoftwareApplication",
				"@id": SCHEMA_APP_ID,
				name: SITE_NAME,
				// Every spelling a search for the project uses: the two-word brand,
				// the repository name and the three package names.
				alternateName: ["Fancy UI", "fancy-ui", PACKAGE_NAME, REACT_PACKAGE_NAME, VUE_PACKAGE_NAME],
				applicationCategory: "DeveloperApplication",
				operatingSystem: "Web",
				softwareVersion: PACKAGE_VERSION,
				description,
				url: SITE_URL,
				image: absoluteUrl(DEFAULT_OG_IMAGE),
				license: LICENSE_URL,
				codeRepository: GITHUB_URL,
				// The same entity on GitHub and npm, so crawlers merge the profiles.
				sameAs: [
					GITHUB_URL,
					`https://www.npmjs.com/package/${PACKAGE_NAME}`,
					REACT_PACKAGE_URL,
					VUE_PACKAGE_URL,
				],
				author: { "@type": "Person", name: "Rama Herbin", url: "https://rama.app" },
				isPartOf: { "@id": SCHEMA_WEBSITE_ID },
				offers: {
					"@type": "Offer",
					price: "0",
					priceCurrency: "USD",
				},
			},
		],
	});
</script>

<Seo title="FancyUI — UI inspiration & components for Svelte, React, Vue" {description} path="/" />
<JsonLd data={graph} />
<SiteFonts serif />

<!--
	Fixed dark shell: `.fx-root` carries the site tokens, `.dark` keeps the
	library components inside on their dark branch whatever the visitor's
	light/dark preference.
-->
<div class="fx-root dark home" bind:this={landing} data-palette={palette}>
	<SiteHeader class="landing-header" onSearchClick={() => (searchOpen = true)} />

	<main>
		<HomeHero bind:palette components={data.stats.components} paused={motion.paused} />

		<section aria-labelledby="home-previews" class="previews">
			<div class="section-head">
				<h2 id="home-previews">Featured components</h2>
				<FrameworkSwitch showLogos class="platforms" />
				<a href="/docs/components"
					>View all {data.stats.components} <ArrowRight size={15} aria-hidden="true" /></a
				>
			</div>
			<div class="grid">
				{#each data.featured as entry, i (entry.slug)}
					<PreviewCard
						{entry}
						frameworks={data.frameworks[entry.slug]}
						paused={motion.paused}
						eager={i < 3}
					/>
				{/each}
			</div>
		</section>

		<ScrollRibbon progress={ribbon} />
		<ReferenceToCode collections={data.collections} published={data.stats.published} />

		<section aria-labelledby="home-compositions" class="block">
			<CompositionHeading />
			<div class="compositions">
				<CompositionFrame
					title="AI chat surface"
					description="Type a message to try the local chat preview."
					parts={COMPOSITIONS.chat}
					seed={4}
					paused={motion.paused}
				>
					<ChatComposition />
				</CompositionFrame>
				<CompositionFrame
					title="Settings panel"
					description="Adjust the spacing, corners and grid of the panel."
					parts={COMPOSITIONS.settings}
					seed={7}
					paused={motion.paused}
				>
					<SettingsComposition />
				</CompositionFrame>
			</div>
		</section>

		<section aria-labelledby="home-install" class="outro">
			<InstallHeading />
			<div class="inner" data-scroll="terminal"><InstallStrip /></div>
		</section>
	</main>

	<SiteFooter class="landing-footer">
		<ParticleWordmark progress={formation} paused={motion.paused} {palette} />
	</SiteFooter>
</div>

<CommandSearch bind:open={searchOpen} />

<style>
	.home {
		--fx-ink: #f7f7fa;
		--fx-ink-2: #acabb6;
		--fx-ink-3: #9695a2;
		--fx-ink-4: #898896;
		--fx-canvas: #08080b;
		--fx-card: #101015;
		--gutter: clamp(24px, 6vw, 100px);
		--content: 1248px;
		min-height: 100vh;
		overflow-x: clip;
		-webkit-font-smoothing: antialiased;
	}

	main {
		--spectrum: linear-gradient(110deg, #ffa7d2 4%, #d2a7ff 42%, #b8b2ff 66%, #7bd7ff 98%);
		width: min(var(--content), 100% - var(--gutter) * 2);
		margin-inline: auto;
	}

	.home[data-palette="1"] {
		--palette-filter: hue-rotate(-85deg);
	}
	.home[data-palette="2"] {
		--palette-filter: hue-rotate(95deg);
	}
	.home[data-palette="3"] {
		--palette-filter: grayscale(1) brightness(1.3);
	}

	.home :global(.landing-header) {
		padding-inline: max(var(--gutter), (100% - var(--content)) / 2);
		height: 72px;
	}
	.home :global(.landing-header .brand) {
		font-size: 19px;
		letter-spacing: -0.04em;
		gap: 7px;
	}
	.home :global(.landing-header .brand svg) {
		width: 28px;
		height: 28px;
		margin-left: -3px;
	}
	.home :global(.landing-header .search) {
		height: 35px;
		border-radius: 10px;
	}
	.home :global(.landing-header .tools .ft-btn) {
		height: 35px;
		border-radius: 10px;
		padding-inline: 15px;
	}
	.home :global(.landing-header .season-strand) {
		opacity: 0.58;
	}
	.home :global(.landing-footer .grid),
	.home :global(.landing-footer .legal) {
		max-width: calc(var(--content) + 2 * var(--gutter));
	}
	.home :global(.landing-footer .legal) {
		padding-inline: var(--gutter);
	}
	.home :global(.landing-footer .grid > :first-child) {
		padding-inline-start: var(--gutter);
	}
	.home :global(.landing-footer .grid > :last-child) {
		padding-inline-end: var(--gutter);
	}

	.previews {
		border-top: 1px solid var(--fx-hairline);
		padding-top: 21px;
	}
	.section-head {
		display: flex;
		align-items: center;
		gap: 22px;
	}
	h2 {
		font-size: clamp(23px, 2vw, 29px);
		line-height: 1.25;
		font-weight: 505;
		letter-spacing: -0.047em;
		margin-right: auto;
	}
	.section-head > a {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: #cccbd5;
		font-size: 13px;
		font-weight: 470;
	}
	.section-head > a:hover {
		color: white;
	}
	.grid,
	.compositions {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 24px 18px;
		margin-top: 20px;
	}
	.block {
		margin-top: 84px;
	}
	.outro {
		margin-top: clamp(36px, 4vw, 60px);
	}
	.inner {
		width: min(100%, 740px);
		margin: clamp(24px, 2.8vw, 40px) auto 0;
	}
	.compositions {
		margin-top: 0;
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	@media (max-width: 1150px) {
		.home {
			--gutter: 3.8vw;
		}
		.home :global(.landing-header) {
			gap: 24px;
		}
		.home :global(.landing-header .tools) {
			gap: 12px;
		}
		.home :global(.landing-header .search) {
			width: 174px;
		}
	}
	@media (max-width: 1000px) {
		.grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.compositions {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (max-width: 800px) {
		.home {
			--gutter: 20px;
		}
		.home :global(.landing-header) {
			height: 60px;
		}
		.section-head {
			gap: 14px;
		}
		.block {
			margin-top: 56px;
		}
	}
	@media (max-width: 700px) {
		.section-head {
			flex-wrap: wrap;
			gap: 10px;
		}
		.section-head :global(.platforms) {
			order: 1;
			width: 100%;
		}
		.grid {
			margin-top: 14px;
			grid-template-columns: minmax(0, 1fr);
			gap: 20px;
		}
	}
	@media (max-width: 380px) {
		.home {
			--gutter: 14px;
		}
		h2 {
			font-size: 19px;
		}
		.section-head > a {
			font-size: 12px;
			gap: 4px;
		}
	}
</style>
