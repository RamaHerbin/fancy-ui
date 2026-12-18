<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { GlassTone } from "../../internals/glass/glass-engine.js";

export interface SmokedCheckboxProps {
	/** Called with the new checked value whenever the box is activated. */
	onCheckedChange?: (checked: boolean) => void;
	/** A consumer `@change`, run once after the internal toggle. */
	onChange?: (event: Event) => void;
	/** `aria-invalid` and a destructive ring outside the cap. Overridden by a surrounding FormField. */
	invalid?: boolean;
	/** Light colour of the cap while checked: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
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
	/** Form value submitted while checked. */
	value?: string;
	/**
	 * Accessible name, rendered as `aria-label`. For a box with no visible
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

defineOptions({ name: "SmokedCheckbox", inheritAttrs: false });

const attrs = useAttrs() as Record<string, string | undefined>;

const {
	onCheckedChange,
	onChange,
	invalid = false,
	glow = "violet",
	tone = "auto",
	disabled = false,
	required = false,
	id,
	name,
	value,
	label,
	class: className,
} = defineProps<SmokedCheckboxProps>();

/**
 * Whether the box is checked. The real state underneath even while
 * `indeterminate` is true: a click always resolves to a boolean.
 */
const checked = defineModel<boolean>("checked", { default: false });
/**
 * Mixed state, drawn as a dash. A DOM property with no HTML attribute,
 * assigned to the element whenever it changes. Any interaction that changes
 * `checked` clears it.
 */
const indeterminate = defineModel<boolean>("indeterminate", { default: false });

defineSlots<{
	/** Visible label text, rendered beside the box. */
	default?: () => unknown;
}>();

const hostRef = useTemplateRef<HTMLSpanElement>("host");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
const inputRef = useTemplateRef<HTMLInputElement>("input");
defineExpose({ ref: inputRef });

/** The cap, CSS px. Mirrored by the stylesheet below. */
const CAP = 22;
const CAP_RADIUS = 7;

const field = useField();
const effectiveId = computed(() => field?.controlId ?? id);
const effectiveDisabled = computed(() => field?.disabled ?? disabled);
const effectiveRequired = computed(() => field?.required ?? required);
const effectiveInvalid = computed(() => field?.invalid ?? invalid);

/** The glow as a colour, for the CSS fallback cap and the mark's halo. */
const glowColor = computed(
	() =>
		`rgb(${resolveGlassHue(glow)
			.map((c) => Math.round(c * 255))
			.join(" ")})`
);

const visual = computed(() =>
	indeterminate.value ? "indeterminate" : checked.value ? "checked" : "unchecked"
);

// Shallow refs: the engine objects hold DOM nodes and GL state, never made reactive.
const view = shallowRef<GlassView | null>(null);
const cap = shallowRef<GlassShape | null>(null);
let pressed = false;

const reduced = useReducedMotion();

// No HTML attribute reflects `indeterminate`: assign the property on every
// change. `onMounted` carries the first assignment so the box is already mixed
// on the first paint; the post-flush watcher carries every later one.
function syncIndeterminate() {
	if (inputRef.value) inputRef.value.indeterminate = indeterminate.value;
}
onMounted(syncIndeterminate);
watch([inputRef, indeterminate], syncIndeterminate, { flush: "post" });

/** The state a form reset returns to: the one the box was created with. */
const initialChecked = checked.value;
const initialIndeterminate = indeterminate.value;

// A form reset puts the native box back on its default state and fires no
// change event. The default is set to the authored state, and once the
// reset has run the box returns to it, mixed state included.
let resetForm: HTMLFormElement | null = null;
let resetTimer = 0;
function onFormReset() {
	clearTimeout(resetTimer);
	resetTimer = window.setTimeout(() => {
		indeterminate.value = initialIndeterminate;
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

// One view, one body shape: the cap. It is anchored on the decorative
// canvas, which takes no pointer events, so the engine's own listeners
// never fire: the wrapper swells it on press and lights it from the state.
onMounted(() => {
	const host = hostRef.value;
	const canvas = canvasRef.value;
	if (!host || !canvas) return;
	const v = attachGlass({ tone, host, canvas, reducedMotion: reduced.value });
	if (!v) return;
	cap.value = v.addShape(canvas, {
		kind: "body",
		radius: CAP_RADIUS,
		glow,
		swell: true,
		press: true,
		rect: { x: 0, y: 0, width: CAP, height: CAP },
	});
	view.value = v;
});

onBeforeUnmount(() => {
	const v = view.value;
	view.value = null;
	cap.value = null;
	pressed = false;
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
		cap.value?.update({ glow: g });
	},
	{ flush: "post" }
);

// Checked or mixed: the cap is lit from inside. Cleared: the light fades.
watch(
	[cap, visual],
	([s, state]) => {
		if (!s) return;
		if (state === "unchecked") s.release();
		else s.press();
	},
	{ flush: "post" }
);

function press(): void {
	if (effectiveDisabled.value || pressed) return;
	pressed = true;
	cap.value?.hover(true);
}

function unpress(): void {
	if (!pressed) return;
	pressed = false;
	cap.value?.hover(false);
}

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
	indeterminate.value = false;
	onCheckedChange?.(next);
	callListener(onChange, event);
}

function handleKeydown(event: KeyboardEvent) {
	if (event.key === " " && !event.repeat) press();
}

function handleKeyup(event: KeyboardEvent) {
	if (event.key === " ") unpress();
}

const wrapperClasses = computed(() =>
	cn(
		"fancy-smoked-checkbox-wrap inline-flex items-center gap-2.5 text-sm",
		effectiveDisabled.value ? "cursor-not-allowed opacity-50" : "cursor-pointer",
		className
	)
);
</script>

<template>
	<label
		:class="wrapperClasses"
		:style="{ '--fancy-smoked-checkbox-glow': glowColor }"
		:data-disabled="effectiveDisabled ? '' : undefined"
		@pointerdown="(e: PointerEvent) => e.button === 0 && press()"
		@pointerup="unpress"
		@pointercancel="unpress"
		@pointerleave="unpress"
	>
		<span
			ref="host"
			class="fancy-smoked-checkbox"
			data-glass-host=""
			:data-glass-tone="tone === 'auto' ? undefined : tone"
			:data-state="visual"
			:data-invalid="effectiveInvalid ? '' : undefined"
		>
			<canvas
				ref="canvas"
				class="fancy-smoked-checkbox-canvas"
				aria-hidden="true"
				data-glass-canvas=""
			></canvas>
			<input
				v-bind="attrs"
				ref="input"
				type="checkbox"
				class="fancy-smoked-checkbox-input"
				:id="effectiveId"
				:name="name"
				:value="value"
				:checked="checked"
				:disabled="effectiveDisabled"
				:required="effectiveRequired"
				:aria-checked="indeterminate ? 'mixed' : checked"
				:aria-invalid="
					effectiveInvalid ? 'true' : (attrs['aria-invalid'] as 'true' | 'false' | undefined)
				"
				:aria-describedby="
					[field?.describedBy, attrs['aria-describedby']].filter(Boolean).join(' ') || undefined
				"
				:aria-label="label ?? attrs['aria-label']"
				@change="handleChange"
				@keydown="handleKeydown"
				@keyup="handleKeyup"
				@blur="unpress"
			/>
			<svg
				class="fancy-smoked-checkbox-mark"
				viewBox="0 0 22 22"
				aria-hidden="true"
				focusable="false"
			>
				<path class="fancy-smoked-checkbox-check" d="M6.2 11.4 9.6 14.6 15.8 7.8" pathLength="1" />
				<path class="fancy-smoked-checkbox-dash" d="M7 11h8" pathLength="1" />
			</svg>
		</span>
		<span v-if="$slots.default" class="fancy-smoked-checkbox-label"><slot /></span>
	</label>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-checkbox-wrap {
	--sg-edge-18: light-dark(rgb(23 23 28 / 0.15), rgb(242 241 236 / 0.18));
	--sg-edge-top-20: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.2));
	--sg-halo-55: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.55));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-ring: light-dark(#17171c, #f2f1ec);
	--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
	--sg-sheen-07: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.07));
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

