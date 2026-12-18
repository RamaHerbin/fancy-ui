<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { GlassBackdrop, GlassTone } from "../../internals/glass/glass-engine.js";

export interface SmokedInputProps {
	/** Current value; two-way through `v-model:value`. */
	value?: string;
	/** Called with the new value on every input event, and with `""` when cleared. */
	onValueChange?: (value: string) => void;
	/** Native input type. */
	type?: "text" | "email" | "url" | "tel" | "password" | "search" | "number";
	/** Shown while the field is empty. */
	placeholder?: string;
	/** Shows the clear droplet while there is something to clear. Defaults to `true`. */
	clearable?: boolean;
	/** Accessible name of the clear button. */
	clearLabel?: string;
	/**
	 * Sets `aria-invalid` and the rose rim; turning it on shakes the field once.
	 * Overridden by a surrounding FormField.
	 */
	invalid?: boolean;
	/** Blocks focus and typing; excluded from form submission. Overridden by a surrounding FormField. */
	disabled?: boolean;
	/** Blocks typing and clearing but stays focusable and is still submitted. */
	readonly?: boolean;
	/** Native `required`. Overridden by a surrounding FormField. */
	required?: boolean;
	/** Element id. Overridden by a surrounding FormField's own `controlId`. */
	id?: string;
	/** Native `name`, read on form submission. */
	name?: string;
	/** Native `autocomplete` hint. */
	autocomplete?: string;
	/** Accessible name, for a field with no visible label next to it. */
	label?: string;
	/** Light colour of the clear droplet: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
	glow?: string;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/**
	 * What the glass shows through: `"none"` (flat smoke), `"page"` (the live page behind
	 * it), an `<img>` or `<canvas>` on the page, a detached image/canvas/bitmap, or a provider.
	 */
	backdrop?: GlassBackdrop;
	/** Additional CSS classes on the glass field (not the bare `<input>`). */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import {
	computed,
	onBeforeUnmount,
	onMounted,
	ref,
	shallowRef,
	useAttrs,
	useTemplateRef,
	watch,
} from "vue";
import { cn } from "../../utils.js";
import { useField } from "../../internals/field.js";
import { mergeIds } from "../../internals/merge-ids.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachGlass,
	type GlassShape,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import {
	SMOKED_INPUT_DROP_DAMPING,
	SMOKED_INPUT_DROP_FREQUENCY,
	SMOKED_INPUT_MELT_MS,
	smokedInputDropRect,
} from "./smoked-input-core.js";

defineOptions({ name: "SmokedInput", inheritAttrs: false });

const {
	type = "text",
	placeholder,
	clearable = true,
	clearLabel = "Clear",
	invalid = false,
	disabled = false,
	readonly = false,
	required = false,
	id,
	name,
	autocomplete,
	label,
	glow = "violet",
	tone = "auto",
	backdrop = "none",
	class: className = "",
	onValueChange,
} = defineProps<SmokedInputProps>();

const value = defineModel<string>("value", { default: "" });

/** How long a keyboard-cleared droplet stays lit, ms. */
const KEY_LIGHT_MS = 160;

// Undefined outside a FormField: every derived below falls back to the props.
const field = useField();
const effectiveId = computed(() => field?.controlId ?? id);
const effectiveDisabled = computed(() => field?.disabled ?? disabled);
const effectiveRequired = computed(() => field?.required ?? required);
const effectiveInvalid = computed(() => field?.invalid ?? invalid);

// Native attributes and listeners ride in `attrs` and land on the `<input>`.
const attrs = useAttrs();
const describedBy = computed(() =>
	mergeIds(field?.describedBy, attrs["aria-describedby"] as string | undefined)
);
const ariaLabel = computed(() => label ?? (attrs["aria-label"] as string | undefined));
const ariaInvalid = computed(() =>
	effectiveInvalid.value
		? "true"
		: (attrs["aria-invalid"] as "true" | "false" | "grammar" | "spelling" | undefined)
);

const canClear = computed(
	() =>
		clearable && !effectiveDisabled.value && !readonly && value.value !== "" && value.value != null
);

const hostRef = useTemplateRef<HTMLDivElement>("host");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
const clearRef = useTemplateRef<HTMLButtonElement>("clear");
const inputRef = useTemplateRef<HTMLInputElement>("input");
defineExpose({ ref: inputRef });

// Shallow refs: the engine objects hold DOM nodes and GL state, never made reactive.
const view = shallowRef<GlassView | null>(null);
let body: GlassShape | null = null;
let drop: GlassShape | null = null;
const layoutTick = ref(0);
const shaking = ref(false);
let focused = false;
let pointerInside = false;
let meltTimer: ReturnType<typeof setTimeout> | undefined;
let teardown: (() => void) | null = null;

const reduced = useReducedMotion();

function radiusOf(el: Element): number {
	return parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
}

/** The rim brightens while the field is hovered or focused. */
function syncRim(): void {
	body?.hover(focused || pointerInside);
}

// One view per mount: the field body. The droplet is added by the watcher below.
onMounted(() => {
	const h = hostRef.value;
	const canvas = canvasRef.value;
	if (!h || !canvas) return;
	const v = attachGlass({ tone, host: h, canvas, backdrop, reducedMotion: reduced.value });
	if (!v) return;
	body = v.addShape(null, {
		kind: "body",
		radius: radiusOf(h),
		glow,
		swell: !effectiveDisabled.value,
		press: false,
	});
	// Registered after the engine's own hover listeners, so a pointer that
	// leaves a focused field does not dim its rim.
	const enter = () => {
		pointerInside = true;
		syncRim();
	};
	const leave = () => {
		pointerInside = false;
		syncRim();
	};
	h.addEventListener("pointerenter", enter);
	h.addEventListener("pointerleave", leave);
	const ro =
		typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => layoutTick.value++);
	ro?.observe(h);
	// The droplet sits at the trailing edge: a writing direction set or changed
	// on an ancestor flips it without resizing the field, so watch for that too.
	const mo =
		typeof MutationObserver === "undefined"
			? null
			: new MutationObserver((records) => {
					if (records.some((r) => r.target.contains(h))) layoutTick.value++;
				});
	mo?.observe(h.ownerDocument.documentElement, {
		subtree: true,
		attributes: true,
		attributeFilter: ["dir"],
	});
	view.value = v;
	syncRim();
	teardown = () => {
		h.removeEventListener("pointerenter", enter);
		h.removeEventListener("pointerleave", leave);
		ro?.disconnect();
		mo?.disconnect();
		clearTimeout(meltTimer);
		view.value = null;
		body = null;
		drop = null;
		v.detach();
	};
});

