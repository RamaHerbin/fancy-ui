<script lang="ts">
	import { page } from "$app/state";
	import { replaceState } from "$app/navigation";
	import { untrack } from "svelte";
	import ExperimentHost from "$lib/lab/ExperimentHost.svelte";
	import { controlsFromQuery, defaultControls } from "$lib/lab/registry.js";
	import type { ControlValue, ControlValues, LabControl, LabStage } from "$lib/lab/types.js";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();

	const meta = $derived(data.entry.meta);
	const bare = $derived(page.url.searchParams.get("bare") === "1");

	let controls = $state<ControlValues>({});
	let reducedMotion = $state(false);
	let stage = $state<LabStage>("dark");
	let panelOpen = $state(true);

	// Seed from the URL when the experiment changes (first load, prev / next);
	// later URL rewrites come from this state, so they must not re-seed it.
	$effect.pre(() => {
		void meta.slug;
		untrack(seed);
	});

	function seed() {
		const params = page.url.searchParams;
		controls = controlsFromQuery(meta, params);
		const rm = params.get("rm");
		reducedMotion =
			rm === "1" ||
			(rm !== "0" &&
				typeof window !== "undefined" &&
				window.matchMedia("(prefers-reduced-motion: reduce)").matches);
		const s = params.get("stage");
		stage = s === "light" || s === "dark" ? s : meta.background === "light" ? "light" : "dark";
		// Narrow screens start with the panel folded so the stage stays visible.
		if (typeof window !== "undefined") panelOpen = window.innerWidth >= 640;
	}

	const surface = $derived<LabStage | null>(meta.background === "own" ? null : stage);

	/** Mirror the state into the query string so the URL reproduces the view. */
	function syncUrl() {
		const url = new URL(page.url);
		const defaults = defaultControls(meta);
		for (const c of meta.controls ?? []) {
			if (controls[c.key] === defaults[c.key]) url.searchParams.delete(c.key);
			else url.searchParams.set(c.key, String(controls[c.key]));
		}
		url.searchParams.set("rm", reducedMotion ? "1" : "0");
		if (surface) url.searchParams.set("stage", surface);
		else url.searchParams.delete("stage");
		replaceState(url, {});
	}

	function set(control: LabControl, value: ControlValue) {
		controls = { ...controls, [control.key]: value };
		syncUrl();
	}

	function onKey(event: KeyboardEvent) {
		const target = event.target as HTMLElement | null;
		if (target?.closest("input, select, textarea, [contenteditable]")) return;
		if (event.key === "ArrowLeft") document.getElementById("lab-prev")?.click();
		if (event.key === "ArrowRight") document.getElementById("lab-next")?.click();
	}
</script>

<svelte:head>
	<title>{meta.name} · Lab</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<svelte:window onkeydown={onKey} />

