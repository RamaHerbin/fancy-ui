<!--
	/christmas — the winter page: the five winter components composed as one
	night scene. Reachable all year by URL; the home page links to it only in
	season (see SeasonLink.svelte).

	Dark-only, like the home: `.fx-root dark` keeps the library components on
	their dark branch whatever the visitor's theme. One light source drives the
	page: the warm string of lights at the top. Stages below are lit from
	above in the same ivory-gold, and the gift at the end is the last lamp.

	Motion: every looping layer reads `motion.paused` (the site switch, which
	also folds in prefers-reduced-motion); each component also renders a still
	frame on its own under reduced motion.
-->
<script lang="ts">
	import "$lib/components/site/site.css";
	import SiteFonts from "$lib/components/site/SiteFonts.svelte";
	import CommandSearch from "$lib/components/docs/CommandSearch.svelte";
	import Seo from "$lib/components/Seo.svelte";
	import { SectionHeading, SiteFooter, SiteHeader } from "$lib/components/site/index.js";
	import WinterHero from "$lib/components/christmas/WinterHero.svelte";
	import WinterChapter from "$lib/components/christmas/WinterChapter.svelte";
	import Segmented from "$lib/components/christmas/Segmented.svelte";
	import GiftCard from "$lib/components/christmas/GiftCard.svelte";
	import { Snowfall } from "$lib/fancy-ui/snowfall/index.js";
	import { StringLights } from "$lib/fancy-ui/string-lights/index.js";
	import { FrostGlass } from "$lib/fancy-ui/frost-glass/index.js";
	import { Ornament } from "$lib/fancy-ui/ornament/index.js";
	import { GiftReveal } from "$lib/fancy-ui/gift-reveal/index.js";
	import { createMotionState } from "$lib/stores/motion.svelte.js";

	let searchOpen = $state(false);
	const motion = createMotionState();
	const paused = $derived(motion.paused);

	const WEATHER = {
		calm: { density: 26, speed: 0.5, wind: 0.04, size: 1.25, glow: 0.8 },
		steady: { density: 46, speed: 1, wind: 0.2, size: 1, glow: 0.5 },
		storm: { density: 130, speed: 1.9, wind: 0.8, size: 0.9, glow: 0.4 },
	} as const;
	type Weather = keyof typeof WEATHER;
	let weather = $state<Weather>("calm");
	const snow = $derived(WEATHER[weather]);

	type Pattern = "wave" | "breathe" | "twinkle" | "steady";
	let pattern = $state<Pattern>("twinkle");

	type Finish = "gloss" | "matte" | "glitter";
	let finish = $state<Finish>("gloss");

	let stageWidth = $state(0);
	const lightSwags = $derived(stageWidth > 560 ? 2 : 1);
	const lightCount = $derived(stageWidth > 560 ? 14 : 8);

	let giftOpen = $state(false);
</script>

<Seo
	title="Winter — five seasonal components for React, Svelte, Vue | FancyUI"
	description="Snowfall, string lights, frost glass, a glass ornament and a gift box: five winter components, live on one page, for React, Svelte and Vue."
	path="/christmas"
/>
<SiteFonts serif />

