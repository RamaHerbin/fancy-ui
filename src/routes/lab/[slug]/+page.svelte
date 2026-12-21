<script lang="ts">
	import "$lib/components/site/site.css";
	import { onMount } from "svelte";
	import { page } from "$app/state";
	import { replaceState } from "$app/navigation";
	import { untrack } from "svelte";
	import Seo from "$lib/components/Seo.svelte";
	import SiteFonts from "$lib/components/site/SiteFonts.svelte";
	import ExperimentHost from "$lib/lab/ExperimentHost.svelte";
	import { controlsFromQuery, defaultControls } from "$lib/lab/registry.js";
	import type { ControlValue, ControlValues, LabControl, LabStage } from "$lib/lab/types.js";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();

	const meta = $derived(data.entry.meta);
	const credit = $derived(meta.credits?.[0]);
	// The page is prerendered: the query string exists only in the browser.
	let mounted = $state(false);
	onMount(() => (mounted = true));
	const bare = $derived(mounted && page.url.searchParams.get("bare") === "1");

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
				(window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
					document.documentElement.dataset.motion === "paused"));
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

<Seo
	title="{meta.name} — Lab | FancyUI"
	description="{meta.summary} A live visual experiment from the FancyUI lab."
	path="/lab/{meta.slug}"
/>
<SiteFonts />

<svelte:window onkeydown={onKey} />

