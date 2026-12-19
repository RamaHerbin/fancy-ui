<!--
	InstallStrip — the install and import lines for the framework the visitor
	picked (shared store, so the preview switch and this one agree).
-->
<script lang="ts">
	import { onDestroy, onMount } from "svelte";
	import Copy from "@lucide/svelte/icons/copy";
	import Check from "@lucide/svelte/icons/check";
	import { FrameworkSwitch } from "$lib/components/site/index.js";
	import { createCopy } from "$lib/fancy-ui/_internals/clipboard.svelte.js";
	import { createFrameworkState } from "$lib/stores/framework.svelte.js";
	import type { Framework } from "$lib/inspiration/types.js";
	import { INSTALL_SNIPPETS } from "$lib/docs/install-snippets.js";
	import {
		PACKAGE_NAME,
		REACT_PACKAGE_NAME,
		VUE_PACKAGE_NAME,
		VUE_PACKAGE_PUBLISHED,
		VUE_PACKAGE_URL,
	} from "$lib/site.js";

	const PACKAGES: Record<Framework, string> = {
		svelte: PACKAGE_NAME,
		react: REACT_PACKAGE_NAME,
		vue: VUE_PACKAGE_NAME,
	};

	const store = createFrameworkState();
	let mounted = $state(false);
	onMount(() => (mounted = true));
	const framework = $derived<Framework>(mounted ? store.framework : "svelte");

	const pkg = $derived(PACKAGES[framework]);
	const installable = $derived(framework !== "vue" || VUE_PACKAGE_PUBLISHED);
	const install = $derived(`pnpm add ${pkg}`);
	// The stylesheet lines the package adds after Tailwind's own import: without them
	// the components render unstyled.
	const stylesheet = $derived(
		INSTALL_SNIPPETS[framework].stylesheet.split("\n").filter((line) => line.includes(pkg))
	);

	const clipboard = createCopy();
	let failed = $state(false);
	let failTimer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		clearTimeout(failTimer);
		failed = !(await clipboard.copy(install));
		if (failed) failTimer = setTimeout(() => (failed = false), 2000);
	}

	onDestroy(() => {
		clipboard.destroy();
		clearTimeout(failTimer);
	});
</script>

<div class="install" data-install>
	<FrameworkSwitch showLogos label="Install framework" class="switcher" />
	<div class="code fx-mono" data-install-line>
		{#if installable}
			<code><span class="prompt" aria-hidden="true">$</span> {install}</code>
			<button type="button" class="copy" onclick={copy} data-state={failed ? "failed" : undefined}>
				{#if clipboard.copied}<Check size={16} aria-hidden="true" />{:else}<Copy
						size={16}
						aria-hidden="true"
					/>{/if}
				<span>{clipboard.copied ? "Copied" : failed ? "Copy failed" : "Copy"}</span>
			</button>
		{:else}
			<p class="soon">
				{pkg} — coming to npm ·
				<a href={VUE_PACKAGE_URL} target="_blank" rel="noopener noreferrer">source on GitHub ↗</a>
			</p>
		{/if}
	</div>
	<p class="import fx-mono">
		<span class="kw">import</span>
		{"{ Button }"} <span class="kw">from</span> <span class="source">"{pkg}";</span>
	</p>
	<p class="import sheet fx-mono" data-install-stylesheet>
		<span class="kw">/* app.css */</span>
		{#each stylesheet as line (line)}
			<span class="line">{line}</span>
		{/each}
	</p>
	<a class="setup" href="/docs/getting-started/installation"
		>Full setup <span aria-hidden="true">↗</span></a
	>
	<span class="sr-only" aria-live="polite"
		>{clipboard.copied ? "Copied to clipboard" : failed ? "Copy failed" : ""}</span
	>
</div>

<style>
	.install {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 16px;
		padding: 20px 20px 24px;
		border-radius: 22px;
		background: linear-gradient(165deg, #191821, var(--fx-card) 74%);
		box-shadow:
			inset 0 1px 0 #ffffff17,
			inset 0 0 0 1px var(--fx-hairline),
			0 14px 44px #0003;
		--rest: calc(1 - var(--enter, 1));
		--lift: calc(var(--rest) * var(--rest));
		transform: translateY(calc(42px * var(--lift))) scale(calc(1 - 0.08 * var(--lift)));
		transform-origin: 50% 0;
	}
	.install:focus-within {
		--rest: 0;
	}
	.install :global(.switcher) {
		justify-self: start;
	}
	.setup {
		grid-column: 2;
		grid-row: 1;
		align-self: center;
		display: inline-flex;
		gap: 7px;
		padding: 0 6px;
		color: var(--fx-ink-2);
		font-size: 13px;
	}
	.setup:hover {
		color: var(--fx-ink);
	}

	.code,
	.import {
		grid-column: 1 / -1;
	}
	.code {
		display: flex;
		align-items: center;
		gap: 12px;
		min-width: 0;
		height: 56px;
		padding: 0 10px 0 18px;
		border-radius: 12px;
		font-size: 13px;
		background: var(--fx-canvas);
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
	}

	code {
		flex: 1;
		font-family: var(--fx-font-mono);
		min-width: 0;
		overflow-x: auto;
		white-space: nowrap;
		color: var(--fx-ink);
	}

	.prompt {
		color: var(--fx-ink-3);
	}

	.copy :global(svg) {
		display: none;
	}
	.copy {
		display: grid;
		place-items: center;
		flex: none;
		height: 34px;
		min-width: 72px;
		padding: 0 12px;
		border-radius: 8px;
		font-family: var(--fx-font-sans);
		font-size: 13px;
		color: var(--fx-ink);
		background: var(--fx-card-raised);
		box-shadow: inset 0 0 0 1px var(--fx-hairline-strong);
		cursor: pointer;
	}

	.copy[data-state="failed"] {
		color: var(--g-amber);
	}

	.soon {
		font-size: 13px;
		color: var(--fx-ink-2);
	}

	.soon a {
		color: var(--fx-ink);
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.import {
		--delay: 1.45;
		--shift: min(1, var(--rest) * var(--delay));
		transform: translateX(calc(18px * var(--shift)));
		padding-left: 18px;
		font-size: 13px;
		color: var(--fx-ink-2);
	}

	.sheet {
		--delay: 2.4;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 16px;
	}

	.source {
		display: inline-block;
	}
	.sheet .line {
		color: var(--fx-ink);
	}

	.kw {
		color: var(--fx-ink-3);
	}

	@media (max-width: 520px) {
		.install {
			padding: 14px;
		}
		.setup {
			font-size: 12px;
		}
		.code {
			font-size: 12.5px;
			padding-left: 14px;
		}
		.soon {
			font-size: 12px;
		}
		.import {
			white-space: normal;
			overflow-wrap: anywhere;
			padding-left: 14px;
			font-size: 12.5px;
		}
	}
	@media (max-width: 424px) {
		.install {
			grid-template-columns: minmax(0, 1fr);
		}
		.install :global(.switcher) {
			justify-self: stretch;
		}
		.setup {
			grid-column: 1;
			grid-row: auto;
			justify-self: start;
			padding-inline: 14px;
		}
	}
	@media (max-width: 374px) {
		.code {
			gap: 6px;
			padding-inline: 10px 6px;
			font-size: 12px;
		}
		.copy {
			min-width: 36px;
			padding: 0;
		}
		.copy :global(svg) {
			display: block;
		}
		.copy span {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.import,
		.setup {
			padding-left: 6px;
		}
	}
</style>
