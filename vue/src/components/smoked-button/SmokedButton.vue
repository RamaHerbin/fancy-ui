<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { GlassBackdrop, GlassTone } from "../../internals/glass/glass-engine.js";

export type SmokedButtonSize = "sm" | "md" | "lg";

export interface SmokedButtonProps {
	/** Height, padding and type size. */
	size?: SmokedButtonSize;
	/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/**
	 * What the glass shows through: `"none"` (flat smoke), an `<img>` or `<canvas>` on the
	 * page (sampled where it sits), a detached image/canvas/bitmap, or a provider object.
	 */
	backdrop?: GlassBackdrop;
	/** Lean a little toward the pointer while hovered. */
	pull?: boolean;
	/** Render an `<a>` instead of a `<button>`. */
	href?: string;
	/** Anchor `target`. Dropped while `disabled`. */
	target?: string;
	/** Native `type` of the `<button>`. Ignored once `href` is set. */
	type?: "button" | "submit" | "reset";
	/** Busy: `aria-busy`, a spinner over the label, and no activation until it clears. */
	loading?: boolean;
	/** Disabled: no activation, no glass motion. */
	disabled?: boolean;
	/** Fires on activation. Never called while `disabled` or `loading`. `@click` reaches it. */
	onClick?: ((event: MouseEvent) => void) | ((event: MouseEvent) => void)[];
	/** Additional CSS classes. Set the corner radius here (`rounded-*`), read once on mount. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import {
	computed,
	onBeforeUnmount,
	onMounted,
	shallowRef,
	useAttrs,
	useTemplateRef,
	watch,
} from "vue";
import { callListener } from "../../internals/call-listener.js";
import { cn } from "../../utils.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachGlass,
	type GlassShape,
	type GlassView,
} from "../../internals/glass/glass-engine.js";

defineOptions({ name: "SmokedButton", inheritAttrs: false });

const {
	size = "md",
	glow = "violet",
	tone = "auto",
	backdrop = "none",
	pull = true,
	href = undefined,
	target = undefined,
	type = "button",
	loading = false,
	disabled = false,
	onClick,
	class: className = "",
} = defineProps<SmokedButtonProps>();

defineSlots<{ default?: () => unknown }>();

const attrs = useAttrs();

const hostRef = useTemplateRef<HTMLButtonElement | HTMLAnchorElement>("host");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
const innerRef = useTemplateRef<HTMLSpanElement>("inner");

defineExpose({ ref: hostRef });

// Shallow refs: the engine objects hold DOM nodes and GL state, never made reactive.
const view = shallowRef<GlassView | null>(null);
const shape = shallowRef<GlassShape | null>(null);

const reducedMotion = useReducedMotion();

const inert = computed(() => disabled || loading);

const SIZES: Record<SmokedButtonSize, string> = {
	sm: "h-9 px-4 text-[13px]",
	md: "h-11 px-6 text-sm",
	lg: "h-14 px-8 text-base",
};

// One view, one body shape on the button itself. Props are applied by the
// two watchers below; only the element is tracked here. `href` can swap the
// element between `<button>` and `<a>`, so the view follows the element.
let attachedHost: Element | null = null;
let mounted = false;

function detachView(): void {
	const v = view.value;
	view.value = null;
	shape.value = null;
	attachedHost = null;
	v?.detach();
}

function attachView(): void {
	const host = hostRef.value;
	const canvas = canvasRef.value;
	const inner = innerRef.value;
	if (!host || !canvas || !inner) return;
	attachedHost = host;
	const v = attachGlass({
		tone,
		host,
		canvas,
		inner,
		backdrop,
		reducedMotion: reducedMotion.value,
	});
	if (!v) return;
	// The corner radius comes from the consumer's class, read once.
	const radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
	const s = v.addShape(host, {
		kind: "body",
		radius,
		glow,
		swell: !inert.value,
		pull: pull && !inert.value,
		press: !inert.value,
	});
	view.value = v;
	shape.value = s;
}

onMounted(() => {
	mounted = true;
	attachView();
});

onBeforeUnmount(() => {
	mounted = false;
	detachView();
});

watch(
	hostRef,
	(host) => {
		if (!mounted || host === attachedHost) return;
		detachView();
		attachView();
	},
	{ flush: "post" }
);

watch(
	[view, () => tone, () => backdrop, reducedMotion],
	([v, nextTone, nextBackdrop, reduced]) => {
		v?.update({ tone: nextTone, backdrop: nextBackdrop, reducedMotion: reduced });
	},
	{ flush: "post" }
);

watch(
	[shape, () => glow, () => pull, inert],
	([s, nextGlow, nextPull, nextInert]) => {
		if (!s) return;
		s.update({
			glow: nextGlow,
			swell: !nextInert,
			pull: nextPull && !nextInert,
			press: !nextInert,
		});
		// Going inert mid-hover or mid-press settles the glass.
		if (nextInert) {
			s.hover(false);
			s.release();
		}
	},
	{ flush: "post" }
);

// Loading keeps the button focusable (focus is not thrown away mid-task)
// but refuses activation; an anchor has no native disabled state at all.
function handleClick(event: MouseEvent) {
	if (inert.value) {
		event.preventDefault();
		event.stopImmediatePropagation();
		return;
	}
	callListener(onClick, event);
}

const classes = computed(() =>
	cn(
		"fancy-smoked-button relative isolate inline-flex cursor-pointer items-center justify-center rounded-full font-medium tracking-tight whitespace-nowrap select-none",
		SIZES[size],
		inert.value && "cursor-default",
		className
	)
);

// Attributes the consumer passed, minus click listeners (they run once, through
// `handleClick`, so the busy and disabled guards cannot be bypassed), then the
// ones this component manages. A plain function, never a `computed`: the
// `useAttrs()` proxy only tracks on a property GET.
function hostAttrs(): Record<string, unknown> {
	const rest = Object.fromEntries(Object.entries(attrs).filter(([key]) => !/^onClick/.test(key)));
	const common = {
		"aria-busy": loading ? "true" : undefined,
		"data-glass-host": "",
		"data-glass-tone": tone === "auto" ? undefined : tone,
		"data-size": size,
		"data-loading": loading ? "" : undefined,
		"data-disabled": disabled ? "" : undefined,
	};
	if (href) {
		return {
			...rest,
			href: disabled ? undefined : href,
			target: disabled ? undefined : target,
			role: disabled ? "link" : rest.role,
			tabindex: disabled ? -1 : (rest.tabindex ?? rest.tabIndex),
			"aria-disabled": inert.value ? "true" : rest["aria-disabled"],
			...common,
		};
	}
	return {
		...rest,
		type,
		disabled,
		"aria-disabled": loading ? "true" : rest["aria-disabled"],
		...common,
	};
}
</script>

<template>
	<component
		:is="href ? 'a' : 'button'"
		ref="host"
		v-bind="hostAttrs()"
		:class="classes"
		@click="handleClick"
	>
		<canvas
			ref="canvas"
			class="fancy-smoked-button-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		<span ref="inner" class="fancy-smoked-button-inner">
			<span class="fancy-smoked-button-label"><slot /></span>
			<span v-if="loading" class="fancy-smoked-button-spinner" aria-hidden="true"></span>
		</span>
	</component>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-button {
	--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
	--sg-edge-top-20: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.2));
	--sg-halo-55: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.55));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-line-18: light-dark(rgb(23 23 28 / 0.18), rgb(242 241 236 / 0.18));
	--sg-ring: light-dark(#17171c, #f2f1ec);
	--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
	--sg-sheen-07: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.07));
	--sg-sheen-10: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.1));
	--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
	--sg-surface-hover-86: light-dark(rgb(255 255 255 / 0.84), rgb(22 22 27 / 0.86));
}

[data-glass-host][data-glass-tone="night"] {
	color-scheme: dark;
}

[data-glass-host][data-glass-tone="day"] {
	color-scheme: light;
}

.fancy-smoked-button {
	color: var(--sg-ink);
	border: 0;
	background: transparent;
	text-decoration: none;
	-webkit-tap-highlight-color: transparent;
	touch-action: manipulation;
}

/* The engine draws into a canvas larger than the button by the shadow
   bleed (24 px each side, GLASS_PAD), behind the label. */
.fancy-smoked-button-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

.fancy-smoked-button-inner {
	position: relative;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 0.5em;
	transform-origin: center;
}

.fancy-smoked-button-label {
	display: inline-flex;
	align-items: center;
	gap: 0.5em;
	transition: opacity var(--ft-duration-fast, 150ms)
		var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
}

[data-loading] .fancy-smoked-button-label {
	opacity: 0;
}

/* A thin ivory arc, centred over the hidden label (which keeps the width). */
.fancy-smoked-button-spinner {
	position: absolute;
	inset: 0;
	margin: auto;
	width: 1.15em;
	height: 1.15em;
	border-radius: 9999px;
	border: 1.5px solid var(--sg-line-18);
	border-top-color: var(--sg-ink);
	animation: fancy-smoked-button-spin 0.9s linear infinite;
}

@keyframes fancy-smoked-button-spin {
	to {
		transform: rotate(1turn);
	}
}

[data-disabled] {
	opacity: 0.45;
}

/* The focus ring sits on the real element: an ivory line with a dark
   halo either side, so it reads over light and dark pages alike. */
.fancy-smoked-button:focus-visible {
	outline: 2px solid var(--sg-ring);
	outline-offset: 3px;
	box-shadow: 0 0 0 6px var(--sg-halo-55);
}

/* CSS glass: on the server, before the first frame, and without WebGL2. */
.fancy-smoked-button:not([data-glass="on"]) {
	background: linear-gradient(180deg, var(--sg-sheen-07), transparent 45%), var(--sg-surface-84);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-20),
		inset 0 0 0 1px var(--sg-edge-16),
		0 8px 20px -8px var(--sg-shadow-50);
	-webkit-backdrop-filter: blur(12px) saturate(140%);
	backdrop-filter: blur(12px) saturate(140%);
}

