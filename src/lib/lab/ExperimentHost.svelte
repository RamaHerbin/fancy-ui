<!--
	Mounts one experiment, lazily, inside a box that fills its positioned parent.
	It owns the "offscreen / tab hidden" half of `active`: the experiment gets
	`active && onscreen && !document.hidden`, so authors only ever read one flag.
-->
<script lang="ts">
	import { lab, type ExperimentComponent } from "./registry.js";
	import type { ControlValues, LabStage } from "./types.js";

	interface Props {
		slug: string;
		controls: ControlValues;
		reducedMotion: boolean;
		/** The caller's wish (a parked tile passes false). */
		active: boolean;
		/** Surface painted behind the experiment; null when it paints its own. */
		stage: LabStage | null;
		/** Shown instead of the experiment if it fails to load or throws while running. */
		fallback?: string;
	}

	let { slug, controls, reducedMotion, active, stage, fallback = "" }: Props = $props();

	let box: HTMLDivElement | undefined = $state();
	let Experiment = $state<ExperimentComponent | null>(null);
	let loadFailed = $state(false);
	let onscreen = $state(true);
	let tabVisible = $state(true);

	$effect(() => {
		const target = slug;
		let alive = true;
		Experiment = null;
		loadFailed = false;
		lab
			.load(target)
			?.then((mod) => {
				if (alive) Experiment = mod;
			})
			.catch(() => {
				if (alive) loadFailed = true;
			});
		return () => {
			alive = false;
		};
	});

	$effect(() => {
		if (!box) return;
		const io = new IntersectionObserver((records) => {
			const last = records.at(-1);
			if (last) onscreen = last.isIntersecting;
		});
		io.observe(box);
		return () => io.disconnect();
	});

	$effect(() => {
		const sync = () => (tabVisible = document.visibilityState !== "hidden");
		sync();
		document.addEventListener("visibilitychange", sync);
		return () => document.removeEventListener("visibilitychange", sync);
	});

	const live = $derived(active && onscreen && tabVisible);
</script>

<div
	bind:this={box}
	class="lab-host"
	data-lab-host={slug}
	data-lab-stage={stage ?? "own"}
	data-lab-active={live}
>
	{#if Experiment}
		<!-- A throw while mounting or running (a lost GPU, an API the browser
		     lacks) stays inside this box: the rest of the page keeps working. -->
		<svelte:boundary onerror={(error) => console.warn(`lab: ${slug} stopped`, error)}>
			<Experiment {controls} {reducedMotion} active={live} />
			{#snippet failed()}
				<p class="lab-host-note" data-lab-failed>
					{fallback || "This experiment could not run here."}
				</p>
			{/snippet}
		</svelte:boundary>
	{:else if loadFailed}
		<p class="lab-host-note" data-lab-failed>{fallback || "This experiment could not load."}</p>
	{/if}
</div>

<style>
	.lab-host {
		position: absolute;
		inset: 0;
		overflow: hidden;
		/* Experiments may size themselves in cqw / cqh / cqmin. */
		container-type: size;
		isolation: isolate;
		color-scheme: dark;
		background: #0b0b0c;
		/* What an experiment inherits, the same on every page that hosts it. */
		color: #e8e8e6;
		font:
			12px/1.5 ui-monospace,
			"SF Mono",
			Menlo,
			Consolas,
			"Liberation Mono",
			monospace;
		letter-spacing: normal;
		text-transform: none;
		text-align: start;
	}
	.lab-host[data-lab-stage="light"] {
		color-scheme: light;
		background: #f4f4f2;
	}
	.lab-host-note {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		margin: 0;
		padding: 12%;
		text-align: center;
		text-wrap: balance;
		font:
			12px/1.5 ui-monospace,
			"SF Mono",
			Menlo,
			Consolas,
			monospace;
		color: #8f8e89;
	}
</style>
