<!--
	The drawn ground of a Lab tile: the reference's generated line pattern,
	lit by its tint. Still, decorative and entirely ours; see surface.ts.
	The host sets `--tint` and clips it.
-->
<script lang="ts">
	import { SURFACE_HEIGHT, SURFACE_WIDTH, surfaceFor, type Surface } from "$lib/lab/surface.js";
	import type { Reference } from "$lib/lab/types.js";

	let { entry }: { entry: Pick<Reference, "slug" | "interactionTags"> } = $props();

	const uid = $props.id();
	const surface = $derived<Surface>(surfaceFor(entry));
</script>

<span
	class="ls"
	aria-hidden="true"
	data-pattern={surface.pattern}
	style:--lx="{(surface.light.x / SURFACE_WIDTH) * 100}%"
	style:--ly="{(surface.light.y / SURFACE_HEIGHT) * 100}%"
>
	<svg viewBox="0 0 {SURFACE_WIDTH} {SURFACE_HEIGHT}" preserveAspectRatio="xMidYMid slice">
		<defs>
			<radialGradient
				id="ls-{uid}"
				gradientUnits="userSpaceOnUse"
				cx={surface.light.x}
				cy={surface.light.y}
				r="330"
			>
				<stop offset="0" class="hot" />
				<stop offset="0.3" class="mid" />
				<stop offset="1" class="out" />
			</radialGradient>
		</defs>
		{#each surface.strokes as stroke (stroke.width)}
			<path d={stroke.d} stroke="url(#ls-{uid})" stroke-width={stroke.width} />
		{/each}
	</svg>
</span>

<style>
	.ls {
		position: absolute;
		inset: 0;
		display: block;
		background:
			radial-gradient(
				60% 75% at var(--lx) var(--ly),
				color-mix(in oklab, var(--tint) 30%, transparent),
				color-mix(in oklab, var(--tint) 9%, transparent) 48%,
				transparent 82%
			),
			color-mix(in oklab, var(--tint) 4%, var(--fx-card, #0f0f12));
	}

	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: none;
		stroke-linecap: round;
	}

	.hot {
		stop-color: color-mix(in oklab, var(--tint) 70%, #fff);
		stop-opacity: 0.95;
	}
	.mid {
		stop-color: var(--tint);
		stop-opacity: 0.55;
	}
	.out {
		stop-color: var(--tint);
		stop-opacity: 0.04;
	}
</style>