.fancy-smoked-checkbox-wrap {
	-webkit-tap-highlight-color: transparent;
}

.fancy-smoked-checkbox {
	position: relative;
	isolation: isolate;
	display: inline-block;
	flex: none;
	width: 22px;
	height: 22px;
	border-radius: 7px;
	vertical-align: middle;
}

/* The engine draws into a canvas larger than the cap by the shadow bleed
   (24 px each side, GLASS_PAD), behind the input and the mark. */
.fancy-smoked-checkbox-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

/* The native checkbox covers the cap: clicks, keys, focus ring and form
   value are its own. The glass under it is decoration. */
.fancy-smoked-checkbox-input {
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

.fancy-smoked-checkbox-input:focus-visible {
	outline: 2px solid var(--sg-ring);
	outline-offset: 3px;
	box-shadow: 0 0 0 6px var(--sg-halo-55);
}

/* Invalid: a destructive ring outside the cap, kept whether checked or
   not; offset past the focus ring so the two never merge. */
.fancy-smoked-checkbox[data-invalid] .fancy-smoked-checkbox-input {
	box-shadow:
		0 0 0 3px var(--sg-halo-55),
		0 0 0 4.5px var(--color-destructive, oklch(0.63 0.24 25));
}

.fancy-smoked-checkbox[data-invalid] .fancy-smoked-checkbox-input:focus-visible {
	outline-offset: 7px;
}

/* The mark: real strokes, drawn with the pathLength-normalised dash, lit
   in the glow's hue as if seen through the cap. */
.fancy-smoked-checkbox-mark {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	pointer-events: none;
	color: var(--sg-ink);
	filter: drop-shadow(
		0 0 3px color-mix(in oklab, var(--fancy-smoked-checkbox-glow, #8b5cf6) 85%, transparent)
	);
}

.fancy-smoked-checkbox-mark path {
	fill: none;
	stroke: currentColor;
	stroke-width: 2;
	stroke-linecap: round;
	stroke-linejoin: round;
	stroke-dasharray: 1;
	stroke-dashoffset: 1;
}

.fancy-smoked-checkbox[data-state="checked"] .fancy-smoked-checkbox-check,
.fancy-smoked-checkbox[data-state="indeterminate"] .fancy-smoked-checkbox-dash {
	stroke-dashoffset: 0;
}

/* Only the draw is gated: without motion the mark is simply there. */
@media (prefers-reduced-motion: no-preference) {
	.fancy-smoked-checkbox-mark path {
		transition: stroke-dashoffset var(--ft-duration-base, 300ms)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1));
	}

	/* The tick waits for the cap to swell, then draws under it. */
	.fancy-smoked-checkbox[data-state="checked"] .fancy-smoked-checkbox-check {
		transition-delay: var(--ft-duration-micro, 80ms);
	}
}

/* CSS glass: on the server, before the first frame, and without WebGL2. */
.fancy-smoked-checkbox:not([data-glass="on"]) {
	background: linear-gradient(180deg, var(--sg-sheen-07), transparent 55%), var(--sg-surface-84);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-20),
		inset 0 0 0 1px var(--sg-edge-18),
		0 4px 10px -4px var(--sg-shadow-50);
	-webkit-backdrop-filter: blur(10px) saturate(140%);
	backdrop-filter: blur(10px) saturate(140%);
	transition: background-color var(--ft-duration-fast, 150ms)
		var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
}

