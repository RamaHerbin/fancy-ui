<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { GlassBackdrop, GlassRefresh, GlassTone } from "../../internals/glass/glass-engine.js";

export type SmokedGlassBackdrop = GlassBackdrop;
export type SmokedGlassRefresh = GlassRefresh;
export type SmokedGlassTone = GlassTone;

export interface SmokedGlassProps {
	/**
	 * Smoke over what is behind the glass, 0..1 (by day, the frost). Text keeps 4.5:1 whatever
	 * you set.
	 */
	smoke?: number;
	/** How much the backdrop is frosted (blurred), 0..1. */
	frost?: number;
	/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * What the glass shows through: `"none"` (flat smoke), `"page"` (the live page behind it),
	 * an `<img>` or `<canvas>` element on the page (sampled where it sits), a detached
	 * image/canvas/bitmap (covers the glass), or a provider object `{ paint, subscribe? }` that
	 * paints the backdrop itself.
	 */
	backdrop?: SmokedGlassBackdrop;
	/**
	 * With `backdrop="page"`: repaint once the page settles (`"settle"`), follow it live at most
	 * 8 times a second (`"live"`), or only when you call `refreshBackdrop()` (`"manual"`).
	 */
	refresh?: SmokedGlassRefresh;
	/**
	 * `"night"`: smoked dark glass, ivory text. `"day"`: pale frosted glass, dark text. `"auto"`:
	 * picked from what is behind the glass (the backdrop, or the page colour), again when the
	 * theme changes. The resolved tone is on the root as `data-glass-tone`.
	 */
	tone?: SmokedGlassTone;
	/**
	 * Swell on hover and light up on press. Space / Enter light it only while the root itself
	 * has focus: give it a `role` and `tabindex` when it acts as a control.
	 */
	interactive?: boolean;
	/** Additional CSS classes. Set the corner radius here (`rounded-*`). */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import { cn } from "../../utils.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachGlass,
	GLASS_DEFAULT_FROST,
	GLASS_DEFAULT_SMOKE,
	type GlassShape,
	type GlassView,
} from "../../internals/glass/glass-engine.js";

defineOptions({ name: "SmokedGlass", inheritAttrs: false });

const {
	smoke = GLASS_DEFAULT_SMOKE,
	frost = GLASS_DEFAULT_FROST,
	glow = "violet",
	backdrop = "none",
	refresh = "settle",
	tone = "auto",
	interactive = false,
	class: className = "",
} = defineProps<SmokedGlassProps>();

defineSlots<{ default?: () => unknown }>();

const rootRef = useTemplateRef<HTMLDivElement>("root");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
const innerRef = useTemplateRef<HTMLDivElement>("inner");

// Shallow refs: the engine objects hold DOM nodes and GL state, never made reactive.
const view = shallowRef<GlassView | null>(null);
const shape = shallowRef<GlassShape | null>(null);

/**
 * Re-read the layout and repaint the backdrop. With `backdrop="page"` the page is captured
 * again first if it changed: the way to update a `refresh="manual"` glass.
 */
function refreshBackdrop(): void {
	view.value?.refresh();
}

defineExpose({ ref: rootRef, refreshBackdrop });

// `matchMedia` is only asked from `onMounted`; the query starts before the
// engine is attached below, so the first frame already knows.
const reducedMotion = useReducedMotion();

// One view per mount. Props are applied by the two watchers below. Called
// from a lifecycle hook, so the reads here are untracked by construction.
onMounted(() => {
	const host = rootRef.value;
	const canvas = canvasRef.value;
	const inner = innerRef.value;
	if (!host || !canvas || !inner) return;
	const v = attachGlass({
		host,
		canvas,
		inner,
		backdrop,
		refresh,
		smoke,
		frost,
		tone,
		reducedMotion: reducedMotion.value,
	});
	if (!v) return;
	// The corner radius comes from the consumer's class, read once.
	const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
	shape.value = v.addShape(host, { radius, glow, swell: interactive, press: interactive });
	view.value = v;
});

onBeforeUnmount(() => {
	const v = view.value;
	view.value = null;
	shape.value = null;
	v?.detach();
});

watch(
	[view, () => backdrop, () => refresh, () => smoke, () => frost, () => tone, reducedMotion],
	([v, nextBackdrop, nextRefresh, nextSmoke, nextFrost, nextTone, reduced]) => {
		v?.update({
			backdrop: nextBackdrop,
			refresh: nextRefresh,
			smoke: nextSmoke,
			frost: nextFrost,
			tone: nextTone,
			reducedMotion: reduced,
		});
	},
	{ flush: "post" }
);

watch(
	[shape, () => glow, () => interactive],
	([s, nextGlow, nextInteractive]) => {
		s?.update({ glow: nextGlow, swell: nextInteractive, press: nextInteractive });
	},
	{ flush: "post" }
);
</script>

<template>
	<div
		ref="root"
		v-bind="$attrs"
		:class="cn('fancy-smoked-glass relative isolate rounded-[20px]', className)"
		data-glass-host=""
		:data-glass-tone="tone === 'auto' ? undefined : tone"
	>
		<canvas
			ref="canvas"
			class="fancy-smoked-glass-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		<div ref="inner" class="fancy-smoked-glass-inner relative h-full rounded-[inherit]">
			<slot />
		</div>
	</div>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-glass {
	--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
	--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-shadow-45: light-dark(rgb(22 24 36 / 0.14), rgb(0 0 0 / 0.45));
	--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
	--sg-surface-82: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.82));
}

[data-glass-host][data-glass-tone="night"] {
	color-scheme: dark;
}

[data-glass-host][data-glass-tone="day"] {
	color-scheme: light;
}

.fancy-smoked-glass {
	color: var(--sg-ink);
}

/* The engine draws into a canvas larger than the host by the shadow bleed
   (24 px each side, GLASS_PAD), behind the content. */
.fancy-smoked-glass-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

.fancy-smoked-glass-inner {
	transform-origin: center;
}

/* CSS glass: on the server, before the first frame, and without WebGL2. */
.fancy-smoked-glass:not([data-glass="on"]) {
	background: linear-gradient(180deg, var(--sg-sheen-06), transparent 38%), var(--sg-surface-82);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-16),
		inset 0 0 0 1px var(--sg-edge-14),
		0 8px 24px -8px var(--sg-shadow-45);
	-webkit-backdrop-filter: blur(12px) saturate(140%);
	backdrop-filter: blur(12px) saturate(140%);
}

.fancy-smoked-glass:not([data-glass="on"]) .fancy-smoked-glass-canvas {
	visibility: hidden;
}

@media (forced-colors: active) {
	.fancy-smoked-glass-canvas {
		display: none;
	}

	.fancy-smoked-glass,
	.fancy-smoked-glass:not([data-glass="on"]) {
		background: Canvas;
		color: CanvasText;
		border: 1px solid CanvasText;
		box-shadow: none;
		backdrop-filter: none;
	}
}
</style>
