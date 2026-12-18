<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { GlassBackdrop, GlassTone } from "../../internals/glass/glass-engine.js";
import type { SmokedTabsOption } from "./smoked-tabs-core.js";

export type { SmokedTabsOption };

export interface SmokedTabsProps {
	/** The options, in order. `id` and `controls` wire a tab to the panel it shows. */
	options?: SmokedTabsOption[];
	/** Called with the new value whenever the selection changes. */
	onValueChange?: (value: string) => void;
	/**
	 * `"automatic"`: the arrow keys select as they move focus. `"manual"`: they only move
	 * focus; Enter or Space selects.
	 */
	activation?: "automatic" | "manual";
	/** Accessible name of the tablist. */
	label?: string;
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
	/** Additional CSS classes on the tablist. Set the corner radius here (`rounded-*`). */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from "vue";
import { cn } from "../../utils.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachGlass,
	type GlassShape,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import {
	SMOKED_TABS_LENS_DAMPING,
	SMOKED_TABS_LENS_FREQUENCY,
	SMOKED_TABS_LENS_INSET,
	smokedTabsIndexOf,
	smokedTabsLensRect,
	smokedTabsMove,
	smokedTabsTabStop,
} from "./smoked-tabs-core.js";

defineOptions({ name: "SmokedTabs", inheritAttrs: false });

const {
	options = [],
	onValueChange,
	activation = "automatic",
	label,
	glow = "violet",
	tone = "auto",
	backdrop = "none",
	class: className = "",
} = defineProps<SmokedTabsProps>();

/** The selected option's value, bindable. */
const value = defineModel<string | undefined>("value", { default: undefined });

/** How long a keyboard selection keeps the lens lit, ms. */
const KEY_LIGHT_MS = 160;

/** A touch more smoke than a card: the labels sit on it edge to edge. */
const GLASS_SMOKE = 0.66;
const GLASS_FROST = 0.5;

const rootRef = useTemplateRef<HTMLDivElement>("root");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");

defineExpose({ ref: rootRef });

// Shallow ref: the engine objects hold DOM nodes and GL state, never made reactive.
const view = shallowRef<GlassView | null>(null);
let track: GlassShape | null = null;
let lens: GlassShape | null = null;
let resize: ResizeObserver | null = null;
let dirObserver: MutationObserver | null = null;
const layoutTick = ref(0);
const focusIndex = ref(-1);
let lightTimer: ReturnType<typeof setTimeout> | undefined;

const selectedIndex = computed(() => smokedTabsIndexOf(options, value.value));
// The roving tab stop: while focus is in the tablist, the option it last
// landed on (if still enabled); otherwise the selected one, otherwise the
// first enabled one. Focus that leaves the tablist forgets its option, so
// coming back lands on the selection.
const tabStop = computed(() =>
	focusIndex.value >= 0 && focusIndex.value < options.length && !options[focusIndex.value]!.disabled
		? focusIndex.value
		: smokedTabsTabStop(options, value.value)
);

const reducedMotion = useReducedMotion();

function tabs(): HTMLButtonElement[] {
	const root = rootRef.value;
	return root ? [...root.querySelectorAll<HTMLButtonElement>(":scope > [role='tab']")] : [];
}

function radiusOf(el: Element): number {
	return parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
}

/** Calls `onChange` when a `dir` attribute changes on `el` or an ancestor. */
function observeDir(el: Element, onChange: () => void): MutationObserver | null {
	if (typeof MutationObserver === "undefined") return null;
	const mo = new MutationObserver((records) => {
		if (records.some((r) => r.target.contains(el))) onChange();
	});
	mo.observe(el.ownerDocument.documentElement, {
		attributes: true,
		attributeFilter: ["dir"],
		subtree: true,
	});
	return mo;
}

// One view per mount: the track body. The lens is added by the watcher below.
onMounted(() => {
	const host = rootRef.value;
	const canvas = canvasRef.value;
	if (!host || !canvas) return;
	const v = attachGlass({
		tone,
		host,
		canvas,
		backdrop,
		reducedMotion: reducedMotion.value,
		smoke: GLASS_SMOKE,
		frost: GLASS_FROST,
	});
	if (!v) return;
	track = v.addShape(null, {
		kind: "body",
		radius: radiusOf(host),
		swell: true,
		press: false,
		glow,
	});
	// Option boxes move without the tablist resizing (a label that changes,
	// a web font that loads): watch the tabs too.
	const ro =
		typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => layoutTick.value++);
	ro?.observe(host);
	resize = ro;
	// A change of writing direction moves the tabs without resizing them.
	dirObserver = observeDir(host, () => layoutTick.value++);
	view.value = v;
});

