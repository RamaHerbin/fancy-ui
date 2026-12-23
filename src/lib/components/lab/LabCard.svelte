<!--
	One reference in the Lab grid: typography on a drawn surface, no third-party
	media. The title is the card's one link, stretched over it through
	`::after`; Save and Play are its siblings, raised above it, so nothing
	interactive is nested in the link.

	Play is a link too: a plain click opens the detail page and asks it to load
	the player at once (in history state, so a shared URL or a reload never
	does). Without JS, or in a new tab, it simply opens the page.

	The saved state comes from localStorage, so the pressed look is applied
	after mount: the prerendered markup is always "not saved".
-->
<script lang="ts">
	import { onMount } from "svelte";
	import { goto } from "$app/navigation";
	import { embedFor } from "$lib/lab/embed.js";
	import { INTERACTION_LABELS, type Reference } from "$lib/lab/types.js";
	import LabSurface from "./LabSurface.svelte";
	import { byline, cardTags } from "./labels.js";

	interface Props {
		entry: Reference;
		saved: boolean;
		onToggleSaved: (entry: Reference) => void;
	}

	let { entry, saved, onToggleSaved }: Props = $props();

	let mounted = $state(false);
	onMount(() => (mounted = true));

	const pressed = $derived(mounted && saved);
	const href = $derived(`/lab/${entry.slug}`);
	const playable = $derived(embedFor(entry.sourceUrl) !== null);

	function play(event: MouseEvent) {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return;
		event.preventDefault();
		void goto(href, { state: { play: entry.slug } });
	}
</script>

<article
	class="lc"
	data-slug={entry.slug}
	data-interactions={entry.interactionTags.join(" ")}
	data-saved={pressed || undefined}
	style:--tint={entry.tint}
