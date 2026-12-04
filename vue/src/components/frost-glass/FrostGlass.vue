<script lang="ts">
import type { HTMLAttributes } from "vue";

export interface FrostGlassProps {
	/** How far the frost reaches toward the centre, 0..1 of the half short side. */
	coverage?: number;
	/** Seconds the frost takes to grow in from the edges on mount. 0 shows it grown. */
	growth?: number;
	/** The pointer melts a trail through the frost. */
	melt?: boolean;
	/** Seconds a fully melted spot takes to freeze over again. */
	refreeze?: number;
	/** Cold tint of the ice, `#rgb` or `#rrggbb`. */
	tint?: string;
	/** Strength of the slow glints on the crystal ridges, 0..1. */
	sparkle?: number;
	/** Blur behind the frost, in pixels. 0 turns it off. */
	blur?: number;
	/** Picks the crystal layout. The same seed always grows the same frost. */
	seed?: number;
	/** Additional CSS classes */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import { cn } from "../../utils.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	blurLayerDeclarations,
	createFrostGlass,
	fallbackBackground,
	FROST_GLASS_DEFAULTS,
	type FrostGlassEngine,
} from "./frost-glass-core.js";

defineOptions({ name: "FrostGlass", inheritAttrs: false });

const {
	coverage = FROST_GLASS_DEFAULTS.coverage,
	growth = FROST_GLASS_DEFAULTS.growth,
	melt = FROST_GLASS_DEFAULTS.melt,
	refreeze = FROST_GLASS_DEFAULTS.refreeze,
	tint = FROST_GLASS_DEFAULTS.tint,
	sparkle = FROST_GLASS_DEFAULTS.sparkle,
	blur = FROST_GLASS_DEFAULTS.blur,
	seed = FROST_GLASS_DEFAULTS.seed,
	class: className = "",
} = defineProps<FrostGlassProps>();

defineSlots<{ default?: () => unknown }>();

const rootRef = useTemplateRef<HTMLDivElement>("root");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
const blurRef = useTemplateRef<HTMLDivElement>("blurLayer");

// An object, not a string: the engine keeps the live frost shape in a custom
// property on the same element, and a style string would erase it on update.
const blurStyle = computed(() => Object.fromEntries(blurLayerDeclarations(blur, coverage)));

// A ref, not a plain local: the fallback leaves the tree once the engine runs.
const engine = shallowRef<FrostGlassEngine | null>(null);

// `matchMedia` is only asked from `onMounted`, so nothing is read on the server.
const reducedMotion = useReducedMotion();

function liveOptions() {
	return {
		coverage,
		growth,
		melt,
		refreeze,
		tint,
		sparkle,
		reducedMotion: reducedMotion.value,
	};
}

// One engine per mount: every prop is live except `seed`, which only means
// something when the crystals are laid out. Called from a lifecycle hook, so
// the reads here are untracked by construction.
onMounted(() => {
	const canvas = canvasRef.value;
	const root = rootRef.value;
	if (!canvas || !root) return;
	engine.value = createFrostGlass(
		{ canvas, root, blurLayer: blurRef.value },
		{ ...liveOptions(), seed }
	);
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
	<!--
		Stacking, bottom to top: the content, the blur layer, then the frost canvas.
		The frost is a pane in front of the content, like ice on a window; both
		layers ignore the pointer, so the content stays clickable and selectable.
	-->
	<div
		ref="root"
		v-bind="$attrs"
		:class="cn('fancy-frost-glass relative isolate overflow-hidden', className)"
		:data-ready="engine ? '' : undefined"
	>
		<slot />
		<div
			ref="blurLayer"
			class="fancy-frost-glass-blur pointer-events-none absolute inset-0 rounded-[inherit]"
			:style="blurStyle"
			aria-hidden="true"
		></div>
		<!-- Shown on the server, before the first frame, and when WebGL is unavailable. -->
		<div
			v-if="!engine"
			class="fancy-frost-glass-fallback pointer-events-none absolute inset-0 rounded-[inherit]"
			:style="{ background: fallbackBackground(tint, coverage) }"
			aria-hidden="true"
		></div>
		<canvas
			ref="canvas"
			class="pointer-events-none absolute inset-0 block h-full w-full rounded-[inherit]"
			aria-hidden="true"
		></canvas>
	</div>
</template>