onBeforeUnmount(() => {
	const v = view.value;
	resize?.disconnect();
	resize = null;
	dirObserver?.disconnect();
	dirObserver = null;
	clearTimeout(lightTimer);
	view.value = null;
	track = null;
	lens = null;
	v?.detach();
});

watch(
	[view, () => tone, () => backdrop, reducedMotion],
	([v, nextTone, nextBackdrop, reduced]) => {
		v?.update({ tone: nextTone, backdrop: nextBackdrop, reducedMotion: reduced });
	},
	{ flush: "post" }
);

watch(
	() => glow,
	(nextGlow) => {
		track?.update({ glow: nextGlow });
	},
	{ flush: "post" }
);

// The lens: the selected option's box, clamped inside the track. A change of
// selection slides it with the layout spring (a slight overshoot); the engine
// squashes it against an end rather than letting it leave the track.
watch(
	[view, selectedIndex, layoutTick, () => options.length, () => glow],
	([v, i, , , g]) => {
		const host = rootRef.value;
		if (!v || !host) return;
		const tab = i >= 0 ? tabs()[i] : undefined;
		if (!tab) {
			lens?.remove();
			lens = null;
			return;
		}
		const rect = smokedTabsLensRect(
			{ x: tab.offsetLeft, y: tab.offsetTop, width: tab.offsetWidth, height: tab.offsetHeight },
			{ width: host.offsetWidth, height: host.offsetHeight }
		);
		const spec = {
			kind: "lens" as const,
			rect,
			radius: Math.max(radiusOf(host) - SMOKED_TABS_LENS_INSET, 0),
			glow: g,
			swell: false,
			press: true,
			layoutFrequency: SMOKED_TABS_LENS_FREQUENCY,
			layoutDamping: SMOKED_TABS_LENS_DAMPING,
		};
		if (lens) lens.update(spec);
		else lens = v.addShape(null, spec);
	},
	{ flush: "post" }
);

// Observe every tab, including ones that arrive after mount (observing an
// element twice is a no-op).
watch(
	[view, () => options.length],
	([v]) => {
		if (!v) return;
		for (const tab of tabs()) resize?.observe(tab);
		layoutTick.value++;
	},
	{ flush: "post" }
);

/** Light the lens from a tab's centre: the keyboard twin of a pointer press. */
function lightFrom(tab: HTMLElement | undefined): void {
	if (!lens || !tab) return;
	const r = tab.getBoundingClientRect();
	lens.press(r.left + r.width / 2, r.top + r.height / 2);
	clearTimeout(lightTimer);
	lightTimer = setTimeout(() => lens?.release(), KEY_LIGHT_MS);
}

function select(i: number): void {
	const option = options[i];
	if (!option || option.disabled) return;
	focusIndex.value = i;
	if (value.value === option.value) return;
	value.value = option.value;
	onValueChange?.(option.value);
}

function handleClick(i: number, event: MouseEvent): void {
	select(i);
	// A click with no pointer behind it (Enter / Space) lights from the centre.
	if (event.detail === 0) lightFrom(event.currentTarget as HTMLElement);
}

function handleFocusout(event: FocusEvent): void {
	const next = event.relatedTarget;
	if (!(next instanceof Node) || !rootRef.value?.contains(next)) focusIndex.value = -1;
}

function handleKeydown(event: KeyboardEvent): void {
	const all = tabs();
	const from = all.indexOf(event.target as HTMLButtonElement);
	if (from < 0) return;
	const rtl = !!rootRef.value && getComputedStyle(rootRef.value).direction === "rtl";
	const to = smokedTabsMove(options, from, event.key, rtl);
	if (to < 0) return;
	event.preventDefault();
	focusIndex.value = to;
	all[to]?.focus();
	if (activation === "automatic" && to !== selectedIndex.value) {
		select(to);
		lightFrom(all[to]);
	}
}
</script>