>
	<span class="halo" aria-hidden="true"></span>
	<div class="face">
		<LabSurface {entry} />
		<span class="shade" aria-hidden="true"></span>

		<div class="top">
			<span class="kind fx-mono">{INTERACTION_LABELS[entry.interactionTags[0]]}</span>
			<button
				type="button"
				class="save"
				aria-pressed={pressed}
				aria-label="Save {entry.title}"
				onclick={() => onToggleSaved(entry)}
			>
				<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
					<path
						d="M4 2.5h8v11l-4-2.8-4 2.8z"
						fill={pressed ? "currentColor" : "none"}
						stroke="currentColor"
						stroke-width="1.4"
						stroke-linejoin="round"
					/>
				</svg>
			</button>
		</div>

		<div class="text">
			<h3><a {href} class="stretched">{entry.title}</a></h3>
			<p class="by">by {byline(entry)}</p>
			<p class="summary">{entry.summary}</p>
			<div class="foot">
				<span class="tags fx-mono">
					{#each cardTags(entry) as tag (tag)}<span>{tag}</span>{/each}
				</span>
				{#if playable}
					<a class="go play fx-mono" {href} aria-label="Play {entry.title}" onclick={play}>
						<svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true">
							<path d="M2.5 1.2v9.6L10.8 6z" fill="currentColor" />
						</svg>
						Play
					</a>
				{:else}
					<span class="go fx-mono" aria-hidden="true">Open <span>→</span></span>
				{/if}
			</div>
		</div>
	</div>
</article>

<style>
	.lc {
		position: relative;
		display: flex;
		min-width: 0;
	}

	/* The tile's own light, blurred behind it. Hidden at rest. */
	.halo {
		position: absolute;
		inset: -4px;
		border-radius: 24px;
		background: color-mix(in oklab, var(--tint) 58%, transparent);
		filter: blur(26px);
		opacity: 0;
		transition: opacity 420ms var(--fx-ease);
		pointer-events: none;
	}

	.face {
		position: relative;
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 72px;
		min-width: 0;
		min-height: 340px;
		overflow: hidden;
		border-radius: 20px;
		background: var(--fx-card);
	}

	/* The hairline sits above the surface, which paints edge to edge. */
	.face::after {
		content: "";
		position: absolute;
		inset: 0;
		border-radius: inherit;
		box-shadow:
			inset 0 0 0 1px var(--fx-hairline),
			inset 0 1px 0 rgb(242 241 236 / 0.06);
		pointer-events: none;
		transition: box-shadow 320ms var(--fx-ease);
	}

	/* Keeps the text on a calm ground whatever the pattern does. */
	.shade {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			to top,
			rgb(11 11 14 / 0.96) 24%,
			rgb(11 11 14 / 0.74) 48%,
			transparent 82%
		);
	}

	.top,
	.text {
		position: relative;
		padding: 18px 20px;
	}

	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-bottom: 0;
	}

	.kind {
		padding: 4px 9px;
		border-radius: 999px;
		font-size: 11px;
		letter-spacing: 0.02em;
		color: var(--fx-ink);
		background: rgb(11 11 14 / 0.66);
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
	}

	.save {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		margin: -4px -6px -4px 0;
		border-radius: 10px;
		color: var(--fx-ink-2);
		background: rgb(11 11 14 / 0.66);
		cursor: pointer;
		transition: color 180ms var(--fx-ease);
	}
	.save:hover,
	.save[aria-pressed="true"] {
		color: var(--fx-ink);
	}

	h3 {
		font-size: 26px;
		line-height: 1.08;
		font-weight: 600;
		letter-spacing: -0.032em;
		text-wrap: balance;
	}

	.stretched::after {
		content: "";
		position: absolute;
		/* From .text up over the whole face, which clips it. */
		inset: -600px 0 0;
		z-index: 1;
	}
	/* The ring is drawn on the card, not around the words. */
	.stretched:focus-visible {
		outline: none;
	}

	.by {
		margin-top: 8px;
		font-size: 13.5px;
		color: var(--fx-ink-2);
	}

	.summary {
		max-width: 46ch;
		margin-top: 10px;
		font-size: 13.5px;
		line-height: 1.5;
		color: var(--fx-ink-2);
	}

	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 30px;
		margin-top: 16px;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 12px;
		font-size: 11px;
		letter-spacing: 0.02em;
		color: var(--fx-ink-3);
	}

	.go {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 7px;
		height: 30px;
		padding: 0 12px;
		border-radius: 999px;
		font-size: 11.5px;
		color: var(--fx-ink-2);
		transition:
			color 200ms var(--fx-ease),
			background-color 200ms var(--fx-ease),
			box-shadow 200ms var(--fx-ease);
	}
	.play {
		position: relative;
		z-index: 2;
		color: var(--fx-ink);
		background: rgb(242 241 236 / 0.07);
		box-shadow: inset 0 0 0 1px var(--fx-hairline-strong);
	}
	.play svg {
		color: var(--tint);
		transition: color 200ms var(--fx-ease);
	}

	@media (hover: hover) {
		.lc:hover .halo {
			opacity: 0.5;
		}
		.lc:hover .face::after {
			box-shadow:
				inset 0 0 0 1px color-mix(in oklab, var(--tint) 48%, var(--fx-hairline-strong)),
				inset 0 1px 0 rgb(242 241 236 / 0.1);
		}
		.lc:hover .go {
			color: var(--fx-ink);
		}
		.play:hover {
			color: var(--fx-canvas) !important;
			background: var(--fx-ink);
			box-shadow: 0 0 20px -2px color-mix(in oklab, var(--tint) 70%, transparent);
		}
		.play:hover svg {
			color: var(--fx-canvas);
		}
	}

	.lc:has(.stretched:focus-visible) .halo {
		opacity: 0.6;
	}
	.lc:has(.stretched:focus-visible) .face {
		outline: 1px solid var(--fx-ink);
		outline-offset: 3px;
	}

	/* Touch: the same look, 44 px targets. */
	@media (pointer: coarse) {
		.save::before,
		.play::before {
			content: "";
			position: absolute;
			inset: -7px;
		}
	}

	@media (max-width: 700px) {
		.face {
			min-height: 300px;
			gap: 56px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.halo,
		.face::after,
		.save,
		.go,
		.play svg {
			transition: none;
		}
	}
	:global(html[data-motion="paused"]) .lc :is(.halo, .save, .go),
	:global(html[data-motion="paused"]) .lc .face::after {
		transition: none;
	}
</style>