<div class="fx-root dark xm">
	<SiteHeader onSearchClick={() => (searchOpen = true)} />

	<main>
		<WinterHero {paused} />

		<div class="wrap">
			<section id="xm-kit" aria-labelledby="xm-kit-title" class="kit">
				<SectionHeading index="01–05" title="The winter kit" id="xm-kit-title" />

				<div class="chapters">
					<WinterChapter
						index="01"
						name="Snowfall"
						slug="snowfall"
						line="Far flakes sharp, near flakes soft and out of focus, all in a single draw call."
					>
						{#snippet controls()}
							<Segmented
								label="Weather"
								value={weather}
								onchange={(v) => (weather = v)}
								options={[
									{ value: "calm", label: "Calm" },
									{ value: "steady", label: "Steady" },
									{ value: "storm", label: "Storm" },
								]}
							/>
						{/snippet}
						{#snippet stage()}
							<div class="stage snow-stage">
								<div class="lamp" aria-hidden="true"></div>
								<Snowfall {...snow} depth={0.85} seed={4} {paused} />
								<div class="horizon" aria-hidden="true"></div>
							</div>
						{/snippet}
					</WinterChapter>

					<WinterChapter
						flip
						index="02"
						name="String lights"
						slug="string-lights"
						line="Bulbs on a sagging wire, pulsing in five patterns. CSS only, no canvas."
					>
						{#snippet controls()}
							<Segmented
								label="Light pattern"
								value={pattern}
								onchange={(v) => (pattern = v)}
								options={[
									{ value: "twinkle", label: "Twinkle" },
									{ value: "wave", label: "Wave" },
									{ value: "breathe", label: "Breathe" },
									{ value: "steady", label: "Steady" },
								]}
							/>
						{/snippet}
						{#snippet stage()}
							<div class="stage lights-stage" bind:clientWidth={stageWidth} data-decorative>
								<div class="lights-row">
									<StringLights
										count={lightCount}
										swags={lightSwags}
										sag={64}
										size={16}
										glow={0.85}
										colors={["#ffe0ad", "#f6c67e", "#fff1d6"]}
										{pattern}
										speed={paused ? 0 : 0.8}
										seed={3}
									/>
								</div>
								<div class="lights-floor" aria-hidden="true"></div>
							</div>
						{/snippet}
					</WinterChapter>

					<WinterChapter
						index="03"
						name="Frost glass"
						slug="frost-glass"
						line="Ice creeps in from the edges. Your pointer melts a path, and it freezes back."
					>
						{#snippet stage()}
							<FrostGlass
								class="stage frost-stage"
								coverage={0.36}
								tint="#cfe0ff"
								sparkle={paused ? 0 : 0.6}
								growth={paused ? 0 : 3}
								refreeze={5}
								seed={11}
							>
								<div class="pane">
									<p class="pane-line">Warm hands, <br />clear glass.</p>
									<p class="pane-hint fx-mono">Move across the pane</p>
								</div>
							</FrostGlass>
						{/snippet}
					</WinterChapter>

					<WinterChapter
						flip
						index="04"
						name="Ornament"
						slug="ornament"
						line="A glass bauble on a thread. Push it, drag it, or swing it with the arrow keys."
					>
						{#snippet controls()}
							<Segmented
								label="Glass finish"
								value={finish}
								onchange={(v) => (finish = v)}
								options={[
									{ value: "gloss", label: "Gloss" },
									{ value: "matte", label: "Matte" },
									{ value: "glitter", label: "Glitter" },
								]}
							/>
						{/snippet}
						{#snippet stage()}
							<div class="stage ornament-stage">
								<div class="spot" aria-hidden="true"></div>
								<Ornament
									color="#2b4277"
									{finish}
									band="dots"
									size={160}
									threadLength={100}
									swing={paused ? 0 : 0.22}
									glow={0.6}
									seed={8}
									label="Swing the ornament"
								/>
							</div>
						{/snippet}
					</WinterChapter>
				</div>
			</section>

			<section id="xm-gift" aria-labelledby="xm-gift-title" class="finale">
				<div class="finale-body">
					<p class="index fx-mono" aria-hidden="true">05</p>
					<h2 id="xm-gift-title">The last one is yours.</h2>
					<p class="finale-line">
						Gift reveal: a box that unties, opens and lifts out whatever you put inside. <a
							href="/docs/components/gift-reveal">Gift reveal docs</a
						>
					</p>

					<div class="gift-stage" class:open={giftOpen}>
						<div class="beam" aria-hidden="true"></div>
						<div class="floor" aria-hidden="true"></div>
						<GiftReveal
							bind:open={giftOpen}
							once
							size={170}
							color="#1c2744"
							ribbonColor="#ead7af"
							glowColor="#ffd28a"
							label="Open the gift"
						>
							<GiftCard />
						</GiftReveal>
					</div>

					<p class="skip">
						Rather skip the ribbon? <a href="/docs/getting-started/installation"
							>Installation guide</a
						>
					</p>
				</div>
			</section>
		</div>
	</main>

	<SiteFooter />
</div>

<CommandSearch bind:open={searchOpen} />

<style>
	.xm {
		--xm-lamp: #f3d4a0;
		--xm-night: #05070d;
		--xm-ink-blue: #0a1122;
		--fx-canvas: var(--xm-night);
		min-height: 100vh;
		overflow-x: clip;
	}

	/* The page has its own strand across the hero; the seasonal one the header
	   carries in December would double it. */
	.xm :global([data-season-strand]) {
		display: none;
	}

	.wrap {
		max-width: 1440px;
		margin: 0 auto;
		padding: 0 40px 120px;
	}

	.kit {
		margin-top: 24px;
	}

	.chapters {
		display: grid;
		gap: 128px;
		margin-top: 72px;
	}

	/* Stages: ink-blue panes lit from above in the strand's warm light. */
	:global(.xm .stage) {
		position: relative;
		overflow: hidden;
		border-radius: 22px;
		background:
			radial-gradient(80% 60% at 50% -10%, rgb(255 206 140 / 0.1), transparent 70%),
			linear-gradient(180deg, #080c18, #0b1326);
		box-shadow:
			inset 0 0 0 1px rgb(200 215 255 / 0.09),
			inset 0 1px 0 rgb(255 230 190 / 0.12),
			0 40px 80px -40px rgb(0 0 0 / 0.9);
	}

	.snow-stage {
		aspect-ratio: 16 / 9;
	}

	/* A lamp just out of frame, top left: the flakes catch its light. */
	.lamp {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(55% 75% at 12% -10%, rgb(255 206 140 / 0.22), transparent 70%),
			radial-gradient(30% 40% at 12% -4%, rgb(255 226 180 / 0.18), transparent 70%);
		pointer-events: none;
	}

	.horizon {
		position: absolute;
		inset: auto 0 0;
		height: 38%;
		background:
			radial-gradient(60% 100% at 50% 100%, rgb(60 90 160 / 0.28), transparent 70%),
			linear-gradient(180deg, transparent, rgb(8 12 24 / 0.6));
		pointer-events: none;
	}

	.lights-stage {
		height: 280px;
		padding: 28px 32px 0;
	}

	.lights-row {
		--string-lights-wire: rgb(126 112 92 / 0.75);
	}

	.lights-floor {
		position: absolute;
		inset: auto 8% 0;
		height: 46%;
		background: radial-gradient(50% 70% at 50% 100%, rgb(255 205 140 / 0.12), transparent 70%);
		pointer-events: none;
	}

	:global(.xm .frost-stage) {
		width: 100%;
	}

	.pane {
		display: grid;
		place-content: center;
		gap: 18px;
		min-height: 440px;
		padding: 64px 22%;
		text-align: center;
		/* A lit room behind the glass: the warm light comes from inside. */
		background:
			radial-gradient(42% 46% at 50% 54%, rgb(255 196 120 / 0.26), transparent 72%),
			radial-gradient(90% 90% at 50% 50%, #121a30, #070b16);
	}

	.pane-line {
		font-family: var(--fx-font-serif);
		font-style: italic;
		font-size: clamp(40px, 5vw, 68px);
		line-height: 0.98;
		letter-spacing: -0.015em;
		color: #fff1d9;
		text-shadow: 0 0 40px rgb(255 200 130 / 0.35);
	}

	.pane-hint {
		font-size: 11.5px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--fx-ink-3);
	}

	.ornament-stage {
		display: flex;
		justify-content: center;
		align-items: flex-start;
		height: 400px;
	}

	.spot {
		position: absolute;
		inset: 0;
		background: radial-gradient(40% 70% at 50% 0%, rgb(255 214 160 / 0.14), transparent 75%);
		pointer-events: none;
	}

	/* Finale */
	.finale {
		margin-top: 160px;
	}

	.finale-body {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}

	.index {
		font-size: 12px;
		letter-spacing: 0.16em;
		color: var(--xm-lamp);
	}

	h2 {
		margin-top: 14px;
		font-size: clamp(44px, 6vw, 88px);
		line-height: 0.95;
		font-weight: 750;
		letter-spacing: -0.04em;
		text-wrap: balance;
	}

	.finale-line {
		margin-top: 20px;
		max-width: 46ch;
		font-size: 16px;
		line-height: 1.55;
		color: var(--fx-ink-2);
	}

	.finale-line a,
	.skip a {
		color: var(--fx-ink);
		text-decoration: underline;
		text-decoration-color: rgb(243 212 160 / 0.45);
		text-underline-offset: 5px;
		white-space: nowrap;
	}

	.finale-line a:hover,
	.skip a:hover {
		text-decoration-color: var(--xm-lamp);
	}

	.gift-stage {
		position: relative;
		display: flex;
		justify-content: center;
		width: 100%;
		margin-top: 56px;
		padding-top: 140px;
	}

	/* The last lamp: a soft column of warm light falling onto the box. */
	.beam {
		position: absolute;
		top: 0;
		bottom: 60px;
		left: 50%;
		width: min(560px, 100%);
		transform: translateX(-50%);
		background: radial-gradient(34% 100% at 50% 0%, rgb(255 214 160 / 0.11), transparent 85%);
		mask-image: linear-gradient(180deg, transparent, #000 35%, #000 70%, transparent);
		pointer-events: none;
	}

	.floor {
		position: absolute;
		left: 50%;
		bottom: -40px;
		width: min(900px, 120%);
		height: 260px;
		transform: translateX(-50%);
		background: radial-gradient(50% 50% at 50% 60%, rgb(255 205 140 / 0.1), transparent 70%);
		transition: opacity 600ms var(--fx-ease);
		opacity: 0.6;
		pointer-events: none;
	}

	.gift-stage.open .floor {
		opacity: 1;
	}

	.skip {
		margin-top: 56px;
		font-size: 14px;
		color: var(--fx-ink-3);
	}

	@media (max-width: 1023px) {
		.chapters {
			gap: 96px;
		}
		.pane {
			padding: 56px 18%;
		}
	}

	@media (max-width: 700px) {
		.wrap {
			padding: 0 16px 88px;
		}
		.chapters {
			gap: 80px;
			margin-top: 48px;
		}
		.snow-stage {
			aspect-ratio: 4 / 3;
		}
		.lights-stage {
			height: 200px;
			padding: 20px 16px 0;
		}
		.pane {
			min-height: 360px;
			padding: 56px 20%;
		}
		.ornament-stage {
			height: 380px;
		}
		.finale {
			margin-top: 112px;
		}
		.gift-stage {
			padding-top: 150px;
		}
	}
</style>
