<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { GlassTone } from "../../internals/glass/glass-engine.js";
import type { SmokedSwitchSize } from "./smoked-switch-core.js";

export type { SmokedSwitchSize };

export interface SmokedSwitchProps {
	/** Called with the new value whenever the switch is activated. */
	onCheckedChange?: (checked: boolean) => void;
	/** A consumer `@change`, run once after the internal toggle. */
	onChange?: (event: Event) => void;
	/** Track and knob size. */
	size?: SmokedSwitchSize;
	/** Light colour of the track while on: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Blocks interaction; excluded from form submission. Overridden by a surrounding FormField. */
	disabled?: boolean;
	/** Native `required`. Overridden by a surrounding FormField. */
	required?: boolean;
	/** Element id. Overridden by a surrounding FormField's own `controlId`. */
	id?: string;
	/** Native `name`, read on form submission. */
	name?: string;
	/** Form value submitted while on. */
	value?: string;
	/**
	 * Accessible name, rendered as `aria-label`. For a switch with no visible
	 * default-slot text; skip it when the slot already supplies the label.
	 */
	label?: string;
	/** Additional CSS classes, merged onto the wrapping `<label>`. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import {
	computed,
	nextTick,
	onBeforeUnmount,
	onMounted,
	shallowRef,
	useAttrs,
	useTemplateRef,
	watch,
} from "vue";
import { callListener } from "../../internals/call-listener.js";
import { cn } from "../../utils.js";
import { useField } from "../../internals/field.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachGlass,
	resolveGlassHue,
	type GlassShape,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import {
	createSpring,
	snapSpring,
	stepSpring,
	type GlassSpring,
} from "../../internals/glass/glass-spring.js";
import {
	SWITCH_SPRING,
	SWITCH_SWELL_UNTIL,
	switchGlowPoint,
	switchKnobRect,
	switchMetrics,
	switchTravel,
} from "./smoked-switch-core.js";

defineOptions({ name: "SmokedSwitch", inheritAttrs: false });

const attrs = useAttrs() as Record<string, string | undefined>;

const {
	onCheckedChange,
	onChange,
	size = "md",
	glow = "violet",
	tone = "auto",
	disabled = false,
	required = false,
	id,
	name,
	value,
	label,
	class: className,
} = defineProps<SmokedSwitchProps>();

/** Whether the switch is on. */
const checked = defineModel<boolean>("checked", { default: false });

defineSlots<{
	/** Visible label text, rendered beside the track. */
	default?: () => unknown;
}>();

const hostRef = useTemplateRef<HTMLSpanElement>("host");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
const inputRef = useTemplateRef<HTMLInputElement>("input");
defineExpose({ ref: inputRef });

/** While the knob crosses, the glass lens tracks it this tightly (Hz, critically damped). */
const TRACK_FREQUENCY = 60;

// Undefined outside a FormField: every computed below then falls back to
// this component's own props, exactly as Switch does.
const field = useField();
const effectiveId = computed(() => field?.controlId ?? id);
const effectiveDisabled = computed(() => field?.disabled ?? disabled);
const effectiveRequired = computed(() => field?.required ?? required);
const effectiveInvalid = computed(() => field?.invalid ?? false);

const metrics = computed(() => switchMetrics(size));
/** The glow as a colour, for the CSS fallback track. */
const glowColor = computed(
	() =>
		`rgb(${resolveGlassHue(glow)
			.map((c) => Math.round(c * 255))
			.join(" ")})`
);

// Shallow refs: the engine objects hold DOM nodes and GL state, never made reactive.
const view = shallowRef<GlassView | null>(null);
let track: GlassShape | null = null;
let knob: GlassShape | null = null;

// `matchMedia` is only asked from `onMounted`; the query starts before the
// engine is attached below, so the first frame already knows.
const reduced = useReducedMotion();

const pos: GlassSpring = createSpring(checked.value ? 1 : 0, ...SWITCH_SPRING);
let rtl = false;
let raf = 0;
let last = 0;
/** Where the current crossing started, to know when it is half-way. */
let from = 0;
let swelling = false;
let lit = false;
/** The geometry the light was placed for. */
let litAt = "";
let resizeObserver: ResizeObserver | null = null;
let dirObserver: MutationObserver | null = null;

/** Calls `onChange` when a `dir` attribute changes on `el` or an ancestor. */
function observeDir(el: Element, onDirChange: () => void): MutationObserver | null {
	if (typeof MutationObserver === "undefined") return null;
	const mo = new MutationObserver((records) => {
		if (records.some((r) => r.target.contains(el))) onDirChange();
	});
	mo.observe(el.ownerDocument.documentElement, {
		attributes: true,
		attributeFilter: ["dir"],
		subtree: true,
	});
	return mo;
}

function trackRect() {
	return { x: 0, y: 0, width: metrics.value.width, height: metrics.value.height };
}

function knobRect() {
	const speed = pos.velocity * switchTravel(metrics.value);
	return switchKnobRect(pos.value, metrics.value, rtl, reduced.value ? 0 : speed);
}

function pushKnob(): void {
	knob?.update({ rect: knobRect(), layoutFrequency: TRACK_FREQUENCY, layoutDamping: 1 });
}

function glowKey(): string {
	return `${metrics.value.width}:${metrics.value.height}:${rtl}`;
}

/**
 * Light the track and the knob from the knob's on position, or let the
 * light fade. The light is held for as long as the switch is on.
 */
function setLight(on: boolean): void {
	const host = hostRef.value;
	if (!track || !host) return;
	if (on === lit) return;
	lit = on;
	if (!on) {
		track.release();
		knob?.release();
		return;
	}
	litAt = glowKey();
	const r = host.getBoundingClientRect();
	const p = switchGlowPoint(metrics.value, rtl);
	track.press(r.left + p.x, r.top + p.y);
	knob?.press(r.left + p.x, r.top + p.y);
}

function settleSwell(): void {
	if (!swelling) return;
	swelling = false;
	knob?.hover(false);
}

function stopLoop(): void {
	if (raf) cancelAnimationFrame(raf);
	raf = 0;
	last = 0;
}

function frame(now: number): void {
	raf = 0;
	const dt = last ? (now - last) / 1000 : 1 / 60;
	last = now;
	const moving = stepSpring(pos, dt);
	// Half-way across, the knob stops swelling and the track takes the light.
	if (Math.abs(pos.value - from) >= SWITCH_SWELL_UNTIL) {
		settleSwell();
		setLight(pos.target === 1);
	}
	pushKnob();
	if (moving) raf = requestAnimationFrame(frame);
	else {
		last = 0;
		settleSwell();
		setLight(pos.target === 1);
	}
}

/** Send the knob to `on`: a spring with a swell on the way, or a jump. */
function moveTo(on: boolean): void {
	const target = on ? 1 : 0;
	if (pos.target === target && !raf) return;
	pos.target = target;
	from = pos.value;
	if (!on) setLight(false);
	if (reduced.value || !view.value) {
		stopLoop();
		snapSpring(pos);
		settleSwell();
		pushKnob();
		setLight(on);
		return;
	}
	if (!swelling) {
		swelling = true;
		knob?.hover(true);
	}
	if (!raf) raf = requestAnimationFrame(frame);
}

function relayout(): void {
	const host = hostRef.value;
	if (!host) return;
	rtl = getComputedStyle(host).direction === "rtl";
	track?.update({ rect: trackRect(), radius: metrics.value.height / 2 });
	knob?.update({ radius: metrics.value.knob / 2 });
	pushKnob();
	if (lit && litAt !== glowKey()) {
		// The light was placed for another geometry: place it again.
		lit = false;
		setLight(true);
	}
}

// One view per mount: the track as a body, the knob as a lens. Both are
// anchored on the decorative canvas, which takes no pointer events, so the
// engine's own listeners never fire: the wrapper drives the swell and the
// light from the switch state.
onMounted(() => {
	const host = hostRef.value;
	const canvas = canvasRef.value;
	if (!host || !canvas) return;
	const v = attachGlass({ tone, host, canvas, reducedMotion: reduced.value });
	if (!v) return;
	rtl = getComputedStyle(host).direction === "rtl";
	snapSpring(pos);
	track = v.addShape(canvas, {
		kind: "body",
		radius: metrics.value.height / 2,
		glow,
		swell: true,
		press: true,
		rect: trackRect(),
	});
	knob = v.addShape(canvas, {
		kind: "lens",
		radius: metrics.value.knob / 2,
		glow,
		swell: true,
		press: true,
		rect: knobRect(),
		layoutFrequency: TRACK_FREQUENCY,
		layoutDamping: 1,
	});
	lit = false;
	setLight(pos.target === 1);
	resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(relayout);
	resizeObserver?.observe(host);
	dirObserver = observeDir(host, relayout);
	view.value = v;
});

onBeforeUnmount(() => {
	resizeObserver?.disconnect();
	dirObserver?.disconnect();
	resizeObserver = null;
	dirObserver = null;
	stopLoop();
	swelling = false;
	lit = false;
	const v = view.value;
	view.value = null;
	track = null;
	knob = null;
	v?.detach();
});

watch(
	[view, () => tone, reduced],
	([v, nextTone, isReduced]) => {
		v?.update({ tone: nextTone, reducedMotion: isReduced });
	},
	{ flush: "post" }
);

watch(
	() => glow,
	(g) => {
		if (!view.value) return;
		track?.update({ glow: g });
		knob?.update({ glow: g });
	},
	{ flush: "post" }
);

// A new size: new rects for the track and the knob.
watch(
	metrics,
	() => {
		if (view.value) relayout();
	},
	{ flush: "post" }
);

// The state drives the glass, whoever changed it (a click, a key, a binding).
watch(checked, (on) => moveTo(on), { flush: "post" });

/** The state a form reset returns to: the one the switch was created with. */
const initialChecked = checked.value;

// A form reset puts the native box back on its default state and fires no
// change event. The default is set to the authored state, and once the
// reset has run the switch returns to it.
let resetForm: HTMLFormElement | null = null;
let resetTimer = 0;
function onFormReset() {
	clearTimeout(resetTimer);
	resetTimer = window.setTimeout(() => {
		if (checked.value === initialChecked) return;
		checked.value = initialChecked;
		onCheckedChange?.(initialChecked);
	}, 0);
}
onMounted(() => {
	const input = inputRef.value;
	if (!input) return;
	input.defaultChecked = initialChecked;
	resetForm = input.form;
	resetForm?.addEventListener("reset", onFormReset);
});
onBeforeUnmount(() => {
	clearTimeout(resetTimer);
	resetForm?.removeEventListener("reset", onFormReset);
	resetForm = null;
});

function handleChange(event: Event) {
	const input = event.currentTarget as HTMLInputElement;
	// A synthetic event can walk past the native disabled guard: put the
	// box back so the visible state never drifts from the model.
	if (effectiveDisabled.value) {
		input.checked = checked.value;
		return;
	}
	const next = input.checked;
	checked.value = next;
	onCheckedChange?.(next);
	callListener(onChange, event);
	// A parent that owns `checked` and declines the write leaves the prop
	// unchanged while the browser has already flipped the native box: once the
	// flush is done, put the native state back on the model. A no-op when the
	// write was accepted.
	nextTick().then(() => {
		input.checked = checked.value;
	});
}

// The knob swells a little as it is pressed, before it crosses.
function anticipate(): void {
	if (effectiveDisabled.value || reduced.value || swelling) return;
	swelling = true;
	knob?.hover(true);
}

function cancelAnticipation(): void {
	if (!raf) settleSwell();
}

function handleKeydown(event: KeyboardEvent) {
	if (event.key === " " && !event.repeat) anticipate();
}

function handleKeyup(event: KeyboardEvent) {
	if (event.key === " ") queueMicrotask(cancelAnticipation);
}

function handleEnter() {
	if (!effectiveDisabled.value) track?.hover(true);
}

function handleLeave() {
	track?.hover(false);
	cancelAnticipation();
}

const wrapperClasses = computed(() =>
	cn(
		"fancy-smoked-switch-wrap inline-flex items-center gap-2.5 text-sm",
		effectiveDisabled.value ? "cursor-not-allowed opacity-50" : "cursor-pointer",
		className
	)
);
</script>

<template>
	<label
		:class="wrapperClasses"
		:style="{ '--fancy-smoked-switch-glow': glowColor }"
		:data-disabled="effectiveDisabled ? '' : undefined"
		@pointerenter="handleEnter"
		@pointerleave="handleLeave"
	>
		<span
			ref="host"
			class="fancy-smoked-switch"
			data-glass-host=""
			:data-glass-tone="tone === 'auto' ? undefined : tone"
			:data-size="size"
			:data-state="checked ? 'checked' : 'unchecked'"
		>
			<canvas
				ref="canvas"
				class="fancy-smoked-switch-canvas"
				aria-hidden="true"
				data-glass-canvas=""
			></canvas>
			<span class="fancy-smoked-switch-knob" aria-hidden="true"></span>
			<input
				v-bind="attrs"
				ref="input"
				type="checkbox"
				role="switch"
				class="fancy-smoked-switch-input"
				:id="effectiveId"
				:name="name"
				:value="value"
				:checked="checked"
				:disabled="effectiveDisabled"
				:required="effectiveRequired"
				:aria-checked="checked"
				:aria-invalid="
					effectiveInvalid ? 'true' : (attrs['aria-invalid'] as 'true' | 'false' | undefined)
				"
				:aria-describedby="
					[field?.describedBy, attrs['aria-describedby']].filter(Boolean).join(' ') || undefined
				"
				:aria-label="label ?? attrs['aria-label']"
				@change="handleChange"
				@pointerdown="(e: PointerEvent) => e.button === 0 && anticipate()"
				@pointercancel="cancelAnticipation"
				@keydown="handleKeydown"
				@keyup="handleKeyup"
				@blur="cancelAnticipation"
			/>
		</span>
		<span v-if="$slots.default" class="fancy-smoked-switch-label"><slot /></span>
	</label>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-switch-wrap {
	--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
	--sg-edge-35: light-dark(rgb(23 23 28 / 0.3), rgb(242 241 236 / 0.35));
	--sg-edge-top-18: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.18));
	--sg-halo-55: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.55));
	--sg-ring: light-dark(#17171c, #f2f1ec);
	--sg-shadow-45: light-dark(rgb(22 24 36 / 0.14), rgb(0 0 0 / 0.45));
	--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
	--sg-sheen-08: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.08));
	--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
	--sg-surface-90: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.9));
}

