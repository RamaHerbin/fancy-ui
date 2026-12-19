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
	}

	let { slug, controls, reducedMotion, active, stage }: Props = $props();

	let box: HTMLDivElement | undefined = $state();
	let Experiment = $state<ExperimentComponent | null>(null);
	let failed = $state(false);
	let onscreen = $state(true);
	let tabVisible = $state(true);

	$effect(() => {
		const target = slug;
		let alive = true;
		Experiment = null;
		failed = false;
		lab
			.load(target)
			?.then((mod) => {
				if (alive) Experiment = mod;
			})
			.catch(() => {
				if (alive) failed = true;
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
		<Experiment {controls} {reducedMotion} active={live} />
	{:else if failed}
		<p class="lab-host-note">failed to load</p>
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
		font:
			11px/1 ui-monospace,
			"SF Mono",
			Menlo,
			Consolas,
			monospace;
		color: #8a8a8a;
	}
</style>
