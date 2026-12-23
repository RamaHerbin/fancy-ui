<script lang="ts">
	import { onMount } from "svelte";
	import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
	import CodeXml from "@lucide/svelte/icons/code-xml";
	import { FRAMEWORK_LABELS, type Framework } from "$lib/frameworks.js";
	import { createFrameworkState } from "$lib/stores/framework.svelte.js";
	import { inView } from "$lib/fancy-ui/_internals/motion/in-view.js";
	import PreviewDemo from "./PreviewDemo.svelte";

	interface Props {
		/** Registry slug of the component on show. */
		entry: { slug: string };
		frameworks: readonly Framework[];
		paused: boolean;
		eager: boolean;
	}

	let { entry, frameworks, paused, eager }: Props = $props();

	const store = createFrameworkState();
	let mounted = $state(false);
	let visible = $state(false);
	onMount(() => (mounted = true));

	const name = $derived(
		entry.slug
			.split("-")
			.map((word) => word[0].toUpperCase() + word.slice(1))
			.join(" ")
	);
	const framework = $derived(
		mounted && frameworks.includes(store.framework) ? store.framework : "svelte"
	);
	const docs = $derived(`View ${FRAMEWORK_LABELS[framework]} code for ${name}`);
</script>

<article
	data-preview-card
	data-ready={mounted || undefined}
	data-scroll="card"
	aria-label={name}
	use:inView={{ once: false, onChange: (inside) => (visible = inside) }}
>
	<div class="face" class:network={entry.slug === "animated-beam"}>
		<PreviewDemo slug={entry.slug} running={visible && !paused} {framework} {eager} />
		<div class="meta">
			<h3>
				<a href="/docs/components/{entry.slug}">
					{name}<ArrowUpRight size={15} strokeWidth={1.6} aria-hidden="true" />
				</a>
			</h3>
			<a class="code" href="/docs/components/{entry.slug}" aria-label={docs} title={docs}>
				<CodeXml size={17} strokeWidth={1.7} aria-hidden="true" />
			</a>
		</div>
	</div>
</article>

<style>
	article {
		min-width: 0;
	}
	.face {
		--lag: 1;
		--rest: min(1, (1 - var(--enter, 1)) * var(--lag));
		--lift: calc(var(--rest) * var(--rest));
		--travel: 12px;
		transform-origin: 50% 0;
		transform: perspective(860px) translateY(calc(var(--travel) * var(--lift)))
			rotateX(calc(-12deg * var(--lift))) scale(calc(1 - 0.045 * var(--lift)));
		opacity: calc(1 - 0.25 * var(--lift));
	}
	/* AnimatedBeam measures between endpoints with getBoundingClientRect.
	   Keep those distances intact, including on resize during a scroll. */
	.network {
		transform: translateY(calc(var(--travel) * var(--lift)));
	}
	article:focus-within .face {
		--lift: 0;
	}
	@media (min-width: 701px) {
		.face {
			--travel: 40px;
		}
	}
	@media (min-width: 701px) and (max-width: 1000px) {
		article:nth-child(even) .face {
			--lag: 1.28;
		}
	}
	@media (min-width: 1001px) {
		article:nth-child(3n + 2) .face {
			--lag: 1.18;
		}
		article:nth-child(3n + 3) .face {
			--lag: 1.42;
		}
	}

	.meta {
		display: flex;
		align-items: center;
		margin: 6px -4px 0 3px;
		gap: 4px;
	}
	h3 {
		margin-right: auto;
		font-size: 15px;
		font-weight: 500;
		letter-spacing: -0.025em;
	}
	a {
		display: flex;
		align-items: center;
		justify-content: center;
	}
	h3 a {
		gap: 5px;
		height: 36px;
	}
	h3 :global(svg) {
		color: var(--fx-ink-3);
		transition: transform 180ms;
	}
	h3 a:hover :global(svg) {
		color: white;
		transform: translate(1px, -1px);
	}
	.code {
		height: 34px;
		width: 34px;
		cursor: pointer;
		color: var(--fx-ink-3);
		border-radius: 9px;
		transition:
			color 180ms,
			background 180ms;
	}
	.code:hover {
		background: var(--fx-card-raised);
		color: var(--fx-ink);
	}
	@media (pointer: coarse) {
		.code {
			height: 42px;
			width: 42px;
		}
	}
</style>
