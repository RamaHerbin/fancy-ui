<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { MoltenSwitchSize, MoltenSwitchTheme } from "./molten-switch-core.js";

export type { MoltenSwitchSize, MoltenSwitchTheme };

export interface MoltenSwitchProps {
	/** Called with the new value whenever the switch is toggled by the user or a form reset. */
	onCheckedChange?: (checked: boolean) => void;
	/** Track size. */
	size?: MoltenSwitchSize;
	/** Liquid hue in degrees. Unset: a magenta on dark pages, a gold on light ones. */
	hue?: number;
	/** Hue while on, in degrees. Unset: the same as `hue`. */
	hueChecked?: number;
	/**
	 * The page the switch sits on: `"dark"`, `"light"`, or `"auto"`, read from the first
	 * opaque background behind it and again when the page theme changes.
	 */
	theme?: MoltenSwitchTheme;
	/** A toggle sheds small droplets that fall back into the track. */
	droplets?: boolean;
	/** A faint blurred reflection under the switch. It overflows the layout box downward. */
	reflection?: boolean;
	/** Blocks interaction and, like a disabled checkbox, leaves the value out of form submission. */
	disabled?: boolean;
	/** Name of the hidden input submitted with a form while the switch is on. */
	name?: string;
	/** Value submitted while on. Default `"on"`. */
	value?: string;
	/** Accessible name, rendered as `aria-label`. Skip it when the default slot supplies a visible label. */
	label?: string;
	/** Additional CSS classes, merged onto the wrapping `<label>`. */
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
import { cn } from "../../utils.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachMolten,
	MOLTEN_HUE_DARK,
	MOLTEN_HUE_LIGHT,
	type MoltenView,
} from "../../internals/molten/molten-engine.js";
import {
	buildSwitchScene,
	normaliseSwitchSize,
	resolveSwitchHue,
	resolveSwitchTheme,
	switchCheckedAt,
	switchDragFraction,
	switchIsDrag,
	switchKeyToggles,
	switchMetrics,
	switchThumbFraction,
	switchThumbX,
	themeFromBackground,
} from "./molten-switch-core.js";

defineOptions({ name: "MoltenSwitch", inheritAttrs: false });

const {
	onCheckedChange,
	size = "md",
	hue,
	hueChecked,
	theme = "auto",
	droplets = true,
	reflection = false,
	disabled = false,
	name,
	value,
	label,
	class: className,
} = defineProps<MoltenSwitchProps>();

/** Whether the switch is on. */
const checked = defineModel<boolean>("checked", { default: false });

defineSlots<{
	/** Visible label text, rendered beside the track; clicking it toggles the switch. */
	default?: () => unknown;
	/** Icon riding on the thumb while off. Decorative. */
	iconOff?: () => unknown;
	/** Icon riding on the thumb while on. Decorative. */
	iconOn?: () => unknown;
}>();

const attrs = useAttrs() as Record<string, unknown>;

const hostRef = useTemplateRef<HTMLButtonElement>("host");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
const innerRef = useTemplateRef<HTMLSpanElement>("inner");
defineExpose({ ref: hostRef });

const sizeKey = computed(() => normaliseSwitchSize(size));
const metrics = computed(() => switchMetrics(sizeKey.value));

// Shallow ref: the engine view holds DOM nodes and GL state, never made reactive.
const view = shallowRef<MoltenView | null>(null);

const reduced = useReducedMotion();

/** Writing direction and page theme, read from the DOM after mount. */
const rtl = ref(false);
const detected = ref<"dark" | "light" | null>(null);

const resolvedTheme = computed(() => resolveSwitchTheme(theme, detected.value));
/** The hue the CSS fallback paints: the engine's own default when none is given. */
const cssHue = computed(
	() =>
		resolveSwitchHue(hue, hueChecked, checked.value) ??
		(resolvedTheme.value === "light" ? MOLTEN_HUE_LIGHT : MOLTEN_HUE_DARK)
);
const restX = computed(() =>
	switchThumbX(switchThumbFraction(checked.value, rtl.value), metrics.value)
);

const scene = computed(() =>
	buildSwitchScene({
		checked: checked.value,
		rtl: rtl.value,
		hue,
		hueChecked,
		droplets,
		reflection,
		theme: resolvedTheme.value,
		reducedMotion: reduced.value,
	})
);