[data-glass-host][data-glass-tone="night"] {
	color-scheme: dark;
}

[data-glass-host][data-glass-tone="day"] {
	color-scheme: light;
}

.fancy-smoked-switch-wrap {
	-webkit-tap-highlight-color: transparent;
}

.fancy-smoked-switch {
	--fancy-smoked-switch-inset: 4px;
	position: relative;
	isolation: isolate;
	display: inline-block;
	flex: none;
	border-radius: 9999px;
	vertical-align: middle;
}

/* Geometry per size, mirrored by SMOKED_SWITCH_SIZES in the core. */
.fancy-smoked-switch[data-size="sm"] {
	--fancy-smoked-switch-knob: 14px;
	width: 40px;
	height: 22px;
}

.fancy-smoked-switch[data-size="md"] {
	--fancy-smoked-switch-knob: 20px;
	width: 52px;
	height: 28px;
}

.fancy-smoked-switch[data-size="lg"] {
	--fancy-smoked-switch-knob: 26px;
	width: 64px;
	height: 34px;
}

/* The engine draws into a canvas larger than the track by the shadow
   bleed (24 px each side, GLASS_PAD), behind the input. */
.fancy-smoked-switch-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

/* The native switch covers the track: it takes the clicks, the keys, the
   focus ring and the form value. The glass under it is decoration. */