<template>
	<div
		ref="root"
		v-bind="$attrs"
		role="tablist"
		:aria-label="label"
		aria-orientation="horizontal"
		:class="
			cn(
				'fancy-smoked-tabs relative isolate inline-flex items-center gap-1 rounded-full p-1',
				className
			)
		"
		data-glass-host=""
		:data-glass-tone="tone === 'auto' ? undefined : tone"
		:data-activation="activation"
		@keydown="handleKeydown"
		@focusout="handleFocusout"
	>
		<canvas
			ref="canvas"
			class="fancy-smoked-tabs-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		<button
			v-for="(option, i) in options"
			:key="option.value"
			type="button"
			role="tab"
			:id="option.id"
			:aria-controls="option.controls"
			:aria-selected="i === selectedIndex ? 'true' : 'false'"
			:tabindex="i === tabStop ? 0 : -1"
			:disabled="option.disabled"
			:data-state="i === selectedIndex ? 'active' : 'inactive'"
			:data-value="option.value"
			class="fancy-smoked-tabs-tab relative inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-full px-4 text-sm font-medium whitespace-nowrap select-none"
			@click="handleClick(i, $event)"
			@focus="focusIndex = i"
		>
			{{ option.label }}
		</button>
	</div>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-tabs {
	--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
	--sg-edge-18: light-dark(rgb(23 23 28 / 0.15), rgb(242 241 236 / 0.18));
	--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
	--sg-edge-top-22: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.22));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-ink-30: light-dark(rgb(23 23 28 / 0.52), rgb(242 241 236 / 0.3));
	--sg-ink-62: light-dark(rgb(23 23 28 / 0.76), rgb(242 241 236 / 0.62));
	--sg-ink-86: light-dark(rgb(23 23 28 / 0.95), rgb(242 241 236 / 0.86));
	--sg-line-10: light-dark(rgb(23 23 28 / 0.1), rgb(242 241 236 / 0.1));
	--sg-ring: light-dark(#17171c, #f2f1ec);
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

.fancy-smoked-tabs {
	color: var(--sg-ink);
	outline: none;
}

/* The engine draws into a canvas larger than the host by the shadow bleed
   (24 px each side), behind the tabs. */
.fancy-smoked-tabs-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

.fancy-smoked-tabs-tab {
	color: var(--sg-ink-62);
	transition: color 180ms cubic-bezier(0.2, 0, 0, 1); /* off-token: a label colour fade tuned to the lens spring, between fast and exit */
	-webkit-tap-highlight-color: transparent;
}

.fancy-smoked-tabs-tab:hover {
	color: var(--sg-ink-86);
}

.fancy-smoked-tabs-tab[aria-selected="true"] {
	color: var(--sg-ink);
}

.fancy-smoked-tabs-tab:disabled {
	cursor: default;
	color: var(--sg-ink-30);
}

.fancy-smoked-tabs-tab:focus-visible {
	outline: 2px solid var(--sg-ring);
	outline-offset: 3px;
}

/* CSS glass: on the server, before the first frame, and without WebGL2. */
.fancy-smoked-tabs:not([data-glass="on"]) {
	background: linear-gradient(180deg, var(--sg-sheen-06), transparent 38%), var(--sg-surface-82);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-16),
		inset 0 0 0 1px var(--sg-edge-14),
		0 8px 24px -8px var(--sg-shadow-45);
	-webkit-backdrop-filter: blur(12px) saturate(140%);
	backdrop-filter: blur(12px) saturate(140%);
}

.fancy-smoked-tabs:not([data-glass="on"]) .fancy-smoked-tabs-tab[aria-selected="true"] {
	background: var(--sg-line-10);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-22),
		inset 0 0 0 1px var(--sg-edge-18);
}

.fancy-smoked-tabs:not([data-glass="on"]) .fancy-smoked-tabs-canvas {
	visibility: hidden;
}

@media (forced-colors: active) {
	.fancy-smoked-tabs-canvas {
		display: none;
	}

	.fancy-smoked-tabs,
	.fancy-smoked-tabs:not([data-glass="on"]) {
		background: Canvas;
		color: CanvasText;
		border: 1px solid CanvasText;
		box-shadow: none;
		backdrop-filter: none;
	}

	.fancy-smoked-tabs-tab,
	.fancy-smoked-tabs-tab:hover {
		color: CanvasText;
	}

	.fancy-smoked-tabs-tab[aria-selected="true"],
	.fancy-smoked-tabs:not([data-glass="on"]) .fancy-smoked-tabs-tab[aria-selected="true"] {
		background: Highlight;
		color: HighlightText;
		box-shadow: none;
	}

	.fancy-smoked-tabs-tab:disabled {
		color: GrayText;
	}
}
</style>