/** The first opaque background behind `el`, as a theme; the colour scheme when none is opaque. */
function readTheme(el: Element): "dark" | "light" | null {
	const win = el.ownerDocument.defaultView;
	if (!win) return null;
	for (let n: Element | null = el.parentElement; n; n = n.parentElement) {
		const t = themeFromBackground(win.getComputedStyle(n).backgroundColor);
		if (t) return t;
	}
	const scheme = win.getComputedStyle(el).colorScheme ?? "";
	if (/\bdark\b/.test(scheme) && !/\blight\b/.test(scheme)) return "dark";
	if (/\blight\b/.test(scheme) && !/\bdark\b/.test(scheme)) return "light";
	if (typeof win.matchMedia === "function") {
		return win.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
	}
	return null;
}

// Direction and theme: read at mount, again when an ancestor's class, theme
// attribute, style or dir changes. Runs whether or not the engine starts, so
// the CSS fallback also follows the page.
watch(
	hostRef,
	(h, _old, onCleanup) => {
		if (!h) return;
		const read = () => {
			rtl.value = getComputedStyle(h).direction === "rtl";
			detected.value = readTheme(h);
		};
		read();
		if (typeof MutationObserver === "undefined") return;
		const mo = new MutationObserver((records) => {
			if (records.some((r) => r.target instanceof Element && r.target.contains(h))) read();
		});
		mo.observe(h.ownerDocument.documentElement, {
			attributes: true,
			attributeFilter: ["class", "style", "dir", "data-theme"],
			subtree: true,
		});
		onCleanup(() => mo.disconnect());
	},
	{ flush: "post", immediate: true }
);

// One view per mount. The first scene is passed in so the thumb is already in
// place on the first frame.
let drag: { id: number; x: number; start: number; moved: boolean; at: number } | null = null;

function attachView(): void {
	const h = hostRef.value;
	const c = canvasRef.value;
	const i = innerRef.value;
	if (!h || !c || !i) return;
	view.value = attachMolten({ host: h, canvas: c, inner: i, scene: scene.value });
}

function detachView(): void {
	const v = view.value;
	view.value = null;
	drag = null;
	v?.detach();
}

onMounted(attachView);
onBeforeUnmount(detachView);

// Every prop change reaches the engine as one diffed scene.
watch(
	[view, scene],
	([v, s]) => {
		v?.setScene(s);
	},
	{ flush: "post" }
);

function setChecked(next: boolean): void {
	if (next === checked.value) return;
	checked.value = next;
	onCheckedChange?.(next);
}

/** The state a form reset returns to: the one the switch was created with. */
const initialChecked = checked.value;

watch(
	hostRef,
	(h, _old, onCleanup) => {
		const form = h?.form;
		if (!form) return;
		let timer = 0;
		const onReset = () => {
			clearTimeout(timer);
			timer = window.setTimeout(() => setChecked(initialChecked), 0);
		};
		form.addEventListener("reset", onReset);
		onCleanup(() => {
			clearTimeout(timer);
			form.removeEventListener("reset", onReset);
		});
	},
	{ flush: "post", immediate: true }
);

// ---- pointer drag -------------------------------------------------------------
// A press that travels along the track drags the thumb through the liquid;
// letting go lands it on the nearer end. A press that stays put is a click.

/** Set when a drag ended, so the click that follows the pointerup does not toggle again. */
let swallowClick = false;
let swallowTimer = 0;

function handlePointerDown(event: PointerEvent) {
	swallowClick = false;
	if (disabled || event.button !== 0 || !event.isPrimary) return;
	const start = switchThumbFraction(checked.value, rtl.value);
	drag = { id: event.pointerId, x: event.clientX, start, moved: false, at: start };
	try {
		(event.currentTarget as HTMLButtonElement).setPointerCapture?.(event.pointerId);
	} catch {
		// A synthetic event has no active pointer to capture.
	}
}

function handlePointerMove(event: PointerEvent) {
	const d = drag;
	if (!d || d.id !== event.pointerId) return;
	const dx = event.clientX - d.x;
	if (!d.moved) {
		if (!switchIsDrag(dx)) return;
		d.moved = true;
		// The thumb follows the finger: no droplets for every step of the way.
		view.value?.setScene({ droplets: false });
	}
	d.at = switchDragFraction(d.start, dx, metrics.value);
	view.value?.setScene({ thumb: d.at });
}