onBeforeUnmount(() => {
	teardown?.();
	teardown = null;
});

watch(
	[view, () => tone, () => backdrop, reduced],
	([v, nextTone, nextBackdrop, isReduced]) => {
		v?.update({ tone: nextTone, backdrop: nextBackdrop, reducedMotion: isReduced });
	},
	{ flush: "post" }
);

watch(
	[view, () => glow, effectiveDisabled],
	([v, g, still]) => {
		if (!v) return;
		// A disabled field does not answer the pointer.
		body?.update({ glow: g, swell: !still });
		drop?.update({ glow: g });
		syncRim();
	},
	{ flush: "post" }
);

// The droplet buds from the trailing edge while there is something to clear
// and melts back into it when the field empties.
watch(
	[view, canClear, () => glow, layoutTick],
	([v, shown, g]) => {
		const h = hostRef.value;
		const clearButton = clearRef.value;
		if (!v || !h || !clearButton) return;
		clearTimeout(meltTimer);
		const box = { width: h.offsetWidth, height: h.offsetHeight };
		const rtl = getComputedStyle(h).direction === "rtl";
		const full = smokedInputDropRect(box, true, rtl);
		const spec = {
			kind: "lens" as const,
			rect: smokedInputDropRect(box, shown, rtl),
			radius: full.width / 2,
			glow: g,
			swell: false,
			press: true,
			layoutFrequency: SMOKED_INPUT_DROP_FREQUENCY,
			layoutDamping: SMOKED_INPUT_DROP_DAMPING,
		};
		if (drop) {
			drop.update(spec);
		} else if (shown) {
			// Added at the seed, then sent to its full size: the spring grows it.
			drop = v.addShape(clearButton, { ...spec, rect: smokedInputDropRect(box, false, rtl) });
			drop.update(spec);
		}
		if (!shown && drop) {
			const d = drop;
			meltTimer = setTimeout(
				() => {
					d.remove();
					if (drop === d) drop = null;
				},
				reduced.value ? 0 : SMOKED_INPUT_MELT_MS
			);
		}
	},
	{ flush: "post" }
);

