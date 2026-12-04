<!--
	WinterHero — the first screen of /christmas: snow with depth behind the
	title, a string of warm lights along the top edge (the scene's one light
	source), and three glass ornaments hanging from that edge that the visitor
	can push, drag or swing with the keyboard.

	Every loop stops when `paused` (the site's motion switch or the OS setting):
	the snow holds, the bulbs stay lit, the ornaments hang still until touched.
-->
<script lang="ts">
	import { Snowfall } from "$lib/fancy-ui/snowfall/index.js";
	import { StringLights } from "$lib/fancy-ui/string-lights/index.js";
	import { Ornament } from "$lib/fancy-ui/ornament/index.js";
	import { Button } from "$lib/fancy-ui/button/index.js";

	interface Props {
		paused?: boolean;
	}

	let { paused = false }: Props = $props();

	let width = $state(0);
	// One drape every ~380 px and a bulb every ~70 px, whatever the width.
	const swags = $derived(Math.max(1, Math.round((width || 1280) / 420)));
	const count = $derived(Math.max(swags * 4, Math.round((width || 1280) / 84 / swags) * swags));

	const ORNAMENTS = [
		{
			key: "gold",
			color: "#c9a24a",
			finish: "gloss",
			band: "none",
			label: "Swing the gold ornament",
			seed: 2,
		},
		{
			key: "ink",
			color: "#22355f",
			finish: "gloss",
			band: "stripe",
			label: "Swing the blue ornament",
			seed: 5,
		},
		{
			key: "frost",
			color: "#b9c0cc",
			finish: "glitter",
			band: "none",
			label: "Swing the silver ornament",
			seed: 3,
		},
	] as const;
</script>

<section class="hero" aria-labelledby="xm-title" bind:clientWidth={width}>
	<div class="sky" aria-hidden="true"></div>
	<Snowfall
		density={24}
		speed={0.65}
		wind={0.12}
		depth={0.7}
		size={0.9}
		glow={0.7}
		seed={12}
		{paused}
	/>
	<div class="fade" aria-hidden="true"></div>

	<div class="strand" data-decorative>
		<StringLights
			{count}
			{swags}
			sag={44}
			size={13}
			glow={0.75}
			colors={["#ffe0ad", "#f6c67e"]}
			pattern="wave"
			speed={paused ? 0 : 0.45}
		/>
	</div>

	<div class="copy">
		<p class="eyebrow fx-mono">Winter edition</p>
		<h1 id="xm-title">Five lights <span class="serif">for a long night.</span></h1>
		<p class="lede">
			Snow, string lights, frost, a glass ornament and a gift box. Five winter components for React,
			Svelte and Vue, all live on this page.
		</p>
		<div class="ctas">
			<Button
				href="#xm-kit"
				size="lg"
				class="bg-[var(--xm-lamp)] text-[#1a1408] shadow-[0_0_32px_-8px_rgb(255_205_140/0.7)] hover:bg-[#fbe4bd]"
			>
				See the five
			</Button>
			<Button href="#xm-gift" variant="outline" size="lg">Skip to the gift</Button>
		</div>
	</div>

	<!-- After the copy in the DOM, so the title and the calls to action come
	     first in the tab order; placed at the top right by CSS. -->
	<div class="baubles">
		{#each ORNAMENTS as o (o.key)}
			<div class="bauble b-{o.key}">
				<Ornament
					color={o.color}
					finish={o.finish}
					band={o.band}
					label={o.label}
					seed={o.seed}
					size={o.key === "gold" ? 150 : o.key === "ink" ? 96 : 72}
					threadLength={o.key === "gold" ? 190 : o.key === "ink" ? 330 : 96}
					swing={paused ? 0 : 0.16}
					glow={0.55}
				/>
			</div>
		{/each}
	</div>
</section>

<style>
	.hero {
		position: relative;
		isolation: isolate;
		overflow: clip;
		display: flex;
		align-items: flex-end;
		min-height: clamp(640px, 92vh, 860px);
		padding: 0 40px 88px;
	}

	/* The sky: near-black at the top, a cold ink-blue toward the ground, and the
	   warm wash the strand throws down onto it. */
	.sky {
		position: absolute;
		inset: 0;
		z-index: -1;
		background:
			radial-gradient(80% 52% at 50% -8%, rgb(255 206 140 / 0.2), transparent 72%),
			radial-gradient(120% 70% at 50% 120%, rgb(36 58 110 / 0.42), transparent 70%),
			linear-gradient(180deg, #05070d 0%, #070b16 55%, #0a1122 100%);
	}

	/* The hero melts into the page's night instead of ending on a hard edge. */
	.fade {
		position: absolute;
		inset: auto 0 0;
		height: 180px;
		z-index: 1;
		background: linear-gradient(180deg, transparent, var(--xm-night, #05070d));
		pointer-events: none;
	}

	.strand {
		position: absolute;
		top: -6px;
		inset-inline: -12px;
		z-index: 3;
		pointer-events: none;
		--string-lights-wire: rgb(126 112 92 / 0.7);
	}

	.baubles {
		position: absolute;
		top: 0;
		right: 4%;
		z-index: 2;
		display: flex;
		align-items: flex-start;
		gap: 0;
	}

	.bauble {
		margin-inline: -18px;
	}

	.copy {
		position: relative;
		z-index: 2;
		max-width: 1360px;
		width: 100%;
		margin: 0 auto;
	}

	.eyebrow {
		font-size: 12px;
		letter-spacing: 0.16em;
		color: var(--xm-lamp);
	}

	h1 {
		margin-top: 22px;
		max-width: 10.5ch;
		font-size: clamp(56px, 8.4vw, 128px);
		line-height: 0.92;
		font-weight: 750;
		letter-spacing: -0.045em;
		text-wrap: balance;
		text-shadow: 0 0 60px rgb(255 214 160 / 0.12);
	}

	.serif {
		display: block;
		font-family: var(--fx-font-serif);
		font-style: italic;
		font-weight: 400;
		font-size: 1.04em;
		letter-spacing: -0.02em;
		color: transparent;
		background: linear-gradient(180deg, #fff3dc 10%, #f3d4a0 60%, #c99a5a 100%);
		-webkit-background-clip: text;
		background-clip: text;
		padding-right: 0.08em;
	}

	.lede {
		margin-top: 28px;
		max-width: 46ch;
		font-size: 17px;
		line-height: 1.55;
		color: var(--fx-ink-2);
	}

	.ctas {
		display: flex;
		flex-wrap: wrap;
		gap: 14px;
		margin-top: 32px;
	}

	@media (max-width: 1239px) {
		.b-frost {
			display: none;
		}
	}

	@media (max-width: 1023px) {
		.baubles {
			right: 2%;
			transform: scale(0.82);
			transform-origin: top right;
		}
	}

	@media (max-width: 700px) {
		.hero {
			min-height: 0;
			padding: 300px 16px 64px;
		}
		.baubles {
			right: 0;
			transform: scale(0.72);
		}
		.b-ink {
			display: none;
		}
		.lede {
			font-size: 15.5px;
		}
		.ctas {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 12px;
		}
		.ctas :global(a) {
			width: 100%;
			padding-inline: 10px;
		}
	}
</style>