.fancy-smoked-switch-input {
	appearance: none;
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	margin: 0;
	border: 0;
	border-radius: inherit;
	background: transparent;
	cursor: inherit;
}

.fancy-smoked-switch-input:focus-visible {
	outline: 2px solid var(--sg-ring);
	outline-offset: 3px;
	box-shadow: 0 0 0 6px var(--sg-halo-55);
}

/* The CSS knob: drawn before the first frame, without WebGL2 and in forced
   colours. Under the glass the lens is the knob. */
.fancy-smoked-switch-knob {
	--fancy-smoked-switch-dir: 1;
	position: absolute;
	top: var(--fancy-smoked-switch-inset);
	inset-inline-start: var(--fancy-smoked-switch-inset);
	width: var(--fancy-smoked-switch-knob);
	height: var(--fancy-smoked-switch-knob);
	border-radius: 9999px;
	pointer-events: none;
	background:
		radial-gradient(circle at 35% 30%, rgb(255 255 255 / 0.32), transparent 60%),
		light-dark(rgb(252 252 250 / 0.98), rgb(52 52 60 / 0.96));
	box-shadow:
		inset 0 0 0 1px var(--sg-edge-35),
		0 2px 6px var(--sg-shadow-45);
}

.fancy-smoked-switch-knob:dir(rtl) {
	--fancy-smoked-switch-dir: -1;
}