// Turning invalid shakes the field once (never on mount: the watcher is lazy).
watch(effectiveInvalid, (now, before) => {
	if (now && !before) complain();
});

function complain(): void {
	if (reduced.value) return;
	// Restart the animation when it is already running.
	shaking.value = false;
	requestAnimationFrame(() => (shaking.value = true));
}

function handleInput(event: Event): void {
	if (effectiveDisabled.value) return;
	const next = (event.currentTarget as HTMLInputElement).value;
	value.value = next;
	onValueChange?.(next);
}

function handleFocus(): void {
	focused = true;
	syncRim();
}

function handleBlur(): void {
	focused = false;
	syncRim();
}

// A form that refuses to submit names this field: shake it.
function handleInvalid(): void {
	complain();
}

function clearValue(): void {
	if (effectiveDisabled.value || readonly) return;
	value.value = "";
	onValueChange?.("");
	// The button is about to be hidden: focus goes back to the field.
	inputRef.value?.focus();
}

function handleClear(event: MouseEvent): void {
	// Enter / Space: the keyboard twin of a pointer press lights the droplet.
	if (event.detail === 0 && drop) {
		const d = drop;
		d.press();
		setTimeout(() => d.release(), KEY_LIGHT_MS);
	}
	clearValue();
}
</script>

<template>
	<div
		ref="host"
		:class="
			cn('fancy-smoked-input relative isolate block h-11 w-full rounded-full text-sm', className)
		"
		data-glass-host=""
		:data-glass-tone="tone === 'auto' ? undefined : tone"
		:data-clearable="clearable ? '' : undefined"
		:data-invalid="effectiveInvalid ? '' : undefined"
		:data-disabled="effectiveDisabled ? '' : undefined"
		:data-shake="shaking ? '' : undefined"
		@animationend="(e: AnimationEvent) => e.target === hostRef && (shaking = false)"
	>
		<canvas
			ref="canvas"
			class="fancy-smoked-input-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		<!-- Two invisible marks at the ends of the text area: the engine keeps its
		     contrast floor under text, and a native input has no text node to measure. -->
		<span class="fancy-smoked-input-ink" aria-hidden="true"><span>.</span><span>.</span></span>
		<input
			ref="input"
			@input="handleInput"
			@focus="handleFocus"
			@blur="handleBlur"
			@invalid="handleInvalid"
			v-bind="attrs"
			:type="type"
			:placeholder="placeholder"
			:name="name"
			:autocomplete="autocomplete"
			:id="effectiveId"
			:value="value"
			:disabled="effectiveDisabled"
			:readonly="readonly"
			:required="effectiveRequired"
			:aria-invalid="ariaInvalid"
			:aria-describedby="describedBy"
			:aria-label="ariaLabel"
			class="fancy-smoked-input-field"
		/>
		<span class="fancy-smoked-input-end">
			<button
				ref="clear"
				type="button"
				class="fancy-smoked-input-clear"
				:aria-label="clearLabel"
				:aria-controls="effectiveId"
				:hidden="!canClear"
				@click="handleClear"
			>
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2.25"
					stroke-linecap="round"
					aria-hidden="true"
				>
					<line x1="17" y1="7" x2="7" y2="17" />
					<line x1="7" y1="7" x2="17" y2="17" />
				</svg>
			</button>
		</span>
	</div>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-input {
	--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
	--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
	--sg-edge-30: light-dark(rgb(23 23 28 / 0.26), rgb(242 241 236 / 0.3));
	--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
	--sg-edge-top-22: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.22));
	--sg-halo-50: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.5));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-ink-46: light-dark(rgb(23 23 28 / 0.65), rgb(242 241 236 / 0.46));
	--sg-ink-78: light-dark(rgb(23 23 28 / 0.89), rgb(242 241 236 / 0.78));
	--sg-line-10: light-dark(rgb(23 23 28 / 0.1), rgb(242 241 236 / 0.1));
	--sg-ring: light-dark(#17171c, #f2f1ec);
	--sg-shadow-45: light-dark(rgb(22 24 36 / 0.14), rgb(0 0 0 / 0.45));
	--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
	--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
}