function endDrag(commit: boolean): void {
	const d = drag;
	drag = null;
	if (!d?.moved) return;
	swallowClick = true;
	clearTimeout(swallowTimer);
	swallowTimer = window.setTimeout(() => (swallowClick = false), 0);
	const next = commit ? switchCheckedAt(d.at, rtl.value, checked.value) : checked.value;
	if (next !== checked.value) {
		// The scene watcher sends the end position with droplets back on: one shed.
		setChecked(next);
		return;
	}
	// Back where it started: settle without shedding, then restore droplets.
	view.value?.setScene({ thumb: switchThumbFraction(checked.value, rtl.value) });
	view.value?.setScene({ droplets });
}

function handlePointerUp(event: PointerEvent) {
	if (drag?.id === event.pointerId) endDrag(true);
}

function handlePointerCancel(event: PointerEvent) {
	if (drag?.id === event.pointerId) endDrag(false);
}

onBeforeUnmount(() => clearTimeout(swallowTimer));

// ---- click and keys -----------------------------------------------------------

function handleClick(event: MouseEvent) {
	if (swallowClick) {
		swallowClick = false;
		return;
	}
	if (disabled || event.defaultPrevented) return;
	setChecked(!checked.value);
}

// Space and Enter toggle on keydown; the native click they would also
// trigger is prevented so a key never toggles twice.
function handleKeydown(event: KeyboardEvent) {
	if (event.defaultPrevented) return;
	if (event.key === " " || event.key === "Enter") event.preventDefault();
	if (disabled || !switchKeyToggles(event.key, event.repeat)) return;
	setChecked(!checked.value);
}

const wrapperClasses = computed(() =>
	cn(
		"fancy-molten-switch-wrap inline-flex items-center gap-3 text-sm",
		disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
		className
	)
);

// The consumer's listeners run first, then the switch's own (as the Svelte
// wrapper does). A plain function, never a `computed`: the `useAttrs()` proxy
// only tracks on a property GET.
function hostAttrs(): Record<string, unknown> {
	return mergeProps(
		{ ...attrs },
		{
			onClick: handleClick,
			onKeydown: handleKeydown,
			onPointerdown: handlePointerDown,
			onPointermove: handlePointerMove,
			onPointerup: handlePointerUp,
			onPointercancel: handlePointerCancel,
			style: { "--molten-switch-hue": cssHue.value },
		}
	);
}
</script>

<template>
	<label :class="wrapperClasses" :data-size="sizeKey" :data-disabled="disabled ? '' : undefined">
		<button
			v-bind="hostAttrs()"
			ref="host"
			type="button"
			role="switch"
			class="fancy-molten-switch"
			:aria-checked="checked"
			:aria-label="label ?? (attrs['aria-label'] as string | undefined)"
			:disabled="disabled"
			:data-size="sizeKey"
			:data-state="checked ? 'checked' : 'unchecked'"
			:data-theme="resolvedTheme"
		>
			<canvas ref="canvas" class="fancy-molten-switch-canvas" aria-hidden="true"></canvas>
			<span
				ref="inner"
				class="fancy-molten-switch-inner"
				aria-hidden="true"
				:style="{ '--molten-switch-rest-x': `${restX}px` }"
			>
				<span class="fancy-molten-switch-thumb">
					<span v-if="$slots.iconOff" class="fancy-molten-switch-icon" data-icon="off"
						><slot name="iconOff"
					/></span>
					<span v-if="$slots.iconOn" class="fancy-molten-switch-icon" data-icon="on"
						><slot name="iconOn"
					/></span>
				</span>
			</span>
		</button>
		<span v-if="$slots.default" class="fancy-molten-switch-label"><slot /></span>
		<input
			v-if="name && checked && !disabled"
			type="hidden"
			:name="name"
			:value="value ?? 'on'"
			:form="attrs.form as string | undefined"
		/>
	</label>
</template>

<style scoped>
.fancy-molten-switch-wrap {
	-webkit-tap-highlight-color: transparent;
}

/* The liquid bulges past the track while the thumb crosses: the label
	   keeps clear of it, with extra room on top of the flex gap per size. */
.fancy-molten-switch-label {
	margin-inline-start: 10px;
}

.fancy-molten-switch-wrap[data-size="sm"] .fancy-molten-switch-label {
	margin-inline-start: 8px;
}