<div class="lab-chrome" data-bare={bare}>
	<main class="stage" data-lab-stage-root>
		{#key meta.slug}
			<ExperimentHost slug={meta.slug} {controls} {reducedMotion} active={true} stage={surface} />
		{/key}
	</main>

	{#if !bare}
		<nav class="nav" aria-label="Lab">
			<a href="/_lab">lab</a>
			<span class="sep">/</span>
			<span class="here">{meta.name}</span>
			<span class="facts">{meta.styleFamily} · {meta.technique}</span>
			<span class="step">
				<a id="lab-prev" href="/_lab/{data.prev.slug}" title="Previous: {data.prev.name}">prev</a>
				<a id="lab-next" href="/_lab/{data.next.slug}" title="Next: {data.next.name}">next</a>
			</span>
		</nav>

		<aside class="panel" class:folded={!panelOpen} aria-label="Controls">
			<button
				type="button"
				class="fold"
				aria-expanded={panelOpen}
				onclick={() => (panelOpen = !panelOpen)}
			>
				{panelOpen ? "hide" : "controls"}
			</button>
			{#if panelOpen}
				<p class="summary">{meta.summary}</p>
				<div class="rows">
					{#each meta.controls ?? [] as c (c.key)}
						{@const id = `lab-control-${c.key}`}
						{#if c.type === "boolean"}
							<label class="row">
								<span>{c.label}</span>
								<input
									{id}
									type="checkbox"
									checked={controls[c.key] as boolean}
									onchange={(e) => set(c, e.currentTarget.checked)}
								/>
							</label>
						{:else}
							<label class="row" for={id}>
								<span>{c.label}</span>
								{#if c.type === "number"}
									<span class="value">{controls[c.key]}</span>
								{/if}
							</label>
						{/if}
						{#if c.type === "number"}
							<input
								{id}
								type="range"
								min={c.min}
								max={c.max}
								step={c.step ?? "any"}
								value={controls[c.key] as number}
								oninput={(e) => set(c, e.currentTarget.valueAsNumber)}
							/>
						{:else if c.type === "select"}
							<select
								{id}
								value={controls[c.key] as string}
								onchange={(e) => set(c, e.currentTarget.value)}
							>
								{#each c.options as option (option)}<option value={option}>{option}</option>{/each}
							</select>
						{:else if c.type === "color"}
							<input
								{id}
								type="color"
								value={controls[c.key] as string}
								oninput={(e) => set(c, e.currentTarget.value)}
							/>
						{/if}
					{/each}
				</div>
				<div class="rows global">
					<label class="row">
						<span>reduced motion</span>
						<input type="checkbox" bind:checked={reducedMotion} onchange={() => syncUrl()} />
					</label>
					{#if meta.background !== "own"}
						<label class="row">
							<span>light stage</span>
							<input
								type="checkbox"
								checked={stage === "light"}
								onchange={(e) => {
									stage = e.currentTarget.checked ? "light" : "dark";
									syncUrl();
								}}
							/>
						</label>
					{/if}
					<button
						type="button"
						onclick={() => {
							controls = defaultControls(meta);
							syncUrl();
						}}>reset</button
					>
				</div>
			{/if}
		</aside>
	{/if}
</div>

<style>
	.lab-chrome {
		--lab-bg: #0b0b0c;
		--lab-fg: #e8e8e6;
		--lab-dim: #8a8a88;
		--lab-rule: #2c2c2e;
		position: fixed;
		inset: 0;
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
	.stage {
		position: absolute;
		inset: 0;
	}
	.nav,
	.panel {
		position: absolute;
		z-index: 1;
		background: rgb(11 11 12 / 0.86);
		border: 1px solid var(--lab-rule);
		border-radius: 2px;
	}
	.nav {
		top: 8px;
		left: 8px;
		right: 8px;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 2px 10px;
		width: fit-content;
		max-width: calc(100% - 16px);
		padding: 4px 10px;
	}
	.sep,
	.facts {
		color: var(--lab-dim);
	}
	.step {
		display: inline-flex;
		gap: 10px;
	}
	a {
		color: var(--lab-fg);
		text-underline-offset: 3px;
	}
	.panel {
		right: 8px;
		bottom: 8px;
		width: min(260px, calc(100% - 16px));
		max-height: calc(100% - 64px);
		overflow: auto;
		padding: 8px 10px;
	}
	.panel.folded {
		width: auto;
		padding: 4px;
	}
	.summary {
		margin: 4px 0 8px;
		color: var(--lab-dim);
	}
	.rows {
		display: grid;
		gap: 4px;
	}
	.rows.global {
		margin-top: 10px;
		padding-top: 8px;
		border-top: 1px solid var(--lab-rule);
	}
	.row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
	}
	.value {
		color: var(--lab-dim);
		font-variant-numeric: tabular-nums;
	}
	input[type="range"],
	select {
		width: 100%;
		accent-color: var(--lab-fg);
	}
	input[type="checkbox"] {
		accent-color: var(--lab-fg);
	}
	input[type="color"] {
		width: 100%;
		height: 22px;
		padding: 0;
		border: 1px solid var(--lab-rule);
		background: none;
	}
	select,
	button {
		font: inherit;
		color: var(--lab-fg);
		background: var(--lab-bg);
		border: 1px solid var(--lab-rule);
		border-radius: 2px;
		padding: 2px 6px;
	}
	button {
		cursor: pointer;
		justify-self: start;
	}
	.fold {
		float: right;
		color: var(--lab-dim);
	}
	a:focus-visible,
	button:focus-visible,
	input:focus-visible,
	select:focus-visible {
		outline: 1px solid var(--lab-fg);
		outline-offset: 2px;
	}
</style>