.fancy-smoked-switch[data-state="checked"] .fancy-smoked-switch-knob {
	transform: translateX(calc(var(--fancy-smoked-switch-travel) * var(--fancy-smoked-switch-dir)));
}

.fancy-smoked-switch[data-size="sm"] .fancy-smoked-switch-knob {
	--fancy-smoked-switch-travel: 18px;
}

.fancy-smoked-switch[data-size="md"] .fancy-smoked-switch-knob {
	--fancy-smoked-switch-travel: 24px;
}

.fancy-smoked-switch[data-size="lg"] .fancy-smoked-switch-knob {
	--fancy-smoked-switch-travel: 30px;
}

@media (prefers-reduced-motion: no-preference) {
	.fancy-smoked-switch-knob {
		transition: transform var(--ft-duration-fast, 150ms)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
	}
}

/* CSS glass: on the server, before the first frame, and without WebGL2. */
.fancy-smoked-switch:not([data-glass="on"]) {
	background: linear-gradient(180deg, var(--sg-sheen-06), transparent 50%), var(--sg-surface-84);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-18),
		inset 0 0 0 1px var(--sg-edge-16);
	-webkit-backdrop-filter: blur(12px) saturate(140%);
	backdrop-filter: blur(12px) saturate(140%);
	transition: background-color var(--ft-duration-fast, 150ms)
		var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
}