.fancy-molten-switch-wrap[data-size="lg"] .fancy-molten-switch-label {
	margin-inline-start: 14px;
}

/* The native switch is the host: the engine sizes the canvas around it and
	   writes data-molten="on" once the liquid is drawn. */
.fancy-molten-switch {
	--molten-switch-ring: #f4f2ee;
	--molten-switch-ink: #1a1824;
	position: relative;
	isolation: isolate;
	display: inline-block;
	flex: none;
	margin: 0;
	padding: 0;
	border: 0;
	border-radius: 9999px;
	background: transparent;
	color: inherit;
	font: inherit;
	cursor: inherit;
	vertical-align: middle;
	appearance: none;
	touch-action: pan-y;
	-webkit-user-select: none;
	user-select: none;
}

.fancy-molten-switch[data-theme="light"] {
	--molten-switch-ring: #17151f;
}

/* Geometry per size, mirrored by MOLTEN_SWITCH_SIZES in the core. The thumb
	   is 0.86 of the height, as the engine draws it. */
.fancy-molten-switch[data-size="sm"] {
	width: 50px;
	height: 24px;
}

.fancy-molten-switch[data-size="md"] {
	width: 66px;
	height: 30px;
}

.fancy-molten-switch[data-size="lg"] {
	width: 88px;
	height: 40px;
}

/* The engine writes the canvas's size and left/top: it overflows the track
	   to leave room for the bulge and the droplets. */
.fancy-molten-switch-canvas {
	position: absolute;
	z-index: -1;
	pointer-events: none;
}

.fancy-molten-switch:focus-visible {
	outline: 2px solid var(--molten-switch-ring);
	outline-offset: 4px;
}

.fancy-molten-switch-inner {
	position: absolute;
	inset: 0;
	pointer-events: none;
}

/* Rides on the thumb: the engine's spring position when it runs, the
	   resting end otherwise. */
.fancy-molten-switch-thumb {
	position: absolute;
	top: 50%;
	left: var(--molten-thumb-x, var(--molten-switch-rest-x));
	height: 86%;
	aspect-ratio: 1;
	display: grid;
	place-items: center;
	border-radius: 9999px;
	color: var(--molten-switch-ink);
	transform: translate(-50%, -50%);
}

.fancy-molten-switch-icon {
	grid-area: 1 / 1;
	display: grid;
	place-items: center;
	width: 56%;
	height: 56%;
	opacity: 0;
	/* A pale halo keeps the ink legible where the lens shows the liquid through. */
	filter: drop-shadow(0 0 1.5px rgb(255 255 255 / 0.7));
}

.fancy-molten-switch-icon :deep(svg) {
	width: 100%;
	height: 100%;
}

.fancy-molten-switch[data-state="unchecked"] .fancy-molten-switch-icon[data-icon="off"],
.fancy-molten-switch[data-state="checked"] .fancy-molten-switch-icon[data-icon="on"] {
	opacity: 1;
}

@media (prefers-reduced-motion: no-preference) {
	.fancy-molten-switch-icon {
		transition: opacity var(--ft-duration-fast, 150ms) ease;
	}

	.fancy-molten-switch:not([data-molten="on"]) .fancy-molten-switch-thumb {
		transition: left 240ms cubic-bezier(0.34, 1.4, 0.64, 1); /* off-token: fallback thumb spring, softer than overshoot */
	}

	.fancy-molten-switch:not([data-molten="on"]) {
		transition: background var(--ft-duration-exit, 200ms) ease;
	}
}

/* CSS liquid: on the server, before the first frame, without WebGL2 and
	   after a lost context. A glossy pill of the same hue, a pearl thumb. */
.fancy-molten-switch:not([data-molten="on"]) {
	background:
		linear-gradient(180deg, rgb(255 255 255 / 0.55), rgb(255 255 255 / 0) 42%),
		linear-gradient(
			180deg,
			hsl(var(--molten-switch-hue) 100% 70%),
			hsl(var(--molten-switch-hue) 92% 46%) 58%,
			hsl(var(--molten-switch-hue) 88% 32%)
		);
	box-shadow:
		inset 0 0 0 1px hsl(var(--molten-switch-hue) 100% 85% / 0.7),
		inset 0 -3px 6px hsl(var(--molten-switch-hue) 90% 22% / 0.45),
		0 4px 14px hsl(var(--molten-switch-hue) 90% 40% / 0.35);
}

