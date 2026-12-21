<script lang="ts">
	// Draw in CSS pixels. A stretched viewBox would also stretch the light at
	// the tip when a single screen replaces the two columns on narrow displays.
	let width = $state(120);
	let height = $state(90);
	const curve = $derived(Math.min(width, height) * 0.6);
	const arm = $derived(`M0 0H${width - curve}Q${width} 0 ${width} ${curve}V${height}`);
</script>

{#snippet beam()}
	<svg fill="none">
		<path d={arm} class="track" />
		<path d={arm} pathLength="1" class="trace" />
		<path d={arm} pathLength="1" class="tip" />
	</svg>
{/snippet}

<div class="junction" data-scroll="junction">
	<div
		class="left"
		data-decorative
		aria-hidden="true"
		bind:clientWidth={width}
		bind:clientHeight={height}
	>
		{@render beam()}
	</div>
	<h2 id="home-compositions">Compositions</h2>
	<div class="right" data-decorative aria-hidden="true">{@render beam()}</div>
</div>

<style>
	.junction {
		--draw: clamp(0, (var(--enter, 1) - 0.14) * 1.25, 1);
		--drop: clamp(52px, 5vw, 72px);
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		gap: clamp(12px, 1.8vw, 28px);
		/* End each fork over the centre of its card, accounting for the 18px gap. */
		margin-inline: calc(25% - 4.5px);
		align-items: start;
		position: relative;
		z-index: 1;
		font-size: clamp(32px, 3.9vw, 56px);
	}
	h2 {
		font: inherit;
		font-weight: 490;
		letter-spacing: -0.052em;
		line-height: 1.1;
		--rest: max(0, 1 - var(--enter, 1) * 2.4);
		transform: translateY(calc(14px * var(--rest))) scale(calc(1 - 0.12 * var(--rest)));
		opacity: calc(1 - 0.45 * var(--rest));
	}
	.left,
	.right {
		height: calc(var(--drop) + 0.55em);
		margin-top: 0.55em;
		filter: var(--palette-filter);
		pointer-events: none;
	}
	svg {
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.left {
		color: #c396ff;
		transform: scaleX(-1);
	}
	.right {
		color: #81bcff;
	}
	path {
		stroke: currentColor;
		stroke-linecap: round;
	}
	.track {
		opacity: 0.13;
	}
	.trace {
		stroke-dasharray: 1;
		stroke-dashoffset: calc(1 - var(--draw));
		opacity: calc(0.9 - 0.52 * var(--draw));
	}
	.tip {
		stroke: white;
		stroke-width: 4;
		stroke-dasharray: 0.006 2;
		stroke-dashoffset: calc(-0.994 * var(--draw));
		filter: drop-shadow(0 0 3px currentColor) drop-shadow(0 0 8px currentColor);
	}
	@media (max-width: 1000px) {
		.junction {
			margin-inline: 8%;
			font-size: clamp(28px, 8.5vw, 48px);
		}
	}
</style>
