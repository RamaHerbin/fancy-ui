<script lang="ts">
	import { onDestroy } from "svelte";
	import Sparkles from "@lucide/svelte/icons/sparkles";
	import Sun from "@lucide/svelte/icons/sun";
	import Orbit from "@lucide/svelte/icons/orbit";
	import Moon from "@lucide/svelte/icons/moon";
	import Mountain from "@lucide/svelte/icons/mountain";
	import Plus from "@lucide/svelte/icons/plus";
	import Minus from "@lucide/svelte/icons/minus";
	import RotateCw from "@lucide/svelte/icons/rotate-cw";
	import Copy from "@lucide/svelte/icons/copy";
	import Check from "@lucide/svelte/icons/check";
	import { FlipCard } from "$lib/fancy-ui/flip-card/index.js";
	import { GradientButton } from "$lib/fancy-ui/gradient-button/index.js";
	import { LiquidGlass } from "$lib/fancy-ui/liquid-glass/index.js";
	import { TextRoll } from "$lib/fancy-ui/text-roll/index.js";
	import { PulseBeam } from "$lib/fancy-ui/pulse-beam/index.js";
	import { createCopy } from "$lib/fancy-ui/_internals/clipboard.svelte.js";
	import { PACKAGE_NAME, REACT_PACKAGE_NAME, VUE_PACKAGE_NAME } from "$lib/site.js";
	import type { Framework } from "$lib/inspiration/types.js";
	import BeamDemo from "./BeamDemo.svelte";

	interface Props {
		slug: string;
		running: boolean;
		eager: boolean;
		framework: Framework;
	}
	let { slug, running, eager, framework }: Props = $props();

	const photos = [
		{ icon: Moon, file: "02", name: "Night" },
		{ icon: Mountain, file: "03", name: "Mountain" },
		{ icon: Sun, file: "06", name: "Sunrise" },
		{ icon: Orbit, file: "05", name: "Space" },
	];
	let scene = $state(0);
	let number = $state(128);
	let hue = $state(0);

	const packages = { svelte: PACKAGE_NAME, react: REACT_PACKAGE_NAME, vue: VUE_PACKAGE_NAME };
	const install = $derived(`pnpm add ${packages[framework]}`);
	const clipboard = createCopy();
	let failed = $state(false);
	onDestroy(clipboard.destroy);

	const background = $derived(
		slug === "liquid-glass"
			? `trail/${photos[scene].file}.webp`
			: slug === "animated-beam" || slug === "text-roll"
				? "grid.svg"
				: "dots.svg"
	);
</script>