/* Off on a dark page: the liquid cools to dark chrome. */
.fancy-molten-switch[data-theme="dark"][data-state="unchecked"]:not([data-molten="on"]) {
	background:
		linear-gradient(180deg, rgb(255 255 255 / 0.22), rgb(255 255 255 / 0) 45%),
		linear-gradient(180deg, #4a4655, #24212c 60%, #17151d);
	box-shadow:
		inset 0 0 0 1px rgb(255 255 255 / 0.22),
		inset 0 -3px 6px rgb(0 0 0 / 0.4),
		0 4px 12px rgb(0 0 0 / 0.35);
}

/* On a light page: off is a neutral steel of its own, and a dark rim on the
   track plus a ring on the thumb hold 3:1 against the page and the liquid. */
.fancy-molten-switch[data-theme="light"]:not([data-molten="on"]) {
	box-shadow:
		inset 0 0 0 1px hsl(var(--molten-switch-hue) 90% 28%),
		inset 0 -3px 6px hsl(var(--molten-switch-hue) 90% 22% / 0.45),
		0 4px 14px hsl(var(--molten-switch-hue) 90% 40% / 0.35);
}

.fancy-molten-switch[data-theme="light"][data-state="unchecked"]:not([data-molten="on"]) {
	background:
		linear-gradient(180deg, rgb(255 255 255 / 0.32), rgb(255 255 255 / 0) 45%),
		linear-gradient(180deg, #8f8b9a, #6b6776 60%, #57535f);
	box-shadow:
		inset 0 0 0 1px #34303d,
		inset 0 -3px 6px rgb(0 0 0 / 0.3),
		0 3px 10px rgb(0 0 0 / 0.2);
}

.fancy-molten-switch:not([data-molten="on"]) .fancy-molten-switch-thumb {
	background:
		radial-gradient(circle at 50% 58%, #f7f6fb 0 46%, transparent 62%),
		radial-gradient(circle at 32% 28%, #ffffff, #e4e1ee 55%, #b9b4c8);
	box-shadow:
		inset 0 0 0 1.5px rgb(255 255 255 / 0.85),
		inset 0 -2px 3px rgb(80 70 110 / 0.25),
		0 2px 5px rgb(0 0 0 / 0.3);
}

.fancy-molten-switch[data-theme="light"]:not([data-molten="on"]) .fancy-molten-switch-thumb {
	box-shadow:
		0 0 0 1px rgb(23 21 31 / 0.55),
		inset 0 0 0 1.5px rgb(255 255 255 / 0.85),
		inset 0 -2px 3px rgb(80 70 110 / 0.25),
		0 2px 5px rgb(0 0 0 / 0.3);
}

.fancy-molten-switch:not([data-molten="on"]) .fancy-molten-switch-canvas {
	visibility: hidden;
}

@media (forced-colors: active) {
	.fancy-molten-switch-canvas {
		display: none;
	}

	.fancy-molten-switch,
	.fancy-molten-switch:not([data-molten="on"]),
	.fancy-molten-switch[data-theme="dark"][data-state="unchecked"]:not([data-molten="on"]),
	.fancy-molten-switch[data-theme="light"]:not([data-molten="on"]),
	.fancy-molten-switch[data-theme="light"][data-state="unchecked"]:not([data-molten="on"]) {
		background: Canvas;
		border: 1px solid ButtonText;
		box-shadow: none;
	}

	.fancy-molten-switch .fancy-molten-switch-thumb,
	.fancy-molten-switch:not([data-molten="on"]) .fancy-molten-switch-thumb,
	.fancy-molten-switch[data-theme="light"]:not([data-molten="on"]) .fancy-molten-switch-thumb {
		left: var(--molten-switch-rest-x);
		background: ButtonText;
		box-shadow: none;
		color: Canvas;
		forced-color-adjust: none;
	}

	.fancy-molten-switch[data-state="checked"] .fancy-molten-switch-thumb {
		background: Highlight;
		color: HighlightText;
	}

	.fancy-molten-switch-icon {
		filter: none;
	}

	.fancy-molten-switch:focus-visible {
		outline-color: Highlight;
	}
}

/* A finger needs a 44 px target: an invisible margin around the track. */
@media (pointer: coarse) {
	.fancy-molten-switch::after {
		content: "";
		position: absolute;
		inset: min(0px, calc(50% - 22px));
		z-index: -2;
	}
}
</style>