/* Pointer hover only: a tap leaves :hover stuck on touch screens. */
@media (hover: hover) and (pointer: fine) {
	.fancy-smoked-button:not([data-glass="on"]):not([data-disabled]):not([data-loading]):hover {
		background:
			linear-gradient(180deg, var(--sg-sheen-10), transparent 45%), var(--sg-surface-hover-86);
	}
}

.fancy-smoked-button:not([data-glass="on"]):focus-visible {
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-20),
		inset 0 0 0 1px var(--sg-edge-16),
		0 0 0 6px var(--sg-halo-55);
}

.fancy-smoked-button:not([data-glass="on"]) .fancy-smoked-button-canvas {
	visibility: hidden;
}

@media (prefers-reduced-motion: reduce) {
	/* A still arc: aria-busy carries the state, the arc only shows it. */
	.fancy-smoked-button-spinner {
		animation: none;
	}
}

@media (forced-colors: active) {
	.fancy-smoked-button-canvas {
		display: none;
	}

	.fancy-smoked-button,
	.fancy-smoked-button:not([data-glass="on"]) {
		background: ButtonFace;
		color: ButtonText;
		border: 1px solid ButtonText;
		box-shadow: none;
		backdrop-filter: none;
	}

	.fancy-smoked-button:focus-visible {
		outline-color: Highlight;
	}

	.fancy-smoked-button-spinner {
		border-color: ButtonText;
		border-top-color: Highlight;
	}
}
</style>
