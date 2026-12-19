<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { MoltenButtonSize as CoreSize, MoltenButtonThemeInput } from "./molten-button-core.js";

export type MoltenButtonSize = CoreSize;

export interface MoltenButtonProps {
	/** Height, padding and type size. */
	size?: MoltenButtonSize;
	/**
	 * Liquid hue in degrees (the thin-film colour shifts around it). `null` lets the
	 * theme pick: magenta on dark pages, yellow on light ones.
	 */
	hue?: number | null;
	/** Ribbons of liquid erupt and orbit the body on hover and keyboard focus. */
	ribbons?: boolean;
	/** A faint blurred reflection under the button. */
	reflection?: boolean;
	/** The page the button sits on: `"auto"` reads it from the page and follows changes. */
	theme?: MoltenButtonThemeInput;
	/** Render an `<a>` instead of a `<button>`. */
	href?: string;
	/** Anchor `target`. Dropped while `disabled`. */
	target?: string;
	/** Native `type` of the `<button>`. Ignored once `href` is set. */
	type?: "button" | "submit" | "reset";
	/** Busy: `aria-busy`, a spinner over the label, and no activation until it clears. */
	loading?: boolean;
	/** Disabled: no activation, no liquid motion. */
	disabled?: boolean;
	/** Fires on activation. Never called while `disabled` or `loading`. `@click` reaches it. */
	onClick?: ((event: MouseEvent) => void) | ((event: MouseEvent) => void)[];
	/** Additional CSS classes. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import {
	computed,
	mergeProps,
	onBeforeUnmount,
	onMounted,
	ref,
	shallowRef,
	useAttrs,
	useTemplateRef,
	watch,
} from "vue";
import { callListener } from "../../internals/call-listener.js";
import { cn } from "../../utils.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import { attachMolten, type MoltenView } from "../../internals/molten/molten-engine.js";
import {
	MOLTEN_BUTTON_HUE,
	buttonScene,
	isPressKey,
	labelInk,
	normaliseButtonHue,
	normaliseSize,
	paintedHue,
	resolveTheme,
	type MoltenButtonTheme,
} from "./molten-button-core.js";

defineOptions({ name: "MoltenButton", inheritAttrs: false });

const {
	size = "md",
	hue = MOLTEN_BUTTON_HUE,
	ribbons = true,
	reflection = false,
	theme = "auto",
	href = undefined,
	target = undefined,
	type = "button",
	loading = false,
	disabled = false,
	onClick,
	class: className = "",
} = defineProps<MoltenButtonProps>();

defineSlots<{ default?: () => unknown }>();

const attrs = useAttrs();

const hostRef = useTemplateRef<HTMLButtonElement | HTMLAnchorElement>("host");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");

defineExpose({ ref: hostRef });

// Shallow ref: the engine view holds DOM nodes and GL state, never made reactive.
const view = shallowRef<MoltenView | null>(null);

const hovered = ref(false);
const focusVisible = ref(false);
const pressed = ref(false);
const pageTheme = ref<MoltenButtonTheme>("dark");
const pageKnown = ref(false);

const reduced = useReducedMotion();

const inert = computed(() => disabled || loading);
const sizeKey = computed(() => normaliseSize(size));
const hueDeg = computed(() => normaliseButtonHue(hue));
const fixedTheme = computed(() => (theme === "dark" || theme === "light" ? theme : null));
const resolvedTheme = computed<MoltenButtonTheme>(() => fixedTheme.value ?? pageTheme.value);
const painted = computed(() => paintedHue(hueDeg.value, resolvedTheme.value));
const ink = computed(() => labelInk(painted.value));

const scene = computed(() =>
	buttonScene({
		hovered: hovered.value,
		focusVisible: focusVisible.value,
		pressed: pressed.value,
		inert: inert.value,
		ribbons,
		hue: hueDeg.value,
		theme: resolvedTheme.value,
		reflection,
		reducedMotion: reduced.value,
	})
);

// Follow the page theme while `theme` is "auto": the computed colour scheme,
// a `dark` class on the root, then the system preference.
watch(
	[hostRef, () => theme],
	([host, nextTheme], _old, onCleanup) => {
		if (!host || nextTheme !== "auto") return;
		const doc = host.ownerDocument;
		const w = doc.defaultView;
		if (!w) return;
		const mq =
			typeof w.matchMedia === "function" ? w.matchMedia("(prefers-color-scheme: dark)") : null;
		const read = () => {
			// Read the parent: the host sets its own color-scheme from the result.
			const page = host.parentElement ?? doc.documentElement;
			pageTheme.value = resolveTheme("auto", {
				colorScheme: w.getComputedStyle(page).getPropertyValue("color-scheme"),
				rootDark: doc.documentElement.classList.contains("dark"),
				prefersDark: mq?.matches === true,
			});
			pageKnown.value = true;
		};
		read();
		let mo: MutationObserver | null = null;
		if (typeof w.MutationObserver !== "undefined") {
			mo = new w.MutationObserver(read);
			mo.observe(doc.documentElement, {
				attributes: true,
				attributeFilter: ["class", "style", "data-theme"],
			});
		}
		mq?.addEventListener?.("change", read);
		onCleanup(() => {
			mo?.disconnect();
			mq?.removeEventListener?.("change", read);
		});
	},
	{ flush: "post", immediate: true }
);

// Attach once per element (`href` can swap `<button>` and `<a>`); the first
// scene goes in with the attach so the first frame is already right.
let attachedHost: Element | null = null;
let mounted = false;

function detachView(): void {
	const v = view.value;
	view.value = null;
	attachedHost = null;
	v?.detach();
}

function attachView(): void {
	const host = hostRef.value;
	const canvas = canvasRef.value;
	if (!host || !canvas) return;
	attachedHost = host;
	const v = attachMolten({ host, canvas, scene: scene.value });
	if (!v) return;
	view.value = v;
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

// Props and interaction state go through the diffed setScene.
watch(
	[view, scene],
	([v, s]) => {
		v?.setScene(s);
	},
	{ flush: "post" }
);

// Going inert mid-hover or mid-press settles everything.
watch(
	inert,
	(on) => {
		if (on) pressed.value = false;
	},
	{ immediate: true }
);

function handlePointerEnter(event: PointerEvent) {
	// A tap leaves hover stuck on touch screens: touch only presses.
	if (event.pointerType !== "touch") hovered.value = true;
}

function handlePointerLeave() {
	hovered.value = false;
	pressed.value = false;
	view.value?.pointer(0, 0, false);
}

function handlePointerMove(event: PointerEvent) {
	if (!inert.value) view.value?.pointer(event.clientX, event.clientY, true);
}

function handlePointerDown(event: PointerEvent) {
	if (!inert.value && event.button === 0) pressed.value = true;
}

function handlePointerUp() {
	pressed.value = false;
}

function handlePointerCancel() {
	pressed.value = false;
}

function handleKeyDown(event: KeyboardEvent) {
	// A key on the focused element means keyboard focus: raise the ribbons.
	focusVisible.value = true;
	if (!inert.value && isPressKey(event.key, !!href, event.repeat)) pressed.value = true;
}

function handleKeyUp(event: KeyboardEvent) {
	if (isPressKey(event.key, !!href)) pressed.value = false;
}

function handleFocus(event: FocusEvent) {
	const el = event.currentTarget as HTMLElement;
	try {
		focusVisible.value = el.matches(":focus-visible");
	} catch {
		focusVisible.value = false;
	}
}

function handleBlur() {
	focusVisible.value = false;
	pressed.value = false;
}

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

const SIZES: Record<MoltenButtonSize, string> = {
	sm: "h-9 px-5 text-[13px]",
	md: "h-11 px-7 text-sm",
	lg: "h-14 px-9 text-base",
};

const classes = computed(() =>
	cn(
		"fancy-molten-button relative isolate inline-flex cursor-pointer items-center justify-center rounded-full font-semibold tracking-tight whitespace-nowrap select-none",
		SIZES[sizeKey.value],
		inert.value && "cursor-default",
		className
	)
);

const hostStyle = computed(() => `--molten-hue: ${Math.round(painted.value * 10) / 10}`);

// The component's own listeners run first, then the consumer's (as the Svelte
// wrapper does). Click listeners are taken out of the attributes: they run
// once, through `handleClick`, so the busy and disabled guards cannot be
// bypassed. A plain function, never a `computed`: the `useAttrs()` proxy only
// tracks on a property GET.
function hostAttrs(): Record<string, unknown> {
	const rest = Object.fromEntries(Object.entries(attrs).filter(([key]) => !/^onClick/.test(key)));
	const own = {
		onPointerenter: handlePointerEnter,
		onPointerleave: handlePointerLeave,
		onPointermove: handlePointerMove,
		onPointerdown: handlePointerDown,
		onPointerup: handlePointerUp,
		onPointercancel: handlePointerCancel,
		onKeydown: handleKeyDown,
		onKeyup: handleKeyUp,
		onFocus: handleFocus,
		onBlur: handleBlur,
		style: hostStyle.value,
	};
	const common = {
		"aria-busy": loading ? "true" : undefined,
		"data-molten-host": "",
		"data-molten-theme": fixedTheme.value ?? (pageKnown.value ? pageTheme.value : undefined),
		"data-ink": ink.value,
		"data-size": sizeKey.value,
		"data-pressed": pressed.value && !inert.value ? "" : undefined,
		"data-loading": loading ? "" : undefined,
		"data-disabled": disabled ? "" : undefined,
	};
	if (href) {
		return mergeProps(own, rest, {
			href: disabled ? undefined : href,
			target: disabled ? undefined : target,
			role: disabled ? "link" : rest.role,
			tabindex: disabled ? -1 : (rest.tabindex ?? rest.tabIndex),
			"aria-disabled": inert.value ? "true" : rest["aria-disabled"],
			...common,
		});
	}
	return mergeProps(own, rest, {
		type,
		disabled,
		"aria-disabled": loading ? "true" : rest["aria-disabled"],
		...common,
	});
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
			class="fancy-molten-button-canvas"
			aria-hidden="true"
			data-molten-canvas=""
			width="0"
			height="0"
		></canvas>
		<span class="fancy-molten-button-inner">
			<span class="fancy-molten-button-label"><slot /></span>
			<span v-if="loading" class="fancy-molten-button-spinner" aria-hidden="true"></span>
		</span>
	</component>
</template>

<style scoped>
/* --molten-hue is set on the host (degrees, unitless); every fallback colour
   derives from it so the CSS pill matches the liquid the engine paints. */
.fancy-molten-button {
	--mb-ink-light: #fff;
	--mb-ink-dark: #2a1606;
	--mb-ink: var(--mb-ink-light);
	--mb-ink-shadow: 0 1px 2px rgb(40 0 40 / 0.45);
	--mb-ring: light-dark(#17171c, #f2f1ec);
	--mb-halo: light-dark(rgb(255 255 255 / 0.75), rgb(16 16 20 / 0.6));
	color: var(--mb-ink);
	border: 0;
	background: transparent;
	text-decoration: none;
	-webkit-tap-highlight-color: transparent;
	touch-action: manipulation;
}

[data-molten-theme="dark"] {
	color-scheme: dark;
}

[data-molten-theme="light"] {
	color-scheme: light;
}

.fancy-molten-button[data-ink="dark"] {
	--mb-ink: var(--mb-ink-dark);
	--mb-ink-shadow: 0 1px 1px rgb(255 240 200 / 0.4);
}

/* The engine sizes and places the canvas (it overflows the button so the
   ribbons, glow and reflection have room); this only layers it. */
.fancy-molten-button-canvas {
	position: absolute;
	z-index: -1;
	pointer-events: none;
}

.fancy-molten-button-inner {
	position: relative;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 0.5em;
	transform-origin: center;
	transition: transform 260ms var(--ft-ease-overshoot, cubic-bezier(0.34, 1.56, 0.64, 1)); /* off-token: release spring paced to the liquid rebound */
}

/* The label rides the squash, a little less than the liquid. */
[data-pressed] .fancy-molten-button-inner {
	transform: scale(0.96, 0.92);
	transition-duration: 90ms; /* off-token: the press squash lands under the micro token */
	transition-timing-function: cubic-bezier(
		0.2,
		0,
		0,
		1
	); /* off-token: hard-in curve for the squash */
}

.fancy-molten-button-label {
	display: inline-flex;
	align-items: center;
	gap: 0.5em;
	text-shadow: var(--mb-ink-shadow);
	transition: opacity var(--ft-duration-fast, 150ms)
		var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
}

[data-loading] .fancy-molten-button-label {
	opacity: 0;
}

.fancy-molten-button-spinner {
	position: absolute;
	inset: 0;
	margin: auto;
	width: 1.15em;
	height: 1.15em;
	border-radius: 9999px;
	border: 1.5px solid color-mix(in srgb, currentColor 28%, transparent);
	border-top-color: currentColor;
	animation: fancy-molten-button-spin 0.9s linear infinite;
}

@keyframes fancy-molten-button-spin {
	to {
		transform: rotate(1turn);
	}
}

[data-disabled] {
	opacity: 0.45;
}

/* The focus ring sits on the real element, with a halo so it reads on light
   and dark pages alike; the ribbons rise behind it. */
.fancy-molten-button:focus-visible {
	outline: 2px solid var(--mb-ring);
	outline-offset: 3px;
	box-shadow: 0 0 0 6px var(--mb-halo);
}

/* CSS liquid: on the server, before the first frame and without WebGL2. A
   saturated capsule with a specular band, a bright rim and a soft glow. */
.fancy-molten-button:not([data-molten="on"]) {
	background:
		radial-gradient(
			80% 34% at 50% 22%,
			hsl(var(--molten-hue) 100% 92% / 0.75),
			hsl(var(--molten-hue) 100% 80% / 0) 70%
		),
		linear-gradient(
			180deg,
			hsl(var(--molten-hue) 100% 64%) 0%,
			hsl(var(--molten-hue) 92% 42%) 48%,
			hsl(var(--molten-hue) 88% 36%) 70%,
			hsl(calc(var(--molten-hue) - 18) 100% 58%) 100%
		);
	box-shadow:
		inset 0 0 0 1.5px hsl(var(--molten-hue) 100% 82% / 0.7),
		inset 0 -3px 6px hsl(calc(var(--molten-hue) + 24) 100% 70% / 0.45),
		0 6px 22px -6px hsl(var(--molten-hue) 100% 55% / 0.55);
}

/* The CSS pill keeps the body's mid-tone behind the label: dark ink hues sit
   lighter, so lift the mid-stops for them. */
.fancy-molten-button[data-ink="dark"]:not([data-molten="on"]) {
	background:
		radial-gradient(
			80% 34% at 50% 22%,
			hsl(var(--molten-hue) 100% 94% / 0.8),
			hsl(var(--molten-hue) 100% 80% / 0) 70%
		),
		linear-gradient(
			180deg,
			hsl(var(--molten-hue) 100% 70%) 0%,
			hsl(var(--molten-hue) 95% 52%) 48%,
			hsl(calc(var(--molten-hue) - 14) 95% 46%) 70%,
			hsl(var(--molten-hue) 100% 62%) 100%
		);
}

@media (hover: hover) and (pointer: fine) {
	.fancy-molten-button:not([data-molten="on"]):not([data-disabled]):not([data-loading]):hover {
		filter: saturate(1.15) brightness(1.06);
	}
}

.fancy-molten-button:not([data-molten="on"]):focus-visible {
	box-shadow:
		inset 0 0 0 1.5px hsl(var(--molten-hue) 100% 82% / 0.7),
		0 0 0 6px var(--mb-halo);
}

.fancy-molten-button:not([data-molten="on"]) .fancy-molten-button-canvas {
	visibility: hidden;
}

@media (prefers-reduced-motion: reduce) {
	.fancy-molten-button-inner,
	[data-pressed] .fancy-molten-button-inner {
		transition: none;
	}

	.fancy-molten-button-spinner {
		animation: none;
	}
}

@media (forced-colors: active) {
	.fancy-molten-button-canvas {
		display: none;
	}

	.fancy-molten-button,
	.fancy-molten-button:not([data-molten="on"]) {
		background: ButtonFace;
		color: ButtonText;
		border: 1px solid ButtonText;
		box-shadow: none;
		filter: none;
	}

	.fancy-molten-button-label {
		text-shadow: none;
	}

	.fancy-molten-button:focus-visible {
		outline-color: Highlight;
	}

	.fancy-molten-button-spinner {
		border-color: ButtonText;
		border-top-color: Highlight;
	}
}
</style>
