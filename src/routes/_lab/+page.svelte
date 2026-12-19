<script lang="ts">
	import { dev } from "$app/environment";
	import LabTile from "$lib/lab/LabTile.svelte";
	import { lab } from "$lib/lab/registry.js";

	const families = lab.families();
	let family = $state<string | null>(null);
	let reducedMotion = $state(false);

	$effect(() => {
		reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	});

	const groups = $derived(
		families
			.filter((f) => family === null || f === family)
			.map((f) => ({
				family: f,
				entries: lab.entries.filter((e) => e.meta.styleFamily === f && !e.sample),
			}))
			.filter((g) => g.entries.length > 0)
	);
	const samples = $derived(
		lab.entries.filter((e) => e.sample && (family === null || e.meta.styleFamily === family))
	);
</script>

<svelte:head>
	<title>Lab</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="lab-chrome">
	<header class="bar">
		<h1>Lab <span class="count">{lab.entries.length}</span></h1>
		<nav aria-label="Style family" class="filters">
			<button type="button" aria-pressed={family === null} onclick={() => (family = null)}>
				all
			</button>
			{#each families as f (f)}
				<button type="button" aria-pressed={family === f} onclick={() => (family = f)}>{f}</button>
			{/each}
		</nav>
		<label class="toggle">
			<input type="checkbox" bind:checked={reducedMotion} />
			reduced motion
		</label>
	</header>

	{#if dev && lab.problems.length > 0}
		<section class="problems" aria-label="Contract problems">
			<h2>Contract problems</h2>
			<ul>
				{#each lab.problems as p (p)}<li>{p}</li>{/each}
			</ul>
		</section>
	{/if}

	{#each groups as group (group.family)}
		<section class="group" aria-labelledby="family-{group.family.replace(/\W+/g, '-')}">
			<h2 id="family-{group.family.replace(/\W+/g, '-')}">{group.family}</h2>
			<div class="grid">
				{#each group.entries as entry (entry.meta.slug)}
					<LabTile {entry} {reducedMotion} />
				{/each}
			</div>
		</section>
	{/each}

	{#if samples.length > 0}
		<section class="group" aria-labelledby="family-samples">
			<h2 id="family-samples">samples</h2>
			<div class="grid">
				{#each samples as entry (entry.meta.slug)}
					<LabTile {entry} {reducedMotion} />
				{/each}
			</div>
		</section>
	{/if}

	{#if lab.entries.length === 0}
		<p class="empty">No experiments yet. Add a folder under src/lib/lab/experiments/.</p>
	{/if}
</div>

<style>
	.lab-chrome {
		--lab-bg: #0b0b0c;
		--lab-fg: #e8e8e6;
		--lab-dim: #8a8a88;
		--lab-rule: #262628;
		min-height: 100dvh;
		padding: 16px clamp(12px, 3vw, 32px) 48px;
		background: var(--lab-bg);
		color: var(--lab-fg);
		font:
			12px/1.5 ui-monospace,
			"SF Mono",
			Menlo,
			Consolas,
			"Liberation Mono",
			monospace;
		color-scheme: dark;
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 24px;
		padding-bottom: 12px;
		border-bottom: 1px solid var(--lab-rule);
	}
	h1 {
		margin: 0;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.count {
		color: var(--lab-dim);
		font-weight: 400;
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	button {
		font: inherit;
		color: var(--lab-dim);
		background: none;
		border: 1px solid var(--lab-rule);
		border-radius: 2px;
		padding: 2px 8px;
		cursor: pointer;
	}
	button:hover,
	button[aria-pressed="true"] {
		color: var(--lab-fg);
		border-color: var(--lab-dim);
	}
	button:focus-visible,
	input:focus-visible {
		outline: 1px solid var(--lab-fg);
		outline-offset: 2px;
	}
	.toggle {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-left: auto;
		color: var(--lab-dim);
	}
	h2 {
		margin: 28px 0 12px;
		font-size: 11px;
		font-weight: 400;
		color: var(--lab-dim);
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
		gap: 24px 16px;
	}
	.problems {
		margin-top: 16px;
		padding: 8px 12px;
		border: 1px solid #6b2b2b;
		color: #e0a0a0;
	}
	.problems h2 {
		margin: 0 0 4px;
		color: inherit;
	}
	.problems ul {
		margin: 0;
		padding-left: 16px;
	}
	.empty {
		margin-top: 32px;
		color: var(--lab-dim);
	}
</style>
