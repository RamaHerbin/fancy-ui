<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { BgSeaPalette, BgSeaPreset, BgSeaQuality } from "./bg-sea-core.js";

export interface BgSeaProps {
	/** Named palette: `dusk` (crimson and orange), `moon` (silver blue) or `noon` (bright cyan). */
	preset?: BgSeaPreset;
	/** Override any of the preset's colours (`trough`, `face`, `accent`, `glint`), `#rgb` or `#rrggbb`. */
	colors?: Partial<BgSeaPalette>;
	/** Time multiplier. `0` holds the sea still. */
	speed?: number;
	/** `0` is calm and glassy, `1` the default, `2` rough. */
	choppiness?: number;
	/** Glint amount, `0` (none) to `3`. */
	glint?: number;
	/** Tilt of the horizon in degrees, `-8` to `8`. */
	tilt?: number;
	/** Internal resolution of the sea: `high` (full), `medium` (0.75) or `low` (0.5). */
	quality?: BgSeaQuality;
	/** Hold the sea still without tearing it down. */
	paused?: boolean;
	/** Same seed, same sea. */
	seed?: number;
	/** Freeze the sea at this many seconds, for stills and captures. */
	time?: number;
	/** Additional CSS classes for the root. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import { cn } from "../../utils.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	BG_SEA_DEFAULTS,
	createBgSea,
	fallbackBackground,
	resolvePalette,
	type BgSeaEngine,
} from "./bg-sea-core.js";

defineOptions({ name: "BgSea", inheritAttrs: false });

defineSlots<{
	/** Content rendered above the sea */
	default?(): unknown;
}>();

const {
	preset = BG_SEA_DEFAULTS.preset,
	colors,
	speed = BG_SEA_DEFAULTS.speed,
	choppiness = BG_SEA_DEFAULTS.choppiness,
	glint = BG_SEA_DEFAULTS.glint,
	tilt = BG_SEA_DEFAULTS.tilt,
	quality = BG_SEA_DEFAULTS.quality,
	paused = false,
	seed = BG_SEA_DEFAULTS.seed,
	time,
	class: className,
} = defineProps<BgSeaProps>();

const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
const engine = shallowRef<BgSeaEngine | null>(null);

// Called before `onMounted` so its own mount hook (which starts the media
// query) runs first and the first frame already knows.
const reducedMotion = useReducedMotion();

const fallback = computed(() => fallbackBackground(resolvePalette(preset, colors)));

function options() {
	return {
		preset,
		colors,
		speed,
		choppiness,
		glint,
		tilt,
		quality,
		paused,
		seed,
		time,
		reducedMotion: reducedMotion.value,
	};
}

// One engine per mount: every prop is live, so nothing here is tracked.
onMounted(() => {
	const canvas = canvasRef.value;
	if (!canvas) return;
	engine.value = createBgSea({ canvas }, options());
});

onBeforeUnmount(() => {
	const instance = engine.value;
	engine.value = null;
	instance?.destroy();
});

watch(
	options,
	(next) => {
		engine.value?.setOptions(next);
	},
	{ flush: "post" }
);
</script>

<template>
	<div
		:class="cn('fancy-bg-sea absolute inset-0 overflow-hidden bg-black', className)"
		:data-ready="engine ? '' : undefined"
	>
		<!-- Shown on the server, before the first frame, and when WebGL2 is unavailable. -->
		<div
			v-if="!engine"
			class="fancy-bg-sea-fallback pointer-events-none absolute inset-0"
			:style="{ background: fallback }"
			aria-hidden="true"
		></div>
		<canvas
			ref="canvas"
			class="pointer-events-none absolute inset-0 block h-full w-full"
			aria-hidden="true"
		></canvas>
		<div v-if="$slots.default" class="relative h-full w-full">
			<slot />
		</div>
	</div>
</template>