[data-glass-host][data-glass-tone="night"] {
	color-scheme: dark;
}

[data-glass-host][data-glass-tone="day"] {
	color-scheme: light;
}

.fancy-smoked-input {
	color: var(--sg-ink);
	-webkit-tap-highlight-color: transparent;
}

/* The engine draws into a canvas larger than the field by the shadow
   bleed (24 px each side, GLASS_PAD), behind the text. */
.fancy-smoked-input-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

.fancy-smoked-input-ink {
	position: absolute;
	inset-block: 0;
	inset-inline: 18px;
	display: flex;
	align-items: center;
	justify-content: space-between;
	color: transparent;
	pointer-events: none;
	user-select: none;
}

.fancy-smoked-input-field {
	position: relative;
	display: block;
	width: 100%;
	height: 100%;
	margin: 0;
	border: 0;
	border-radius: inherit;
	padding-block: 0;
	padding-inline: 18px;
	background: transparent;
	color: inherit;
	font: inherit;
	letter-spacing: 0.005em;
	caret-color: var(--sg-ink);
	outline: none;
}

[data-clearable] > .fancy-smoked-input-field {
	padding-inline-end: 2.75rem;
}

.fancy-smoked-input-field::placeholder {
	color: var(--sg-ink-46);
	opacity: 1;
}

.fancy-smoked-input-field::-webkit-search-cancel-button,
.fancy-smoked-input-field::-webkit-search-decoration {
	-webkit-appearance: none;
	appearance: none;
}

/* The focus ring sits on the real input: an ivory line with a dark halo,
   so it reads over light and dark pages alike. */
.fancy-smoked-input-field:focus-visible {
	outline: 1.5px solid var(--sg-ring);
	outline-offset: 3px;
	box-shadow: 0 0 0 5.5px var(--sg-halo-50);
}

.fancy-smoked-input-field:disabled {
	cursor: not-allowed;
}

/* A square as tall as the field at its trailing end: the droplet is
   concentric with the rounded end. */
.fancy-smoked-input-end {
	position: absolute;
	inset-block: 0;
	inset-inline-end: 0;
	aspect-ratio: 1;
	display: flex;
	align-items: center;
	justify-content: center;
	pointer-events: none;
}

.fancy-smoked-input-clear {
	width: 63.6%;
	height: 63.6%;
	display: flex;
	align-items: center;
	justify-content: center;
	border: 0;
	border-radius: 9999px;
	padding: 0;
	background: transparent;
	color: var(--sg-ink-78);
	cursor: pointer;
	pointer-events: auto;
	touch-action: manipulation;
	transition: color var(--ft-duration-fast, 150ms)
		var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
}

