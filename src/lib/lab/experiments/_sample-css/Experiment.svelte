<!--
	Sample: everything is scoped CSS on one root that declares its own
	variables. Motion stops with `animation-play-state` when inactive and is
	replaced by a still, staggered pose under reduced motion.
-->
<script lang="ts">
	import type { ExperimentProps } from "../../types.js";

	let { controls, reducedMotion, active }: ExperimentProps = $props();

	const bars = $derived(Math.round(Number(controls.bars ?? 9)));
	const period = $derived(Number(controls.period ?? 1.6));
</script>

<div
	class="root"
	data-paused={!active}
	data-still={reducedMotion}
	data-rounded={controls.rounded === true}
	style:--tint={String(controls.tint ?? "#d8d4c8")}
	style:--period="{period}s"
	style:--bars={bars}
>
	{#each { length: bars }, i (i)}
		<span class="bar" style:--i={i}></span>
	{/each}
</div>

<style>
	.root {
		--tint: #d8d4c8;
		--period: 1.6s;
		--bars: 9;
		--gap: clamp(3px, 1.2cqmin, 10px);
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--gap);
		padding: 12cqmin;
	}
	.bar {
		flex: 1 1 0;
		max-width: 28px;
		height: 50%;
		background: var(--tint);
		border: 0;
		transform: scaleY(0.25);
		animation: swell var(--period) ease-in-out infinite;
		animation-delay: calc(var(--i) * var(--period) / var(--bars) * -1);
	}
	/* The one outside selector the contract allows: follow the viewer's stage flip. */
	:global([data-lab-stage="light"]) .bar {
		background: color-mix(in oklab, var(--tint) 25%, #161616);
	}
	.root[data-rounded="true"] .bar {
		border-radius: 999px;
	}
	.root[data-paused="true"] .bar {
		animation-play-state: paused;
	}
	.root[data-still="true"] .bar {
		animation: none;
		transform: scaleY(calc(0.3 + 0.7 * sin(var(--i) / var(--bars) * 3.1416)));
	}
	@keyframes swell {
		0%,
		100% {
			transform: scaleY(0.25);
			opacity: 0.55;
		}
		50% {
			transform: scaleY(1);
			opacity: 1;
		}
	}
</style>