<div class="fx-root dark lab-stage" data-bare={bare} style:--tint={meta.tint ?? "#f2f1ec"}>
	<main class="stage" data-lab-stage-root>
		<h1 class="visually-hidden">{meta.name}</h1>
		{#key meta.slug}
			<ExperimentHost
				slug={meta.slug}
				{controls}
				{reducedMotion}
				active={true}
				stage={surface}
				fallback={meta.summary}
			/>
		{/key}
	</main>

	{#if !bare}
		<div class="top">
			<nav class="nav glass" aria-label="Lab">
				<a class="back" href="/lab"><span aria-hidden="true">←</span> Lab</a>
				<span class="here">{meta.name}</span>
				<span class="facts fx-mono">{meta.styleFamily} · {meta.technique}</span>
				<span class="step">
					<a
						id="lab-prev"
						href="/lab/{data.prev.slug}"
						aria-label="Previous: {data.prev.name}"
						title="Previous: {data.prev.name}"><span aria-hidden="true">‹</span></a
					>
					<a
						id="lab-next"
						href="/lab/{data.next.slug}"
						aria-label="Next: {data.next.name}"
						title="Next: {data.next.name}"><span aria-hidden="true">›</span></a
					>
				</span>
			</nav>

			<p class="credit glass fx-mono">
				{#if credit}
					Inspired by <a href={credit.url} target="_blank" rel="noopener noreferrer"
						>{credit.title}</a
					>{credit.author ? ` by ${credit.author}` : ""}
				{:else}
					An experiment, not a component
				{/if}
			</p>
		</div>

		<aside class="panel glass" class:folded={!panelOpen} aria-label="Controls">
			<div class="panel-head">
				{#if panelOpen}<span class="panel-title fx-mono">Controls</span>{/if}
				<button
					type="button"
					class="fold fx-mono"
					aria-expanded={panelOpen}
					onclick={() => (panelOpen = !panelOpen)}
				>
					{panelOpen ? "Hide" : "Controls"}
				</button>
			</div>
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
									<span class="value fx-mono">{controls[c.key]}</span>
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
						<span>Reduced motion</span>
						<input type="checkbox" bind:checked={reducedMotion} onchange={() => syncUrl()} />
					</label>
					{#if meta.background !== "own"}
						<label class="row">
							<span>Light stage</span>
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
						class="reset fx-mono"
						onclick={() => {
							controls = defaultControls(meta);
							syncUrl();
						}}>Reset</button
					>
				</div>
				<p class="disclaimer">
					An exploration, not a library component: not in the npm packages, no support promise.
				</p>
			{/if}
		</aside>
	{/if}
</div>

<style>
	.lab-stage {
		position: fixed;
		inset: 0;
		font-size: 13px;
		line-height: 1.5;
	}
	.stage {
		position: absolute;
		inset: 0;
	}

	/* Floating chrome: smoked glass, hairline rim, a faint halo of the
	   experiment's tint. */
	.top {
		position: absolute;
		z-index: 1;
		top: 12px;
		left: 12px;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
		max-width: calc(100% - 24px);
	}
	.glass {
		margin: 0;
		background: rgb(14 14 18 / 0.74);
		box-shadow:
			inset 0 0 0 1px var(--fx-hairline-strong),
			0 8px 28px -10px rgb(0 0 0 / 0.6),
			0 0 36px -14px color-mix(in oklab, var(--tint) 70%, transparent);
		backdrop-filter: blur(14px) saturate(1.2);
		-webkit-backdrop-filter: blur(14px) saturate(1.2);
	}

	.nav {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 12px;
		width: fit-content;
		max-width: 100%;
		padding: 6px 6px 6px 14px;
		border-radius: 999px;
	}
	.back {
		color: var(--fx-ink-2);
		text-decoration: none;
	}
	.back:hover {
		color: var(--fx-ink);
	}
	.here {
		font-weight: 500;
		color: var(--fx-ink);
	}
	.facts {
		font-size: 11px;
		text-transform: lowercase;
		color: var(--fx-ink-3);
	}
	.step {
		display: inline-flex;
		gap: 2px;
	}
	.step a {
		display: inline-grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		font-size: 17px;
		line-height: 1;
		color: var(--fx-ink-2);
		text-decoration: none;
		box-shadow: inset 0 0 0 1px var(--fx-hairline);
	}
	.step a:hover {
		color: var(--fx-ink);
		box-shadow: inset 0 0 0 1px var(--fx-hairline-strong);
	}

	.credit {
		max-width: 100%;
		padding: 6px 12px;
		border-radius: 999px;
		font-size: 11px;
		color: var(--fx-ink-3);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.credit a {
		color: var(--fx-ink);
		text-decoration: underline;
		text-decoration-color: var(--fx-hairline-strong);
		text-underline-offset: 3px;
	}
	.credit a:hover {
		text-decoration-color: currentColor;
	}

	.panel {
		position: absolute;
		z-index: 1;
		right: 12px;
		bottom: 12px;
		width: min(280px, calc(100% - 24px));
		max-height: calc(100% - 80px);
		overflow: auto;
		padding: 10px 14px 12px;
		border-radius: 16px;
	}
	.panel.folded {
		width: auto;
		padding: 4px;
		border-radius: 999px;
	}
	.panel-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.panel-title {
		font-size: 11px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--fx-ink-3);
	}
	.summary {
		margin: 8px 0 12px;
		color: var(--fx-ink-2);
		font-size: 12.5px;
	}
	.rows {
		display: grid;
		gap: 6px;
	}
	.rows.global {
		margin-top: 12px;
		padding-top: 10px;
		border-top: 1px solid var(--fx-hairline);
	}
	.row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
		color: var(--fx-ink-2);
		font-size: 12.5px;
	}
	.value {
		font-size: 11px;
		color: var(--fx-ink-3);
		font-variant-numeric: tabular-nums;
	}
	input[type="range"],
	select {
		width: 100%;
		accent-color: var(--fx-ink);
	}
	input[type="checkbox"] {
		accent-color: var(--fx-ink);
	}
	input[type="color"] {
		width: 100%;
		height: 24px;
		padding: 0;
		border: 1px solid var(--fx-hairline-strong);
		border-radius: 6px;
		background: none;
	}
	select,
	button {
		font: inherit;
		color: var(--fx-ink);
		background: var(--fx-card);
		border: 1px solid var(--fx-hairline-strong);
		border-radius: 999px;
		padding: 3px 10px;
	}
	select {
		border-radius: 8px;
	}
	button {
		cursor: pointer;
		justify-self: start;
		font-size: 11.5px;
	}
	button:hover {
		border-color: color-mix(in oklab, var(--fx-ink) 40%, transparent);
	}
	.fold {
		color: var(--fx-ink-2);
	}
	.disclaimer {
		margin: 12px 0 0;
		font-size: 11px;
		line-height: 1.45;
		color: var(--fx-ink-4);
	}

	/* Glowing focus: the site's 1 px ivory ring plus a halo of the tint. */
	a:focus-visible,
	button:focus-visible,
	input:focus-visible,
	select:focus-visible {
		outline: 1px solid var(--fx-ink);
		outline-offset: 2px;
		box-shadow: 0 0 14px 1px color-mix(in oklab, var(--tint) 55%, transparent);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	@media (max-width: 640px) {
		.facts {
			display: none;
		}
	}
</style>
