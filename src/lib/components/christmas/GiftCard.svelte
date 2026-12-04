<!--
	GiftCard — what rises out of the gift box: the install line for each of
	the three packages, each with its own copy button, and the way into the
	docs. Inert until the box opens (GiftReveal handles that).
-->
<script lang="ts">
	import { onDestroy } from "svelte";
	import { createCopy } from "$lib/fancy-ui/_internals/clipboard.svelte.js";
	import { PACKAGE_NAME, REACT_PACKAGE_NAME, VUE_PACKAGE_NAME } from "$lib/site.js";

	const LINES = [
		{ id: "svelte", label: "Svelte", command: `pnpm add ${PACKAGE_NAME}` },
		{ id: "react", label: "React", command: `pnpm add ${REACT_PACKAGE_NAME}` },
		{ id: "vue", label: "Vue", command: `pnpm add ${VUE_PACKAGE_NAME}` },
	] as const;

	const clipboard = createCopy();
	let last = $state<string | null>(null);
	let failed = $state(false);

	async function copy(id: string, command: string) {
		last = id;
		failed = !(await clipboard.copy(command));
	}

	const status = $derived(
		last === null
			? ""
			: failed
				? "Copy failed"
				: clipboard.copied
					? `Copied the ${LINES.find((l) => l.id === last)?.label} install command`
					: ""
	);

	onDestroy(() => clipboard.destroy());
</script>

<div class="card">
	<p class="title">Yours to keep</p>
	<ul class="lines">
		{#each LINES as line (line.id)}
			<li>
				<span class="fw">{line.label}</span>
				<code class="fx-mono">{line.command}</code>
				<button
					type="button"
					class="copy"
					aria-label="Copy the {line.label} install command"
					onclick={() => copy(line.id, line.command)}
				>
					{last === line.id && clipboard.copied ? "Copied" : "Copy"}
				</button>
			</li>
		{/each}
	</ul>
	<a class="docs" href="/docs/getting-started/introduction">Read the docs</a>
	<span class="sr-only" aria-live="polite">{status}</span>
</div>

<style>
	.card {
		width: min(372px, calc(100vw - 32px));
		padding: 18px 18px 20px;
		border-radius: 18px;
		text-align: left;
		color: var(--fx-ink);
		background: linear-gradient(180deg, rgb(22 26 38 / 0.94), rgb(12 15 24 / 0.96));
		box-shadow:
			inset 0 0 0 1px rgb(255 226 178 / 0.22),
			inset 0 1px 0 rgb(255 236 204 / 0.25),
			0 24px 60px -20px rgb(0 0 0 / 0.8),
			0 0 60px -10px rgb(255 205 140 / 0.35);
	}

	.title {
		font-family: var(--fx-font-serif);
		font-style: italic;
		font-size: 26px;
		line-height: 1;
		color: var(--xm-lamp, #f3d4a0);
	}

	.lines {
		display: grid;
		gap: 6px;
		margin-top: 14px;
	}

	li {
		display: grid;
		grid-template-columns: 48px minmax(0, 1fr) auto;
		align-items: center;
		gap: 8px;
		height: 38px;
		padding: 0 5px 0 12px;
		border-radius: 10px;
		background: rgb(255 255 255 / 0.03);
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
	}

	.fw {
		font-size: 12px;
		color: var(--fx-ink-3);
	}

	code {
		overflow: hidden;
		font-size: 12.5px;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.copy {
		height: 28px;
		min-width: 54px;
		padding: 0 8px;
		border-radius: 7px;
		font-size: 12px;
		color: var(--fx-ink-2);
		box-shadow: inset 0 0 0 1px var(--fx-hairline-strong);
		cursor: pointer;
		transition: color 180ms var(--fx-ease);
	}

	.copy:hover {
		color: var(--fx-ink);
	}

	.docs {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 42px;
		margin-top: 14px;
		border-radius: 10px;
		font-size: 14px;
		font-weight: 600;
		color: #1a1408;
		background: var(--xm-lamp, #f3d4a0);
		box-shadow: 0 0 28px -6px rgb(255 205 140 / 0.6);
		transition: background-color 180ms var(--fx-ease);
	}

	@media (max-width: 420px) {
		.card {
			padding-inline: 12px;
		}
		li {
			grid-template-columns: 40px minmax(0, 1fr) auto;
			padding-left: 10px;
		}
		code {
			font-size: 11.5px;
		}
	}

	.docs:hover {
		background: #fbe4bd;
	}
</style>
