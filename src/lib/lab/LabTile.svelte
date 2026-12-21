<!--
	One index tile: the live experiment in a rounded frame, a one-line caption
	under it and, on hover or focus, a soft halo in the experiment's own tint.

	The experiment is mounted only while the tile is near the viewport (one
	screen of margin) and unmounted when it leaves, so a long index never runs
	more than a screenful of loops; the host further marks it inactive while it
	is not actually on screen. The whole tile is one link; the experiment
	inside is inert, so its own buttons stay out of the tab order.
-->
<script lang="ts">
	import ExperimentHost from "./ExperimentHost.svelte";
	import { defaultControls } from "./registry.js";
	import type { ExperimentEntry } from "./types.js";

	let { entry, reducedMotion }: { entry: ExperimentEntry; reducedMotion: boolean } = $props();

	const meta = $derived(entry.meta);
	const controls = $derived(defaultControls(meta));
	const credit = $derived(meta.credits?.[0]);
	const creditLine = $derived(
		credit ? `Inspired by ${credit.title}${credit.author ? ` by ${credit.author}` : ""}` : ""
	);
	let frame: HTMLDivElement | undefined = $state();
	let near = $state(false);

	$effect(() => {
		if (!frame) return;
		const io = new IntersectionObserver(
			(records) => {
				const last = records.at(-1);
				if (last) near = last.isIntersecting;
			},
			{ rootMargin: "100% 0px" }
		);
		io.observe(frame);
		return () => io.disconnect();
	});
</script>

<article class="tile" data-lab-tile={meta.slug} style:--tint={meta.tint ?? "#f2f1ec"}>
	<a
		class="link"
		href="/lab/{meta.slug}"
		aria-labelledby="lab-tile-{meta.slug}"
		aria-describedby="lab-tile-{meta.slug}-about"
	>
		<div class="well">
			<span class="halo" aria-hidden="true"></span>
			<div class="frame">
				<div class="viewport" bind:this={frame} inert>
					{#if near}
						<ExperimentHost
							slug={meta.slug}
							{controls}
							{reducedMotion}
							active={true}
							stage={meta.background === "own" ? null : meta.background}
							fallback={meta.summary}
						/>
					{/if}
				</div>
				<span class="open fx-mono" aria-hidden="true">Open <span class="arrow">→</span></span>
			</div>
		</div>
		<span class="caption">
			<span class="name" id="lab-tile-{meta.slug}">{meta.name}</span>
			{#if entry.sample}<span class="badge fx-mono">sample</span>{/if}
			<span class="facts fx-mono">{meta.styleFamily} · {meta.technique}</span>
		</span>
	</a>
	<p class="about" id="lab-tile-{meta.slug}-about">
		<span class="visually-hidden">{meta.summary}</span>
		{#if credit}
			<span class="credit fx-mono">{creditLine}</span>
		{/if}
	</p>
</article>

<style>
	.tile {
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.link {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 10px;
		color: inherit;
		text-decoration: none;
		border-radius: 20px;
	}

	/* The halo: the tile's own hue, blurred behind the frame. Hidden at rest,
	   so the index costs nothing until a tile is pointed at. */
	.well {
		position: relative;
	}
	.halo {
		position: absolute;
		inset: -6px;
		z-index: 0;
		border-radius: 26px;
		background: color-mix(in oklab, var(--tint) 62%, transparent);
		filter: blur(26px);
		opacity: 0;
		transition: opacity 420ms var(--fx-ease);
		pointer-events: none;
	}

	.frame {
		position: relative;
		z-index: 1;
		display: block;
		overflow: hidden;
		border-radius: 20px;
		background: var(--fx-card);
		box-shadow: 0 1px 0 0 rgb(255 255 255 / 0.03);
		transition: box-shadow 320ms var(--fx-ease);
	}
	.viewport {
		position: relative;
		display: block;
		aspect-ratio: 4 / 3;
	}
	/* The hairline sits above the experiment, which paints edge to edge. */
	.frame::after {
		content: "";
		position: absolute;
		inset: 0;
		z-index: 2;
		border-radius: inherit;
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
		pointer-events: none;
		transition: box-shadow 320ms var(--fx-ease);
	}

	.open {
		position: absolute;
		z-index: 3;
		right: 12px;
		bottom: 12px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 5px 10px;
		border-radius: 999px;
		font-size: 11px;
		letter-spacing: 0.04em;
		color: var(--fx-ink);
		background: rgb(12 12 15 / 0.72);
		box-shadow: inset 0 0 0 1px var(--fx-hairline-strong);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
		opacity: 0;
		translate: 0 4px;
		transition:
			opacity 240ms var(--fx-ease),
			translate 240ms var(--fx-ease);
	}

	.caption {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 2px 10px;
		padding: 0 4px;
	}
	.name {
		font-size: 14px;
		font-weight: 500;
		letter-spacing: -0.01em;
		color: var(--fx-ink);
	}
	.facts {
		margin-left: auto;
		font-size: 11px;
		letter-spacing: 0.02em;
		text-transform: lowercase;
		color: var(--fx-ink-3);
	}
	.badge {
		padding: 0 6px;
		border-radius: 999px;
		font-size: 10px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--fx-ink-3);
		box-shadow: inset 0 0 0 1px var(--fx-hairline-strong);
	}

	.about {
		position: relative;
		z-index: 1;
		margin: 3px 0 0;
		padding: 0 4px;
	}
	.credit {
		display: block;
		font-size: 11px;
		line-height: 1.45;
		color: var(--fx-ink-4);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* Lit: hover with a real pointer, or keyboard focus. */
	@media (hover: hover) {
		.link:hover .halo {
			opacity: 0.72;
		}
		.link:hover .frame::after {
			box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--tint) 45%, var(--fx-hairline-strong));
		}
		.link:hover .open {
			opacity: 1;
			translate: 0 0;
		}
	}
	.link:focus-visible {
		outline: none;
	}
	.link:focus-visible .halo {
		opacity: 0.8;
	}
	.link:focus-visible .frame {
		box-shadow:
			0 0 0 2px var(--fx-canvas),
			0 0 0 3px var(--fx-ink),
			0 0 22px 2px color-mix(in oklab, var(--tint) 55%, transparent);
	}
	.link:focus-visible .open {
		opacity: 1;
		translate: 0 0;
	}
	/* Touch: no hover, so the way in is always shown. */
	@media (hover: none) {
		.open {
			opacity: 1;
			translate: 0 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.halo,
		.frame,
		.frame::after,
		.open {
			transition: none;
		}
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