<div class="stage" data-demo={slug} class:running>
	<img
		class="backdrop"
		src="/landing/{background}"
		alt=""
		width={slug === "liquid-glass" ? 480 : 600}
		height={slug === "liquid-glass" ? 436 : 340}
		loading={eager ? "eager" : "lazy"}
	/>
	{#if slug === "gradient-button"}
		<div class="gradient" style:filter="hue-rotate({hue}deg)" data-decorative>
			<GradientButton
				type="button"
				class="h-[50px] w-[154px] text-[16px] font-medium"
				colors={["#73caff", "#8c7aff", "#c090ff", "#ff8df5", "#ffb5ab"]}
				borderRadius={16}
				duration={3800}
				bgColor="#141124"
				blur={8}
				onclick={() => (hue += 110)}
			>
				<Sparkles size={18} class="mr-2" aria-hidden="true" /> Remix
			</GradientButton>
		</div>
	{:else if slug === "liquid-glass"}
		<LiquidGlass radius={36} scale={-95} blur={3} frost={0.08} containerClass="lens">
			<div class="scenes" role="group" aria-label="Landscape">
				{#each photos as photo, i (photo.file)}
					<button
						type="button"
						aria-label={photo.name}
						aria-pressed={i === scene}
						onclick={() => (scene = i)}
					>
						<photo.icon size={20} strokeWidth={1.8} aria-hidden="true" />
					</button>
				{/each}
			</div>
		</LiquidGlass>
	{:else if slug === "animated-beam"}
		<BeamDemo />
	{:else if slug === "text-roll"}
		<div class="counter">
			<button type="button" aria-label="Decrease" disabled={number === 0} onclick={() => number--}
				><Minus size={16} /></button
			>
			<TextRoll value={String(number)} tabular live="polite" />
			<button type="button" aria-label="Increase" disabled={number === 999} onclick={() => number++}
				><Plus size={16} /></button
			>
		</div>
	{:else if slug === "flip-card"}
		<FlipCard class="photo" trigger="click" label="Alps. Wish you were here. Flip postcard">
			<div class="front"><span>Alps</span><RotateCw size={17} aria-hidden="true" /></div>
			{#snippet back()}
				<div class="back">Wish you were here.</div>
			{/snippet}
		</FlipCard>
	{:else if slug === "pulse-beam"}
		<PulseBeam active={running} variant="outside" radius={16} class="command">
			<button
				type="button"
				class="copy"
				aria-label="Copy {install}"
				onclick={async () => (failed = !(await clipboard.copy(install)))}
			>
				<code>{install}</code>
				{#if clipboard.copied}<Check size={16} />{:else}<Copy size={16} />{/if}
			</button>
		</PulseBeam>
		<span class="status" aria-live="polite"
			>{failed ? "Copy failed" : clipboard.copied ? "Copied" : ""}</span
		>
	{/if}
</div>

<style>
	.stage {
		position: relative;
		isolation: isolate;
		display: grid;
		place-items: center;
		aspect-ratio: 1.86;
		border-radius: 16px;
		overflow: hidden;
		background: var(--fx-card);
	}
	.stage::after {
		content: "";
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
		border-radius: inherit;
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
	}
	.stage:not(.running) :global([data-decorative] *) {
		animation-play-state: paused !important;
	}
	.backdrop {
		position: absolute;
		z-index: -1;
		height: 100%;
		width: 100%;
		object-fit: cover;
	}
	.gradient {
		position: relative;
		transition: filter 480ms var(--fx-ease);
	}
	.gradient::before {
		content: "";
		position: absolute;
		inset: -70px -85px;
		background: radial-gradient(closest-side, #733bf78c, #753dff28 56%, transparent);
		pointer-events: none;
	}
	.gradient :global(.gradient-button) {
		box-shadow:
			0 0 16px #8456ff45,
			0 5px 36px #a762f72b;
	}
	.stage :global(.lens) {
		box-shadow:
			inset 0 0 0 1px #fff6,
			inset 1px 2px 5px #fff6,
			inset 0 -2px 6px #ffffff26,
			0 8px 20px #0003;
		background: #100e2926;
	}
	.scenes {
		display: flex;
		gap: 6px;
		padding: 7px;
	}
	button {
		display: grid;
		place-items: center;
		cursor: pointer;
		border-radius: 50%;
		width: 42px;
		height: 42px;
		color: white;
		transition: background 180ms;
	}
	.scenes button {
		filter: drop-shadow(0 1px 4px #15063080);
	}
	button:hover {
		background: #ffffff19;
	}
	.scenes [aria-pressed="true"] {
		background: #ffffff38;
		box-shadow: inset 0 0 0 1px #fff4;
	}
	[data-demo="animated-beam"] {
		background: radial-gradient(ellipse at center, #1d1930, #101015 70%);
	}
	.counter {
		display: flex;
		align-items: center;
		gap: 22px;
		font-weight: 490;
		font-size: clamp(42px, 4vw, 56px);
		letter-spacing: -0.05em;
	}
	.counter button {
		height: 38px;
		width: 38px;
		background: #202026;
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
	}
	.counter button:hover {
		background: #303037;
	}
	.counter button:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.stage :global(.photo) {
		width: 57%;
		height: auto;
		aspect-ratio: 1.65;
	}
	.front,
	.back {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
		font: italic 28px var(--fx-font-serif);
	}
	.front {
		justify-content: space-between;
		align-items: flex-end;
		padding: 10px 16px;
		background:
			linear-gradient(transparent, #14112688),
			url(/landing/trail/01.webp) center 52% / cover;
	}
	.front :global(svg) {
		margin-bottom: 6px;
	}
	.back {
		background: #edeaf4;
		color: #141124;
	}
	.stage :global(.command) {
		max-width: 90%;
	}
	.copy {
		position: relative;
		display: flex;
		gap: 20px;
		width: auto;
		height: 58px;
		padding: 0 18px;
		border-radius: 16px;
		background: #121119;
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
		font-size: clamp(11px, 0.94vw, 13px);
	}
	.copy:hover {
		background: #191821;
	}
	.status {
		position: absolute;
		top: 72%;
		font-size: 13px;
	}
	@media (prefers-reduced-motion: reduce) {
		.gradient {
			transition: none;
		}
	}
</style>
