<script lang="ts">
	import ArrowRight from "@lucide/svelte/icons/arrow-right";
	import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
	import Compass from "@lucide/svelte/icons/compass";
	import { PACKAGE_VERSION } from "$lib/site.js";
	import { inView } from "$lib/fancy-ui/_internals/motion/in-view.js";
	import ParticlePlayground from "./ParticlePlayground.svelte";

	let {
		components,
		paused = false,
		palette = $bindable(0),
	}: { components: number; paused?: boolean; palette?: number } = $props();

	let visible = $state(false);
</script>

<section class="hero" data-scroll="hero" aria-labelledby="home-title">
	<div class="copy">
		<a class="release" href="/docs/getting-started/changelog">
			<span class="version fx-mono">v{PACKAGE_VERSION}</span>
			<span>{components} components</span>
			<ArrowUpRight size={13} aria-hidden="true" />
		</a>
		<h1 id="home-title">
			Interfaces<br />that feel
			<em
				data-decorative
				class:lit={visible && !paused}
				use:inView={{ once: false, onChange: (inside) => (visible = inside) }}
				><span>alive.</span></em
			>
		</h1>
		<p class="lede">
			Open-source animated UI components and inspiration for Svelte 5, React and Vue 3.
		</p>
		<div class="actions">
			<a href="/docs/components" class="primary">
				Browse components <ArrowRight size={16} aria-hidden="true" />
			</a>
			<a href="/inspiration" class="secondary">
				<Compass size={17} strokeWidth={1.7} aria-hidden="true" /> Explore inspiration
			</a>
		</div>
	</div>
	<ParticlePlayground {paused} bind:palette />
	<div class="handoff" aria-hidden="true" data-decorative><span></span></div>
</section>