.fancy-smoked-checkbox:not([data-glass="on"]):not([data-state="unchecked"]) {
	background:
		linear-gradient(180deg, var(--sg-sheen-08), transparent 55%),
		color-mix(in oklab, var(--fancy-smoked-checkbox-glow, #8b5cf6) 45%, var(--sg-surface-90));
}

.fancy-smoked-checkbox:not([data-glass="on"]) .fancy-smoked-checkbox-canvas {
	visibility: hidden;
}

@media (forced-colors: active) {
	.fancy-smoked-checkbox-canvas {
		display: none;
	}

	.fancy-smoked-checkbox,
	.fancy-smoked-checkbox:not([data-glass="on"]),
	.fancy-smoked-checkbox:not([data-glass="on"]):not([data-state="unchecked"]) {
		background: Canvas;
		border: 1px solid CanvasText;
		box-shadow: none;
		backdrop-filter: none;
	}

	.fancy-smoked-checkbox-mark {
		color: CanvasText;
		filter: none;
	}

	.fancy-smoked-checkbox-input:focus-visible {
		outline-color: Highlight;
	}
}

/* A finger needs a 44 px target. The box keeps its 22 px look; an invisible
	   margin around it, under the input, lands on the label, which toggles it. */
@media (pointer: coarse) {
	.fancy-smoked-checkbox::after {
		content: "";
		position: absolute;
		inset: min(0px, calc(50% - 22px));
		z-index: -1;
	}
}
</style>