.fancy-smoked-switch:not([data-glass="on"])[data-state="checked"] {
	background:
		linear-gradient(180deg, var(--sg-sheen-08), transparent 50%),
		color-mix(in oklab, var(--fancy-smoked-switch-glow, #8b5cf6) 42%, var(--sg-surface-90));
}

.fancy-smoked-switch:not([data-glass="on"]) .fancy-smoked-switch-canvas,
.fancy-smoked-switch[data-glass="on"] .fancy-smoked-switch-knob {
	visibility: hidden;
}

@media (forced-colors: active) {
	.fancy-smoked-switch-canvas {
		display: none;
	}

	.fancy-smoked-switch,
	.fancy-smoked-switch:not([data-glass="on"]) {
		background: Canvas;
		border: 1px solid CanvasText;
		box-shadow: none;
		backdrop-filter: none;
	}

	.fancy-smoked-switch[data-glass="on"] .fancy-smoked-switch-knob,
	.fancy-smoked-switch .fancy-smoked-switch-knob {
		visibility: visible;
		background: CanvasText;
		box-shadow: none;
	}

	.fancy-smoked-switch[data-state="checked"] .fancy-smoked-switch-knob {
		background: Highlight;
	}

	.fancy-smoked-switch-input:focus-visible {
		outline-color: Highlight;
	}
}

/* A finger needs a 44 px target. The track keeps its look; an invisible
	   margin around it, under the input, lands on the label, which toggles it. */
@media (pointer: coarse) {
	.fancy-smoked-switch::after {
		content: "";
		position: absolute;
		inset: min(0px, calc(50% - 22px));
		z-index: -1;
	}
}
</style>