.fancy-smoked-input-clear[hidden] {
	display: none;
}

.fancy-smoked-input-clear svg {
	width: 13px;
	height: 13px;
}

@media (hover: hover) and (pointer: fine) {
	.fancy-smoked-input-clear:hover {
		color: var(--sg-ink);
	}
}

.fancy-smoked-input-clear:focus-visible {
	outline: 2px solid var(--sg-ring);
	outline-offset: 2px;
	color: var(--sg-ink);
}

[data-disabled] {
	opacity: 0.45;
}

/* Invalid: a rose line inside the rim, the state does not rest on colour
   alone (aria-invalid and the one-off shake carry it too). */
[data-invalid]::after {
	content: "";
	position: absolute;
	inset: 0;
	border-radius: inherit;
	box-shadow: inset 0 0 0 1.5px light-dark(rgb(200 30 52 / 0.85), rgb(255 122 134 / 0.85));
	pointer-events: none;
}

@media (prefers-reduced-motion: no-preference) {
	/* The X arrives as the droplet buds. */
	.fancy-smoked-input-clear svg {
		animation: fancy-smoked-input-bud var(--ft-duration-base, 300ms)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) both;
	}

	.fancy-smoked-input[data-shake] {
		animation: fancy-smoked-input-shake var(--ft-duration-base, 300ms)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1));
	}
}

@keyframes fancy-smoked-input-bud {
	from {
		opacity: 0;
		transform: scale(0.4) rotate(-45deg);
	}
}

@keyframes fancy-smoked-input-shake {
	20% {
		transform: translateX(-6px);
	}
	40% {
		transform: translateX(5px);
	}
	60% {
		transform: translateX(-3px);
	}
	80% {
		transform: translateX(1.5px);
	}
}

/* CSS glass: on the server, before the first frame, and without WebGL2. */
.fancy-smoked-input:not([data-glass="on"]) {
	background: linear-gradient(180deg, var(--sg-sheen-06), transparent 45%), var(--sg-surface-84);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-16),
		inset 0 0 0 1px var(--sg-edge-14),
		0 8px 22px -8px var(--sg-shadow-45);
	-webkit-backdrop-filter: blur(12px) saturate(140%);
	backdrop-filter: blur(12px) saturate(140%);
}

.fancy-smoked-input:not([data-glass="on"]):focus-within {
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-22),
		inset 0 0 0 1px var(--sg-edge-30),
		0 8px 22px -8px var(--sg-shadow-45);
}

.fancy-smoked-input:not([data-glass="on"]) .fancy-smoked-input-clear {
	background: var(--sg-line-10);
	box-shadow: inset 0 0 0 1px var(--sg-edge-16);
}

.fancy-smoked-input:not([data-glass="on"]) .fancy-smoked-input-canvas {
	visibility: hidden;
}

@media (forced-colors: active) {
	.fancy-smoked-input-canvas {
		display: none;
	}

	.fancy-smoked-input,
	.fancy-smoked-input:not([data-glass="on"]) {
		background: Field;
		color: FieldText;
		border: 1px solid FieldText;
		box-shadow: none;
		backdrop-filter: none;
	}

	.fancy-smoked-input-field::placeholder {
		color: GrayText;
	}

	.fancy-smoked-input-clear,
	.fancy-smoked-input:not([data-glass="on"]) .fancy-smoked-input-clear {
		color: ButtonText;
		background: ButtonFace;
		border: 1px solid ButtonText;
		box-shadow: none;
	}

	[data-invalid]::after {
		box-shadow: inset 0 0 0 2px Mark;
	}
}

/* A finger needs a 44 px target: the droplet keeps its size, an invisible
	   margin around it takes the tap. */
@media (pointer: coarse) {
	.fancy-smoked-input-clear {
		position: relative;
	}

	.fancy-smoked-input-clear::before {
		content: "";
		position: absolute;
		inset: min(0px, calc(50% - 22px));
	}
}
</style>
