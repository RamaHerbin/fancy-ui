<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { SnowfallBlend } from "./snowfall-core.js";

export interface SnowfallProps {
	/** Flakes per 100 000 CSS px² of the area. The total is capped at 1600. */
	density?: number;
	/** Time multiplier for every motion. 0 holds the flakes in place. */
	speed?: number;
	/** Horizontal drift, -1 (to the left) to 1 (to the right). */
	wind?: number;
	/** 0 puts every flake at the same distance; 1 spreads them from far and sharp to near and soft. */
	depth?: number;
	/** Multiplier on every flake's size. */
	size?: number;
	/** Flake colour, `#rgb` or `#rrggbb`. */
	color?: string;
	/** Soft halo around the sharp flakes, 0 to 1. */
	glow?: number;
	/** `glow` lightens the page, `normal` paints over it, `auto` picks from the brightness of `color`. */
	blend?: SnowfallBlend;
	/** Same seed, same flakes. */
	seed?: number;
	/** Hold the snow still without tearing it down. */
	paused?: boolean;
	/** Additional CSS classes */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import { cn } from "../../utils.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	createSnowfall,
	fallbackBackground,
	SNOWFALL_DEFAULTS,
	type SnowfallEngine,
} from "./snowfall-core.js";

defineOptions({ name: "Snowfall", inheritAttrs: false });

const {
	density = SNOWFALL_DEFAULTS.density,
	speed = SNOWFALL_DEFAULTS.speed,
	wind = SNOWFALL_DEFAULTS.wind,
	depth = SNOWFALL_DEFAULTS.depth,
	size = SNOWFALL_DEFAULTS.size,
	color = SNOWFALL_DEFAULTS.color,
	glow = SNOWFALL_DEFAULTS.glow,
	blend = SNOWFALL_DEFAULTS.blend,
	seed = SNOWFALL_DEFAULTS.seed,
	paused = false,
	class: className = "",
} = defineProps<SnowfallProps>();

const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");

// A ref, not a plain local: the fallback leaves the tree once the engine runs.
const engine = shallowRef<SnowfallEngine | null>(null);

// `matchMedia` is only asked from `onMounted`, so nothing is read on the server.
const reducedMotion = useReducedMotion();

function liveOptions() {
	return {
		density,
		speed,
		wind,
		depth,
		size,
		color,
		glow,
		blend,
		seed,
		paused,
		reducedMotion: reducedMotion.value,
	};
}

// One engine per mount: every prop is live (a new seed refills the buffer
// inside the engine). Called from a lifecycle hook, so the reads here are
// untracked by construction.
onMounted(() => {
	const canvas = canvasRef.value;
	if (!canvas) return;
	engine.value = createSnowfall({ canvas }, liveOptions());
});

onBeforeUnmount(() => {
	const instance = engine.value;
	if (!instance) return;
	engine.value = null;
	instance.destroy();
});

watch(
	[engine, liveOptions],
	([currentEngine, options]) => {
		currentEngine?.setOptions(options);
	},
	{ flush: "post" }
);
</script>

<template>
	<div
		v-bind="$attrs"
		:class="cn('fancy-snowfall pointer-events-none absolute inset-0 overflow-hidden', className)"
		aria-hidden="true"
		:data-ready="engine ? '' : undefined"
	>
		<!-- Shown on the server, before the first frame, and when WebGL is unavailable. -->
		<div
			v-if="!engine"
			class="fancy-snowfall-fallback absolute inset-0 opacity-60"
			:style="{ backgroundImage: fallbackBackground(color) }"
		></div>
		<canvas ref="canvas" class="absolute inset-0 block h-full w-full"></canvas>
	</div>
</template>
