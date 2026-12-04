<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { OrnamentBand, OrnamentFinish } from "./ornament-core.js";

export interface OrnamentProps {
	/** Colour of the glass, `#rgb` or `#rrggbb`. */
	color?: string;
	/** Surface: clear glass, soft velvet or fine glitter. */
	finish?: OrnamentFinish;
	/** Metallic band around the equator. */
	band?: OrnamentBand;
	/** Diameter of the sphere in CSS pixels. The box is twice as wide. */
	size?: number;
	/** Length of the thread above the cap, in CSS pixels. */
	threadLength?: number;
	/** Idle sway, 0..1. 0 hangs perfectly still at rest. */
	swing?: number;
	/** Hover nudges, drag and arrow keys move it. Off: decorative and hidden from assistive tech. */
	interactive?: boolean;
	/** Strength of the soft halo behind the sphere, 0..1. */
	glow?: number;
	/** Seed for the glitter, the resting turn and the sway phase. Read once, on mount. */
	seed?: number;
	/** Accessible name while interactive. */
	label?: string;
	/** Additional CSS classes */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import { cn } from "../../utils.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	createOrnament,
	fallbackSphere,
	ornamentGeometry,
	ORNAMENT_DEFAULTS,
	type OrnamentEngine,
} from "./ornament-core.js";

defineOptions({ name: "Ornament", inheritAttrs: false });

const {
	color = ORNAMENT_DEFAULTS.color,
	finish = ORNAMENT_DEFAULTS.finish,
	band = ORNAMENT_DEFAULTS.band,
	size = ORNAMENT_DEFAULTS.size,
	threadLength = ORNAMENT_DEFAULTS.threadLength,
	swing = ORNAMENT_DEFAULTS.swing,
	interactive = true,
	glow = ORNAMENT_DEFAULTS.glow,
	seed = ORNAMENT_DEFAULTS.seed,
	label = "Swing the ornament",
	class: className = "",
} = defineProps<OrnamentProps>();

const rootRef = useTemplateRef<HTMLDivElement>("root");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");

// A ref, not a plain local: the fallback leaves the tree once the engine runs.
const engine = shallowRef<OrnamentEngine | null>(null);

// `matchMedia` is only asked from `onMounted`, so nothing is read on the server.
const reducedMotion = useReducedMotion();

const box = computed(() => ornamentGeometry(size, threadLength));
// Reduced motion leaves nothing to move, so there is nothing to focus either.
const active = computed(() => interactive && !reducedMotion.value);

function liveOptions() {
	return {
		color,
		finish,
		band,
		size,
		threadLength,
		swing,
		interactive,
		glow,
		reducedMotion: reducedMotion.value,
	};
}

// One engine per mount: every prop is live except the seed, which only means
// something at creation. Called from a lifecycle hook, so the reads here are
// untracked by construction.
onMounted(() => {
	const canvas = canvasRef.value;
	if (!canvas) return;
	engine.value = createOrnament({ canvas, root: rootRef.value }, { ...liveOptions(), seed });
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
		ref="root"
		v-bind="$attrs"
		:class="
			cn(
				'fancy-ornament focus-visible:ring-ring relative inline-block shrink-0 rounded-lg outline-none focus-visible:ring-2',
				className
			)
		"
		:style="{ width: `${box.width}px`, height: `${box.height}px` }"
		:role="active ? 'button' : undefined"
		:aria-label="active ? label : undefined"
		:aria-hidden="active ? undefined : 'true'"
		:tabindex="active ? 0 : undefined"
		:data-ready="engine ? '' : undefined"
	>
		<!-- Shown on the server, before the first frame, and when WebGL is unavailable. -->
		<div v-if="!engine" class="fancy-ornament-fallback pointer-events-none absolute inset-0">
			<div
				class="absolute top-0 left-1/2 w-px -translate-x-1/2 bg-neutral-400/80"
				:style="{ height: `${box.capTop}px` }"
			></div>
			<div
				class="absolute left-1/2 -translate-x-1/2 rounded-full"
				:style="{
					top: `${box.arm - box.radius}px`,
					width: `${box.radius * 2}px`,
					height: `${box.radius * 2}px`,
					background: fallbackSphere(color),
				}"
			></div>
			<div
				class="absolute left-1/2 -translate-x-1/2 rounded-[2px] bg-gradient-to-r from-amber-700 via-amber-200 to-amber-700"
				:style="{
					top: `${box.capTop}px`,
					width: `${box.capWidth}px`,
					height: `${box.capHeight}px`,
				}"
			></div>
		</div>
		<canvas
			ref="canvas"
			aria-hidden="true"
			class="absolute inset-0 block h-full w-full"
			:style="active ? { touchAction: 'pan-y', cursor: 'grab' } : undefined"
		></canvas>
	</div>
</template>