<style>
	.hero {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-items: center;
		padding-block: clamp(28px, 2.45vw, 38px) clamp(32px, 2.6vw, 40px);
	}

	.copy {
		position: relative;
		z-index: 1;
	}

	.release {
		display: inline-flex;
		align-items: center;
		gap: 9px;
		height: 29px;
		padding: 0 10px 0 12px;
		color: #c2c1cc;
		font-size: 12px;
		font-weight: 450;
		border-radius: 999px;
		background: linear-gradient(105deg, #a899ff0e, #ffffff04);
		box-shadow: inset 0 0 0 1px #ffffff20;
		transition:
			color 180ms,
			box-shadow 180ms;
	}

	.release:hover {
		color: white;
		box-shadow: inset 0 0 0 1px #ffffff40;
	}

	.version {
		display: inline-flex;
		align-items: center;
		gap: 9px;
		font-size: 11.5px;
		color: #e2d9ff;
	}

	.version::before,
	.version::after {
		content: "";
		display: block;
	}
	.version::before {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: #c2a1ff;
		box-shadow: 0 0 9px 1px #a46aff90;
	}
	.version::after {
		width: 1px;
		height: 12px;
		background: var(--fx-hairline-strong);
	}

	h1 {
		margin: 24px 0 0 -0.046em;
		font-size: clamp(56px, 6.65vw, 96px);
		font-weight: 510;
		letter-spacing: -0.049em;
		line-height: 1.01;
	}

	/* A point of light leaves the playground and travels along the gallery edge. */
	.handoff {
		--origin: 75%;
		--t: var(--depart, 0);
		position: absolute;
		pointer-events: none;
		inset: auto 0 -12px;
		height: 23px;
		filter: var(--palette-filter);
		overflow: hidden;
	}
	.handoff span {
		position: absolute;
		inset: 0;
		transform: translateX(calc(var(--origin) - (var(--origin) + 10%) * var(--t)));
		opacity: clamp(0.25, calc(0.25 + 4 * var(--t)), 1);
	}
	.handoff span::before,
	.handoff span::after {
		content: "";
		position: absolute;
	}
	.handoff span::before {
		inset: 11px auto auto -8%;
		height: 1px;
		width: 38%;
		background: linear-gradient(
			90deg,
			transparent,
			#ffbbe5 16%,
			white 21%,
			#ae78ff 32%,
			#60b8ff70 52%,
			transparent
		);
	}
	.handoff span::after {
		inset: 0 auto 0 -8%;
		width: 16%;
		background: radial-gradient(closest-side, #fdebffac, #ba63ff42 30%, transparent);
	}

	em {
		/* Keep the star and the cutout on the dot of the Instrument Serif italic i. */
		--dot-x: 45.3%;
		--dot-y: 9.5%;
		--sheen: linear-gradient(
			110deg,
			transparent 40%,
			#ffffff75 47%,
			white 50%,
			#ffffff60 53%,
			transparent 60%
		);
		position: relative;
		display: inline-block;
		filter: drop-shadow(0 0 0.065em #c689ff70) var(--palette-filter, hue-rotate(0deg));
		font-family: var(--fx-font-serif);
		font-style: italic;
		font-weight: 400;
		font-size: 1.12em;
		line-height: 0.8;
		letter-spacing: -0.034em;
	}

	em span {
		display: block;
		padding-right: 0.11em;
		color: transparent;
		mask-image: radial-gradient(
			circle at var(--dot-x) var(--dot-y),
			transparent 0.066em,
			black 0.075em
		);
		background:
			var(--sheen) 100% 50% / 260% 100% no-repeat,
			var(--spectrum);
		background-clip: text;
	}

	em::before,
	em::after {
		content: "";
		position: absolute;
		pointer-events: none;
	}

	em::before {
		inset: -34% -11% -38% -18%;
		z-index: -1;
		background:
			radial-gradient(ellipse 29% 45% at 30% 53%, #ff438c, transparent),
			radial-gradient(ellipse 33% 48% at 49% 50%, #ab4bff, transparent),
			radial-gradient(ellipse 27% 44% at 70% 53%, #278fff, transparent);
		opacity: 0.2;
	}

	em::after {
		left: var(--dot-x);
		top: var(--dot-y);
		translate: -50% -50%;
		width: 0.265em;
		aspect-ratio: 1;
		background: radial-gradient(white 12%, #f8deff 36%, #d89aff);
		clip-path: polygon(
			50% 0,
			58% 27%,
			65% 35%,
			75% 42%,
			100% 50%,
			75% 58%,
			65% 65%,
			58% 73%,
			50% 100%,
			42% 73%,
			35% 65%,
			25% 58%,
			0 50%,
			25% 42%,
			35% 35%,
			42% 27%
		);
		scale: 0.78;
		rotate: 9deg;
		opacity: 0.85;
	}

	@keyframes sheen {
		30%,
		100% {
			background-position: 0% 50%;
		}
	}

	@keyframes glint {
		5% {
			rotate: 9deg;
		}
		13% {
			scale: 1;
			rotate: 90deg;
			opacity: 1;
		}
		24%,
		100% {
			scale: 0.78;
			rotate: 99deg;
			opacity: 0.85;
		}
	}

	@media (forced-colors: active) {
		em {
			filter: none;
		}
		em span {
			color: CanvasText;
			mask-image: none;
		}
		em::before,
		em::after {
			display: none;
		}
	}

	.lede {
		margin-top: 24px;
		max-width: 425px;
		font-size: 18px;
		line-height: 1.52;
		letter-spacing: -0.015em;
		color: var(--fx-ink-2);
		text-wrap: balance;
	}

	.actions {
		display: flex;
		gap: 12px;
		margin-top: 30px;
	}

	.actions a {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		height: 46px;
		padding: 0 20px;
		gap: 9px;
		border-radius: 11px;
		font-size: 14px;
		font-weight: 540;
		letter-spacing: -0.016em;
		transition:
			background-color 200ms,
			transform 200ms var(--fx-ease);
	}

	.primary {
		background: var(--fx-ink);
		color: var(--fx-canvas);
		box-shadow:
			inset 0 2px 3px #fff,
			inset 0 -2px 3px #0001,
			0 3px 6px #0003;
	}

	.primary:hover {
		background: white;
	}
	.secondary {
		color: #e5e5e8;
		background: #17171b;
		box-shadow:
			inset 0 0 0 1px #ffffff1f,
			inset 0 2px 2px #ffffff08;
	}

	.secondary:hover {
		background: #222228;
	}

	@media (prefers-reduced-motion: no-preference) {
		em.lit {
			--cycle: 5.6s;
			transition: filter 450ms var(--fx-ease);
		}
		em.lit span {
			animation: sheen var(--cycle) linear infinite;
		}
		em.lit::before {
			transition: opacity 400ms var(--fx-ease);
		}
		em.lit::after {
			animation: glint var(--cycle) ease-in-out infinite;
		}
		em.lit:hover::before {
			opacity: 0.34;
		}
		.actions a:active {
			transform: scale(0.97);
		}
		.actions :global(svg) {
			transition: transform 280ms var(--fx-ease);
		}
		.primary:hover :global(svg) {
			transform: translateX(3px);
		}
		.secondary:hover :global(svg) {
			transform: rotate(45deg);
		}
	}

	@media (min-width: 801px) and (max-width: 1050px) {
		.hero {
			grid-template-columns: 53% 47%;
			padding-block: 54px;
		}
		.lede {
			max-width: 350px;
			font-size: 16px;
		}
		.actions {
			gap: 8px;
		}
		.actions a {
			padding-inline: 13px;
			font-size: 13px;
			gap: 6px;
		}
	}

	@media (max-width: 800px) {
		.handoff {
			--origin: 50%;
		}
		.hero {
			grid-template-columns: minmax(0, 1fr);
			gap: 18px;
			padding-block: 34px 22px;
			text-align: center;
		}
		h1 {
			margin-top: 20px;
			font-size: min(14.4vw, 78px);
		}
		.lede {
			margin: 18px auto 0;
			font-size: 16px;
			max-width: 360px;
		}
		.actions {
			justify-content: center;
			margin-top: 22px;
			gap: 9px;
		}
		.actions a {
			font-size: 13px;
			height: 44px;
			padding: 0 13px;
			gap: 6px;
		}
	}

	@media (max-width: 420px) {
		.actions a {
			flex: 1;
			padding-inline: 4px;
			font-size: clamp(11.5px, 3.3vw, 13px);
		}
		.lede {
			font-size: 15px;
		}
	}
</style>
