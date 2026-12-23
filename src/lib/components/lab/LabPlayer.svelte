<!--
	The stage of a reference's page. At rest it shows our drawn surface and a
	Play button, or the still we are licensed to host. Play creates the
	publisher's own player in a sandboxed iframe: nothing is requested from
	their site before that click, and the link to the original never goes away.

	A cross-origin iframe reports no usable error, so failure is either the
	player saying so or silence for LOAD_TIMEOUT_MS. A player that turns up
	late still replaces the message.
-->
<script lang="ts">
	import { onMount, tick } from "svelte";
	import { embedFor, readEmbedMessage } from "$lib/lab/embed.js";
	import type { Reference } from "$lib/lab/types.js";
	import LabSurface from "./LabSurface.svelte";

	interface Props {
		entry: Reference;
		/** The visitor already pressed Play on the card that led here. */
		autoplay?: boolean;
	}

	let { entry, autoplay = false }: Props = $props();

	const LOAD_TIMEOUT_MS = 12_000;

	const embed = $derived(embedFor(entry.sourceUrl));
	let phase = $state<"idle" | "loading" | "ready" | "failed">("idle");
	let height = $state(0);
	let frame: HTMLIFrameElement | undefined = $state();
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function play() {
		phase = "loading";
		clearTimeout(timer);
		timer = setTimeout(() => {
			if (phase === "loading") phase = "failed";
		}, LOAD_TIMEOUT_MS);
		await tick();
		// Play is gone: keep keyboard focus where the player will be.
		frame?.focus({ preventScroll: true });
	}

	onMount(() => {
		if (autoplay && embed) void play();
		return () => clearTimeout(timer);
	});

	function onMessage(event: MessageEvent) {
		if (!embed || !frame || event.origin !== embed.origin || event.source !== frame.contentWindow)
			return;
		const message = readEmbedMessage(event.data);
		if (!message) return;
		if (message.type === "resize") height = message.height;
		else {
			clearTimeout(timer);
			phase = message.type;
		}
	}
</script>

<svelte:window onmessage={onMessage} />

<div class="lp" data-player={embed ? phase : "still"} style:--tint={entry.tint}>
	<LabSurface {entry} />

	{#if entry.media}
		<figure>
			<img
				src={entry.media.src}
				width={entry.media.width}
				height={entry.media.height}
				alt={entry.media.alt}
			/>
			<figcaption class="fx-mono">
				{entry.media.credit},
				<a href={entry.media.licenseUrl} target="_blank" rel="noopener noreferrer"
					>{entry.media.license} licence</a
				>
			</figcaption>
		</figure>
	{:else if embed}
		{#if phase === "idle"}
			<div class="rest">
				<button type="button" class="play" onclick={play}>
					<svg viewBox="0 0 12 12" width="13" height="13" aria-hidden="true">
						<path d="M2.5 1.2v9.6L10.8 6z" fill="currentColor" />
					</svg>
					Play the original post
				</button>
				<p>
					Loads {embed.provider}’s own player. Nothing is requested from {embed.provider} until you press
					play.
				</p>
			</div>
		{:else}
			{#if phase !== "ready"}
				<p class="status" role="status">
					{#if phase === "loading"}
						Loading the post from {embed.provider}…
					{:else}
						The post did not load here.
						<a href={entry.sourceUrl} target="_blank" rel="noopener noreferrer"
							>View it on {embed.provider} <span aria-hidden="true">↗</span></a
						>
					{/if}
				</p>
			{/if}
			<iframe
				bind:this={frame}
				src={embed.src}
				title="{entry.title} by {entry.creator}, on {embed.provider}"
				class:shown={phase === "ready"}
				style:max-width="{embed.maxWidth}px"
				style:height={height ? `${height}px` : undefined}
				sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
				allow="fullscreen; picture-in-picture; encrypted-media"
				allowfullscreen
			></iframe>
		{/if}
	{:else}
		<div class="rest"><p>No preview for this one. The original is one click away.</p></div>
	{/if}
</div>

<style>
	.lp {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 520px;
		padding: 32px;
		overflow: hidden;
		border-radius: 24px;
		background: var(--fx-card);
	}

	.lp::after {
		content: "";
		position: absolute;
		inset: 0;
		border-radius: inherit;
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
		pointer-events: none;
	}

	.lp > :global(:not(.ls)) {
		position: relative;
	}

	/* A loaded post is tall and scales the drawing up with it: step back. */
	.lp[data-player="ready"] > :global(.ls) {
		opacity: 0.25;
	}

	.rest {
		display: grid;
		justify-items: center;
		gap: 16px;
		text-align: center;
	}

	.rest p,
	.status {
		max-width: 38ch;
		padding: 8px 14px;
		border-radius: 12px;
		font-size: 13px;
		line-height: 1.5;
		color: var(--fx-ink-2);
		background: rgb(11 11 14 / 0.78);
	}

	.status {
		grid-area: 1 / 1;
		z-index: 1;
	}
	.status a {
		color: var(--fx-ink);
		text-decoration: underline;
		text-underline-offset: 4px;
	}

	.play {
		display: inline-flex;
		align-items: center;
		gap: 12px;
		height: 56px;
		padding: 0 26px 0 22px;
		border-radius: 999px;
		font-size: 15.5px;
		font-weight: 550;
		letter-spacing: -0.01em;
		color: var(--fx-canvas);
		background: var(--fx-ink);
		box-shadow: 0 0 60px -4px color-mix(in oklab, var(--tint) 75%, transparent);
		cursor: pointer;
		transition: box-shadow 260ms var(--fx-ease);
	}
	.play:hover {
		box-shadow: 0 0 84px 2px color-mix(in oklab, var(--tint) 85%, transparent);
	}

	/* Kept in the layout, transparent, until the player says it has drawn. */
	iframe {
		grid-area: 1 / 1;
		width: 100%;
		height: 480px;
		border: 0;
		border-radius: 13px;
		opacity: 0;
		color-scheme: normal;
	}
	iframe.shown {
		opacity: 1;
	}
	iframe:focus-visible {
		outline: 1px solid var(--fx-ink);
		outline-offset: 4px;
	}

	figure {
		width: min(100%, 720px);
	}
	img {
		display: block;
		width: 100%;
		height: auto;
		border-radius: 14px;
		box-shadow:
			0 0 0 1px var(--fx-hairline-strong),
			0 30px 70px -20px color-mix(in oklab, var(--tint) 45%, transparent);
	}
	figcaption {
		width: fit-content;
		margin-top: 14px;
		padding: 4px 10px;
		border-radius: 8px;
		font-size: 11px;
		color: var(--fx-ink-2);
		background: rgb(11 11 14 / 0.78);
	}
	figcaption a {
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	@media (max-width: 700px) {
		.lp {
			min-height: 380px;
			padding: 14px;
			border-radius: 18px;
		}
		.play {
			height: 52px;
			font-size: 15px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.play {
			transition: none;
		}
	}
</style>
