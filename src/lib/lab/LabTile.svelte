<!--
	One index tile. The experiment is mounted only while the tile is near the
	viewport (one screen of margin) and unmounted when it leaves, so a long
	index never runs more than a screenful of loops; the host further marks it
	inactive while it is not actually on screen.
-->
<script lang="ts">
	import ExperimentHost from "./ExperimentHost.svelte";
	import { defaultControls } from "./registry.js";
	import type { ExperimentEntry } from "./types.js";

	let { entry, reducedMotion }: { entry: ExperimentEntry; reducedMotion: boolean } = $props();

	const meta = $derived(entry.meta);
	const controls = $derived(defaultControls(meta));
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

<article class="tile" data-lab-tile={meta.slug}>
	<div class="frame">
		<!-- Inert: an experiment's own buttons stay out of the index's tab order. -->
		<div class="viewport" bind:this={frame} inert>
			{#if near}
				<ExperimentHost
					slug={meta.slug}
					{controls}
					{reducedMotion}
					active={true}
					stage={meta.background === "own" ? null : meta.background}
				/>
			{/if}
		</div>
		<!-- Pointer shortcut only; the name below is the one link keyboards and readers get. -->
		<a class="cover" href="/_lab/{meta.slug}" tabindex="-1" aria-hidden="true"></a>
	</div>
	<div class="caption">
		<a class="name" href="/_lab/{meta.slug}">{meta.name}</a>
		{#if entry.sample}<span class="badge">sample</span>{/if}
		<span class="facts">{meta.styleFamily} · {meta.technique}</span>
	</div>
</article>

<style>
	.tile {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}
	.frame {
		position: relative;
		border: 1px solid var(--lab-rule);
		border-radius: 2px;
		overflow: hidden;
	}
	.cover {
		position: absolute;
		inset: 0;
	}
	.tile:has(.name:focus-visible) .frame {
		border-color: var(--lab-fg);
	}
	.viewport {
		position: relative;
		aspect-ratio: 4 / 3;
	}
	.caption {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 10px;
	}
	.name {
		color: var(--lab-fg);
		text-decoration: none;
	}
	.name:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.badge {
		border: 1px solid var(--lab-rule);
		padding: 0 4px;
		color: var(--lab-dim);
		font-size: 10px;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	.facts {
		flex-basis: 100%;
		color: var(--lab-dim);
	}
</style>
