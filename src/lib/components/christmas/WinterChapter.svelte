<!--
	WinterChapter — one component of the winter page: its number, name, one
	line, a link to its docs, and its live stage. `flip` puts the stage on the
	left from the desktop breakpoint, so the five rows read as a walk down the
	page rather than a grid.
-->
<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		index: string;
		name: string;
		slug: string;
		line: string;
		flip?: boolean;
		/** The live component. */
		stage: Snippet;
		/** Optional controls, shown under the copy. */
		controls?: Snippet;
	}

	let { index, name, slug, line, flip = false, stage, controls }: Props = $props();
</script>

<article class="chapter" class:flip aria-labelledby="xm-{slug}">
	<div class="copy">
		<p class="index fx-mono" aria-hidden="true">{index}</p>
		<h3 id="xm-{slug}">{name}</h3>
		<p class="line">{line}</p>
		{#if controls}<div class="controls">{@render controls()}</div>{/if}
		<a class="docs" href="/docs/components/{slug}">{name} docs <span aria-hidden="true">→</span></a>
	</div>
	<div class="stage-slot">{@render stage()}</div>
</article>

<style>
	.chapter {
		display: grid;
		grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
		gap: 56px;
		align-items: center;
	}

	.chapter.flip {
		grid-template-columns: minmax(0, 8fr) minmax(0, 4fr);
	}

	.chapter.flip .copy {
		order: 2;
	}

	.index {
		font-size: 12px;
		letter-spacing: 0.16em;
		color: var(--xm-lamp, #f3d4a0);
	}

	h3 {
		margin-top: 14px;
		font-size: 40px;
		line-height: 1;
		font-weight: 700;
		letter-spacing: -0.03em;
	}

	.line {
		margin-top: 16px;
		max-width: 34ch;
		font-size: 16px;
		line-height: 1.55;
		color: var(--fx-ink-2);
	}

	.controls {
		margin-top: 24px;
	}

	.docs {
		display: inline-block;
		margin-top: 24px;
		font-size: 14px;
		color: var(--fx-ink);
		text-decoration: underline;
		text-decoration-color: rgb(243 212 160 / 0.45);
		text-decoration-thickness: 1px;
		text-underline-offset: 6px;
		transition: text-decoration-color 180ms var(--fx-ease);
	}

	.docs:hover {
		text-decoration-color: var(--xm-lamp, #f3d4a0);
	}

	.stage-slot {
		min-width: 0;
	}

	@media (max-width: 1023px) {
		.chapter,
		.chapter.flip {
			grid-template-columns: minmax(0, 1fr);
			gap: 28px;
		}
		.chapter.flip .copy {
			order: 0;
		}
		h3 {
			font-size: 34px;
		}
	}
</style>
