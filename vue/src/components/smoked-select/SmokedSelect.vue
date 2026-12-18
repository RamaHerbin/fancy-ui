<script lang="ts">
import type { GlassBackdrop, GlassTone } from "../../internals/glass/glass-engine.js";
import type {
	SmokedSelectAlign,
	SmokedSelectOption,
	SmokedSelectSide,
} from "./smoked-select-core.js";

export type { SmokedSelectAlign, SmokedSelectOption, SmokedSelectSide };

export interface SmokedSelectProps {
	/** The options to choose from, in order. */
	options: SmokedSelectOption[];
	/** Called with the new value whenever the selection changes. */
	onValueChange?: (value: string) => void;
	/** Shown in the button while nothing is selected. */
	placeholder?: string;
	/** Side of the button the list opens on; it flips when there is no room. */
	side?: SmokedSelectSide;
	/** Alignment of a list wider than the button, along the writing direction. */
	align?: SmokedSelectAlign;
	/** Blocks opening and leaves the value out of form submission. Overridden by a surrounding FormField. */
	disabled?: boolean;
	/** Native `name`: a hidden native select carries the value in form submission. */
	name?: string;
	/** A value must be picked before the form submits. Overridden by a surrounding FormField. */
	required?: boolean;
	/** Press-light colour: `cyan`, `blue`, `violet`, `magenta`, `green`, `amber` or a `#hex`. */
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
	/** Accessible name of the button and the list, for a control with no visible label. */
	label?: string;
	/** Element id of the button. Overridden by a surrounding FormField's own `controlId`. */
	id?: string;
	/** Additional CSS classes on the root, which reserves the button's place (set the width here). */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import {
	computed,
	nextTick,
	onBeforeUnmount,
	onMounted,
	ref,
	shallowRef,
	useAttrs,
	useTemplateRef,
	watch,
	type HTMLAttributes,
} from "vue";
import { cn } from "../../utils.js";
import { useField } from "../../internals/field.js";
import { mergeIds } from "../../internals/merge-ids.js";
import { useListbox } from "../../internals/listbox.js";
import { useFancyId } from "../../internals/use-id.js";
import { useDismissable } from "../../internals/use-dismissable.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachGlass,
	type GlassShape,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import { SPRING_MAX_DT } from "../../internals/glass/glass-spring.js";
import {
	SMOKED_SELECT_LENS_DAMPING,
	SMOKED_SELECT_LENS_FREQUENCY,
	SMOKED_SELECT_REST_UNION,
	smokedSelectLensRect,
	smokedSelectListHeight,
	smokedSelectPour,
	smokedSelectRetract,
	smokedSelectRide,
	smokedSelectClip,
	smokedSelectSide,
	type SmokedSelectBox,
	type SmokedSelectFrame,
	type SmokedSelectGeometry,
} from "./smoked-select-core.js";

defineOptions({ name: "SmokedSelect", inheritAttrs: false });

const {
	options,
	onValueChange,
	placeholder = "Select",
	side = "bottom",
	align = "start",
	disabled = false,
	name,
	required = false,
	glow = "violet",
	tone = "auto",
	backdrop = "none",
	label,
	id,
	class: className = "",
} = defineProps<SmokedSelectProps>();

/** The selected value; `""` means nothing is selected. */
const value = defineModel<string>("value", { default: "" });

// Every other native `<button>` attribute and listener lands on the button.
const attrs = useAttrs();

/** Corner radius of the list's glass and of its clip, CSS px. */
const LIST_RADIUS = 18;
/**
 * Layout spring of the list shape: stiff enough to follow the timeline within
 * a frame, so the glass and the clipped rows never drift apart.
 */
const FOLLOW_FREQUENCY = 240;

const field = useField();
const uid = useFancyId();
const listId = `${uid}-list`;
const effectiveId = computed(() => field?.controlId ?? id);
// The button's id: the consumer's, or an internal one the list can point at.
const triggerId = computed(() => effectiveId.value ?? `${uid}-trigger`);
const effectiveDisabled = computed(() => field?.disabled ?? disabled);
const effectiveRequired = computed(() => field?.required ?? required);
const effectiveInvalid = computed(() => field?.invalid ?? false);

const hostRef = useTemplateRef<HTMLDivElement>("host");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
const triggerRef = useTemplateRef<HTMLButtonElement>("trigger");
const nativeRef = useTemplateRef<HTMLSelectElement>("native");
const listRef = useTemplateRef<HTMLDivElement>("list");

defineExpose({ ref: triggerRef });

// Shallow ref: the engine objects hold DOM nodes and GL state, never made reactive.
const view = shallowRef<GlassView | null>(null);
let triggerShape: GlassShape | null = null;
let triggerY = NaN;
let listShape: GlassShape | null = null;
let lensShape: GlassShape | null = null;
let resizeObserver: ResizeObserver | null = null;

const open = ref(false);
// The list stays mounted while its glass retracts into the button.
const mounted = ref(false);
// The pour has finished: the active option may show its lens.
const settled = ref(false);
const placedSide = ref(side);
const layoutTick = ref(0);
const scrollTick = ref(0);

let geometry: SmokedSelectGeometry | null = null;
/** Writing direction of the list, read once per opening. */
let rtl = false;
let frame: SmokedSelectFrame | null = null;
let raf = 0;

const reduced = useReducedMotion();

// The aria wiring reads `attrs`, which is not reactive: plain functions,
// re-read on every render.
function ariaLabel(): string | undefined {
	return label ?? (attrs["aria-label"] as string | undefined);
}
// Without its own label the list borrows the button's name, which a plain
// `<label for>` gives it.
function listLabelledBy(): string | undefined {
	return ariaLabel() ? undefined : (field?.labelId ?? triggerId.value);
}

const selectedIndex = computed(() => options.findIndex((o) => o.value === value.value));
const selectedOption = computed(() =>
	selectedIndex.value === -1 ? undefined : options[selectedIndex.value]
);
const listHeight = computed(() => smokedSelectListHeight(options.length));

function isEnabled(index: number): boolean {
	const o = options[index];
	return !!o && !o.disabled;
}

function optionId(index: number): string {
	return `${uid}-option-${index}`;
}

// ---- value ---------------------------------------------------------------

/** The one place `value` changes. Returns true when it did. */
function setValue(next: string): boolean {
	if (value.value === next) return false;
	value.value = next;
	onValueChange?.(next);
	return true;
}

function commitIndex(index: number): boolean {
	if (!isEnabled(index)) return false;
	return setValue(options[index]!.value);
}

// While closed, the only way the active option moves is typeahead, which
// commits at once (as a native select does). While open it only highlights.
function handleActiveChange(index: number): void {
	if (!open.value) commitIndex(index);
	else scrollIntoView(index);
}

const listbox = useListbox({
	count: () => options.length,
	enabled: isEnabled,
	onActiveChange: handleActiveChange,
});

/**
 * While closed, the active option is the selected one: typeahead then
 * starts from the value, not from a row left highlighted when the list
 * last closed. Moving it here commits nothing, since it already is the value.
 */
function syncActiveToValue(): void {
	const i = selectedIndex.value;
	listbox.setActive(i !== -1 && isEnabled(i) ? i : -1);
}

// Options that shrink under an open list must not leave the active index
// pointing past the end.
watch(
	[() => listbox.activeIndex, () => options.length],
	([activeIndex, count]) => {
		if (activeIndex !== -1 && activeIndex >= count) listbox.setActive(-1);
	},
	{ flush: "post" }
);

/** The state a form reset returns to: the value the select was created with. */
const initialValue = value.value ?? "";
watch(
	nativeRef,
	(native, _prev, onCleanup) => {
		const form = native?.form;
		if (!form) return;
		let timer = 0;
		const onReset = () => {
			clearTimeout(timer);
			timer = window.setTimeout(() => {
				// The browser reset the native select to its empty first option; when
				// the value does not change, nothing re-renders to write it back.
				if (!setValue(initialValue)) native.value = initialValue;
			}, 0);
		};
		form.addEventListener("reset", onReset);
		onCleanup(() => {
			clearTimeout(timer);
			form.removeEventListener("reset", onReset);
		});
	},
	{ flush: "post" }
);

// ---- open and close ------------------------------------------------------

function openList(edge: "first" | "last"): void {
	if (effectiveDisabled.value || open.value) return;
	if (!mounted.value) {
		const r = triggerRef.value?.getBoundingClientRect();
		placedSide.value = r
			? smokedSelectSide(
					{ top: r.top, bottom: r.bottom },
					window.innerHeight,
					listHeight.value,
					side,
					undefined,
					undefined,
					smokedSelectClip(hostRef.value)
				)
			: side;
	}
	open.value = true;
	mounted.value = true;
	if (selectedIndex.value !== -1 && isEnabled(selectedIndex.value)) {
		listbox.setActive(selectedIndex.value);
	} else listbox.moveToEdge(edge);
}

function closeList(): void {
	if (!open.value) return;
	open.value = false;
	settled.value = false;
	retract();
}

function commitActiveAndClose(): void {
	if (listbox.activeIndex !== -1) commitIndex(listbox.activeIndex);
	closeList();
}

// Once the list is in the document (or open again while it retracts), pour it.
watch(
	[listRef, open],
	([l, o]) => {
		if (l && o) pour();
	},
	{ flush: "post" }
);

useDismissable(listRef, () => ({
	onDismiss: closeList,
	exclude: () => [triggerRef.value],
	active: () => open.value,
}));

// ---- glass ---------------------------------------------------------------

function boxOf(el: HTMLElement): SmokedSelectBox {
	return { x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight };
}

function measure(): SmokedSelectGeometry | null {
	const trigger = triggerRef.value;
	const list = listRef.value;
	if (!trigger || !list) return null;
	return { trigger: boxOf(trigger), list: boxOf(list), side: placedSide.value };
}

/** The button's shape, re-added rather than animated when it moves inside the host. */
function syncTrigger(): void {
	const v = view.value;
	const trigger = triggerRef.value;
	if (!v || !trigger) return;
	const rect = boxOf(trigger);
	const spec = {
		kind: "body" as const,
		rect,
		radius: rect.height / 2,
		glow,
		swell: !effectiveDisabled.value,
		press: !effectiveDisabled.value,
	};
	if (triggerShape && triggerY !== rect.y) {
		triggerShape.remove();
		triggerShape = null;
	}
	if (triggerShape) triggerShape.update(spec);
	else triggerShape = v.addShape(trigger, spec);
	triggerY = rect.y;
}

function setListRect(rect: SmokedSelectBox): void {
	const v = view.value;
	const list = listRef.value;
	if (!v || !list) return;
	const spec = {
		kind: "body" as const,
		rect,
		radius: LIST_RADIUS,
		glow,
		swell: false,
		press: true,
		layoutFrequency: FOLLOW_FREQUENCY,
		layoutDamping: 1,
	};
	if (listShape) listShape.update(spec);
	else listShape = v.addShape(list, spec);
}

/** Rows ride on the glass and are clipped to it while it moves; null puts them at rest. */
function ride(rect: SmokedSelectBox | null, reveal = 1): void {
	const list = listRef.value;
	if (!list) return;
	if (!rect || !geometry) {
		list.style.removeProperty("transform");
		list.style.removeProperty("clip-path");
		list.style.removeProperty("--fancy-smoked-select-reveal");
		return;
	}
	list.style.setProperty("--fancy-smoked-select-reveal", reveal.toFixed(3));
	const r = smokedSelectRide(rect, geometry.list, geometry.side, rtl);
	list.style.transform = `translate(${r.x.toFixed(2)}px, ${r.y.toFixed(2)}px)`;
	list.style.clipPath = `inset(${r.top.toFixed(2)}px ${r.right.toFixed(2)}px ${r.bottom.toFixed(2)}px ${r.left.toFixed(2)}px round ${LIST_RADIUS}px)`;
}

function show(f: SmokedSelectFrame): void {
	// The engine draws a new rect on its next tick, one frame after this
	// one: the rows follow the rect it is drawing now, the previous frame's.
	const drawn = frame;
	frame = f;
	setListRect(f.rect);
	view.value?.update({ union: f.union });
	if (f.done) ride(null);
	else ride(drawn?.rect ?? f.rect, drawn?.reveal ?? f.reveal);
}

function run(step: (t: number) => SmokedSelectFrame, onDone: () => void): void {
	cancelAnimationFrame(raf);
	// Time advances by the same clamped frame step as the engine's springs,
	// so a slow frame delays the timeline instead of skipping past the glass.
	let t = 0;
	let last = -1;
	const loop = (now: number) => {
		if (last >= 0) t += Math.min(Math.max((now - last) / 1000, 0), SPRING_MAX_DT);
		last = now;
		const f = step(t);
		show(f);
		if (f.done) {
			raf = 0;
			onDone();
		} else raf = requestAnimationFrame(loop);
	};
	loop(performance.now());
}

function pour(): void {
	cancelAnimationFrame(raf);
	raf = 0;
	settled.value = false;
	scrollIntoView(listbox.activeIndex);
	syncTrigger();
	const g = measure();
	geometry = g;
	frame = null;
	const list = listRef.value;
	rtl = !!list && getComputedStyle(list).direction === "rtl";
	if (!view.value || !g || reduced.value) {
		if (g && view.value)
			show({
				rect: g.list,
				union: SMOKED_SELECT_REST_UNION,
				reveal: 1,
				snapped: true,
				done: true,
			});
		ride(null);
		settled.value = true;
		return;
	}
	run(
		(t) => smokedSelectPour(t, g),
		() => {
			settled.value = true;
		}
	);
}

function retract(): void {
	cancelAnimationFrame(raf);
	raf = 0;
	removeLens();
	const g = geometry;
	if (!view.value || !g || !listShape || reduced.value) {
		void finishClose();
		return;
	}
	const from = frame?.rect ?? g.list;
	const fromUnion = frame?.union ?? SMOKED_SELECT_REST_UNION;
	run(
		(t) => smokedSelectRetract(t, g, from, fromUnion),
		() => void finishClose()
	);
}

async function finishClose(): Promise<void> {
	listShape?.remove();
	listShape = null;
	frame = null;
	geometry = null;
	mounted.value = false;
	await nextTick();
	syncTrigger();
}

// One view for the button and the list. Called from a lifecycle hook, so the
// reads here are untracked by construction.
onMounted(() => {
	const h = hostRef.value;
	const c = canvasRef.value;
	if (!h || !c) return;
	const v = attachGlass({ tone, host: h, canvas: c, backdrop, reducedMotion: reduced.value });
	if (!v) return;
	resizeObserver =
		typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => layoutTick.value++);
	resizeObserver?.observe(h);
	view.value = v;
	syncTrigger();
});

onBeforeUnmount(() => {
	listbox.destroy();
	resizeObserver?.disconnect();
	resizeObserver = null;
	// Also guards a server render, where no frame was ever requested.
	if (raf) cancelAnimationFrame(raf);
	raf = 0;
	const v = view.value;
	view.value = null;
	triggerShape = listShape = lensShape = null;
	triggerY = NaN;
	v?.detach();
});

watch(
	[view, () => tone, () => backdrop, reduced],
	([v, nextTone, nextBackdrop, isReduced]) => {
		v?.update({ tone: nextTone, backdrop: nextBackdrop, reducedMotion: isReduced });
	},
	{ flush: "post" }
);

watch(
	[() => glow, effectiveDisabled],
	([nextGlow]) => {
		syncTrigger();
		listShape?.update({ glow: nextGlow });
	},
	{ flush: "post" }
);

// A resize (the button's width, a font that loaded) re-reads the layout at rest.
watch(
	layoutTick,
	() => {
		if (raf) return;
		syncTrigger();
		if (open.value && settled.value && listRef.value) {
			geometry = measure();
			if (geometry) setListRect(geometry.list);
		}
	},
	{ flush: "post" }
);

function removeLens(): void {
	lensShape?.remove();
	lensShape = null;
}

// The active option is a raised lens that slides between rows, once the list has settled.
watch(
	[
		view,
		() => (open.value && settled.value ? listbox.activeIndex : -1),
		scrollTick,
		layoutTick,
		() => glow,
	],
	([v, i, , , g]) => {
		const list = listRef.value;
		const row = v && i >= 0 ? rowAt(i) : null;
		const rect =
			row && list && geometry
				? smokedSelectLensRect(
						{
							x: row.offsetLeft,
							y: row.offsetTop,
							width: row.offsetWidth,
							height: row.offsetHeight,
						},
						geometry.list,
						list.scrollTop
					)
				: null;
		if (!v || !rect) {
			removeLens();
			return;
		}
		const spec = {
			kind: "lens" as const,
			rect,
			radius: 12,
			glow: g,
			swell: false,
			press: false,
			layoutFrequency: SMOKED_SELECT_LENS_FREQUENCY,
			layoutDamping: SMOKED_SELECT_LENS_DAMPING,
		};
		if (lensShape) lensShape.update(spec);
		else lensShape = v.addShape(null, spec);
	},
	{ flush: "post" }
);

// ---- rows ----------------------------------------------------------------

function rowAt(i: number): HTMLElement | null {
	const list = listRef.value;
	const el = list?.ownerDocument.getElementById(optionId(i));
	return el && list?.contains(el) ? el : null;
}

function scrollIntoView(i: number): void {
	const list = listRef.value;
	const row = i >= 0 ? rowAt(i) : null;
	if (!list || !row) return;
	const top = row.offsetTop;
	const bottom = top + row.offsetHeight;
	const pad = 6;
	if (top - pad < list.scrollTop) list.scrollTop = top - pad;
	else if (bottom + pad > list.scrollTop + list.clientHeight)
		list.scrollTop = bottom + pad - list.clientHeight;
}

// ---- keyboard and pointer --------------------------------------------------

function isTypeaheadKey(event: KeyboardEvent): boolean {
	return (
		event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey
	);
}

function labelAt(index: number): string {
	return options[index]?.label ?? "";
}

// Escape is the list's dismiss layer's (and closing never writes `value`).
function handleOwnKey(event: KeyboardEvent): void {
	if (!open.value) {
		switch (event.key) {
			case "Enter":
			case " ":
			case "ArrowDown":
				event.preventDefault();
				openList("first");
				return;
			case "ArrowUp":
				event.preventDefault();
				openList("last");
				return;
			default:
				if (isTypeaheadKey(event)) {
					syncActiveToValue();
					listbox.typeahead(event.key, labelAt);
				}
				return;
		}
	}
	switch (event.key) {
		case "ArrowDown":
			event.preventDefault();
			listbox.move(1);
			return;
		case "ArrowUp":
			event.preventDefault();
			listbox.move(-1);
			return;
		case "Home":
			event.preventDefault();
			listbox.moveToEdge("first");
			return;
		case "End":
			event.preventDefault();
			listbox.moveToEdge("last");
			return;
		case "Enter":
		case " ":
			event.preventDefault();
			commitActiveAndClose();
			return;
		case "Tab":
			// Commits the highlighted option like Enter; focus still moves on.
			commitActiveAndClose();
			return;
		default:
			if (isTypeaheadKey(event)) listbox.typeahead(event.key, labelAt);
	}
}

// `@keydown` and `@click` sit before `v-bind` in the template, so these run
// first and the consumer's own listeners (in `attrs`) after them.
function handleKeydown(event: KeyboardEvent): void {
	if (effectiveDisabled.value) return;
	handleOwnKey(event);
}

function handleClick(): void {
	if (effectiveDisabled.value) return;
	if (open.value) closeList();
	else openList("first");
}

function pick(index: number): void {
	if (!isEnabled(index)) return;
	commitIndex(index);
	closeList();
}

// The consumer's attributes first, the component's invariants after, so a
// consumer can add but never break (`role`, the managed `aria-*`, `type`).
function triggerAttrs(): Record<string, unknown> {
	const describedBy = mergeIds(field?.describedBy, attrs["aria-describedby"] as string | undefined);
	return {
		...attrs,
		type: "button",
		role: "combobox",
		"aria-haspopup": "listbox",
		"aria-expanded": open.value,
		"aria-controls": open.value ? listId : undefined,
		"aria-activedescendant":
			open.value && listbox.activeIndex !== -1 ? optionId(listbox.activeIndex) : undefined,
		"aria-invalid": effectiveInvalid.value ? "true" : attrs["aria-invalid"],
		"aria-required": effectiveRequired.value ? "true" : attrs["aria-required"],
		"aria-describedby": describedBy,
		"aria-label": ariaLabel(),
	};
}
</script>

<template>
	<div
		:class="cn('fancy-smoked-select relative block h-11 w-full text-sm', className)"
		:data-state="open ? 'open' : 'closed'"
	>
		<div
			ref="host"
			class="fancy-smoked-select-host"
			data-glass-host=""
			:data-glass-tone="tone === 'auto' ? undefined : tone"
			:data-side="placedSide"
			:data-align="align"
			:data-mounted="mounted ? '' : undefined"
			:data-disabled="effectiveDisabled ? '' : undefined"
		>
			<canvas
				ref="canvas"
				class="fancy-smoked-select-canvas"
				aria-hidden="true"
				data-glass-canvas=""
			></canvas>
			<button
				ref="trigger"
				:id="triggerId"
				:disabled="effectiveDisabled"
				class="fancy-smoked-select-trigger"
				:data-placeholder="selectedOption ? undefined : ''"
				@click="handleClick"
				@keydown="handleKeydown"
				v-bind="triggerAttrs()"
			>
				<span class="fancy-smoked-select-value">{{ selectedOption?.label ?? placeholder }}</span>
				<svg
					class="fancy-smoked-select-chevron"
					viewBox="0 0 16 16"
					fill="none"
					stroke="currentColor"
					stroke-width="1.6"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="M4 6.5 8 10l4-3.5" />
				</svg>
			</button>
			<div
				v-if="mounted"
				ref="list"
				:id="listId"
				role="listbox"
				:aria-label="ariaLabel()"
				:aria-labelledby="listLabelledBy()"
				tabindex="-1"
				class="fancy-smoked-select-list"
				:style="{ height: `${listHeight}px` }"
				:data-state="open ? 'open' : 'closing'"
				:inert="!open || undefined"
				@mousedown.prevent
				@scroll="scrollTick++"
			>
				<div
					v-for="(option, i) in options"
					:id="optionId(i)"
					:key="option.value"
					role="option"
					tabindex="-1"
					:aria-selected="i === selectedIndex"
					:aria-disabled="option.disabled ? 'true' : undefined"
					class="fancy-smoked-select-option"
					:data-active="i === listbox.activeIndex ? '' : undefined"
					@pointermove="
						() => {
							if (!option.disabled && i !== listbox.activeIndex) listbox.setActive(i);
						}
					"
					@click="pick(i)"
				>
					<span class="fancy-smoked-select-label">{{ option.label }}</span>
					<svg
						v-if="i === selectedIndex"
						class="fancy-smoked-select-check"
						viewBox="0 0 16 16"
						fill="none"
						stroke="currentColor"
						stroke-width="1.8"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
					</svg>
				</div>
			</div>
		</div>
		<!-- Carries the value in form submission, validation and reset; never shown or focused. -->
		<select
			v-if="name || effectiveRequired"
			ref="native"
			class="fancy-smoked-select-native"
			:name="name"
			:value="value ?? ''"
			:required="effectiveRequired"
			:disabled="effectiveDisabled"
			:form="attrs.form as string | undefined"
			tabindex="-1"
			aria-hidden="true"
			@focus="triggerRef?.focus()"
			@change="setValue(($event.target as HTMLSelectElement).value)"
		>
			<option value=""></option>
			<option v-for="option in options" :key="option.value" :value="option.value">
				{{ option.label }}
			</option>
		</select>
	</div>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-select {
	--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
	--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
	--sg-halo-55: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.55));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-ink-32: light-dark(rgb(23 23 28 / 0.54), rgb(242 241 236 / 0.32));
	--sg-ink-56: light-dark(rgb(23 23 28 / 0.72), rgb(242 241 236 / 0.56));
	--sg-ink-70: light-dark(rgb(23 23 28 / 0.82), rgb(242 241 236 / 0.7));
	--sg-ink-78: light-dark(rgb(23 23 28 / 0.89), rgb(242 241 236 / 0.78));
	--sg-line-10: light-dark(rgb(23 23 28 / 0.1), rgb(242 241 236 / 0.1));
	--sg-line-25: light-dark(rgb(23 23 28 / 0.25), rgb(242 241 236 / 0.25));
	--sg-ring: light-dark(#17171c, #f2f1ec);
	--sg-shadow-45: light-dark(rgb(22 24 36 / 0.14), rgb(0 0 0 / 0.45));
	--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
	--sg-sheen-10: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.1));
	--sg-surface-86: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.86));
	--sg-surface-hover-88: light-dark(rgb(255 255 255 / 0.84), rgb(22 22 27 / 0.88));
}

[data-glass-host][data-glass-tone="night"] {
	color-scheme: dark;
}

[data-glass-host][data-glass-tone="day"] {
	color-scheme: light;
}

.fancy-smoked-select {
	color: var(--sg-ink);
	/* The button is as wide as the root (100cqw) even when a wider list
		   widens the host around it. */
	container-type: inline-size;
}

/* The glass host: the button and, while mounted, the list. Absolutely
	   positioned so the list overlays what follows; not portalled. */
.fancy-smoked-select-host {
	position: absolute;
	top: 0;
	inset-inline-start: 0;
	isolation: isolate;
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 10px;
	min-width: 100%;
	width: max-content;
	-webkit-tap-highlight-color: transparent;
}

.fancy-smoked-select-host[data-align="end"] {
	inset-inline-start: auto;
	inset-inline-end: 0;
	align-items: flex-end;
}

.fancy-smoked-select-host[data-align="center"] {
	inset-inline-start: 50%;
	translate: -50% 0;
	align-items: center;
}

[dir="rtl"] .fancy-smoked-select-host[data-align="center"] {
	translate: 50% 0;
}

.fancy-smoked-select-host[data-side="top"] {
	top: auto;
	bottom: 0;
	flex-direction: column-reverse;
}

.fancy-smoked-select-host[data-mounted] {
	z-index: 40;
}

.fancy-smoked-select-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

.fancy-smoked-select-trigger {
	position: relative;
	display: flex;
	flex: none;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	width: 100cqw;
	height: 2.75rem;
	margin: 0;
	border: 0;
	border-radius: 9999px;
	padding-block: 0;
	padding-inline: 20px 16px;
	background: transparent;
	color: inherit;
	font: inherit;
	text-align: start;
	cursor: pointer;
	touch-action: manipulation;
}

.fancy-smoked-select-trigger:disabled {
	cursor: not-allowed;
}

.fancy-smoked-select-trigger:focus-visible {
	outline: 2px solid var(--sg-ring);
	outline-offset: 3px;
	box-shadow: 0 0 0 6px var(--sg-halo-55);
}

.fancy-smoked-select-value {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

[data-placeholder] > .fancy-smoked-select-value {
	color: var(--sg-ink-56);
}

.fancy-smoked-select-chevron {
	flex: none;
	width: 16px;
	height: 16px;
	color: var(--sg-ink-70);
}

[data-state="open"] .fancy-smoked-select-chevron {
	rotate: 180deg;
}

[data-disabled] {
	opacity: 0.45;
}

.fancy-smoked-select-list {
	position: relative;
	flex: none;
	box-sizing: border-box;
	min-width: 100cqw;
	width: max-content;
	max-width: max(100cqw, 20rem);
	overflow-y: auto;
	overscroll-behavior: contain;
	padding: 6px;
	border-radius: 18px;
	outline: none;
	scrollbar-width: thin;
	scrollbar-color: var(--sg-line-25) transparent;
}

.fancy-smoked-select-list[data-state="closing"] {
	opacity: 0;
}

.fancy-smoked-select-option {
	opacity: var(--fancy-smoked-select-reveal, 1);
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	height: 36px;
	padding-inline: 12px;
	border-radius: 12px;
	color: var(--sg-ink-78);
	cursor: pointer;
	user-select: none;
	white-space: nowrap;
}

.fancy-smoked-select-option[data-active] {
	color: var(--sg-ink);
}

.fancy-smoked-select-option[aria-disabled="true"] {
	color: var(--sg-ink-32);
	cursor: default;
}

.fancy-smoked-select-label {
	overflow: hidden;
	text-overflow: ellipsis;
}

.fancy-smoked-select-check {
	flex: none;
	width: 14px;
	height: 14px;
	color: var(--sg-ink);
}

.fancy-smoked-select-native {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	margin: 0;
	opacity: 0;
	pointer-events: none;
}

@media (prefers-reduced-motion: no-preference) {
	.fancy-smoked-select-chevron {
		transition: rotate var(--ft-duration-base, 300ms)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1));
	}

	.fancy-smoked-select-list {
		transition: opacity var(--ft-duration-fast, 150ms)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
	}

	/* Without the engine the list rises in on its own. */
	.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-list[data-state="open"] {
		animation: fancy-smoked-select-rise var(--ft-duration-base, 300ms)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) both;
	}

	.fancy-smoked-select-host[data-side="top"]:not([data-glass="on"])
		> .fancy-smoked-select-list[data-state="open"] {
		animation-name: fancy-smoked-select-rise-up;
	}
}

@keyframes fancy-smoked-select-rise {
	from {
		opacity: 0;
		transform: translateY(-6px);
	}
}

@keyframes fancy-smoked-select-rise-up {
	from {
		opacity: 0;
		transform: translateY(6px);
	}
}

/* CSS glass: on the server, before the first frame, and without WebGL2. */
.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-trigger,
.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-list {
	background: linear-gradient(180deg, var(--sg-sheen-06), transparent 45%), var(--sg-surface-86);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-16),
		inset 0 0 0 1px var(--sg-edge-14),
		0 8px 22px -8px var(--sg-shadow-45);
	-webkit-backdrop-filter: blur(12px) saturate(140%);
	backdrop-filter: blur(12px) saturate(140%);
}

.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-trigger:focus-visible {
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-16),
		inset 0 0 0 1px var(--sg-edge-14),
		0 0 0 6px var(--sg-halo-55);
}

@media (hover: hover) and (pointer: fine) {
	.fancy-smoked-select-host:not([data-glass="on"]):not([data-disabled])
		> .fancy-smoked-select-trigger:hover {
		background:
			linear-gradient(180deg, var(--sg-sheen-10), transparent 45%), var(--sg-surface-hover-88);
	}
}

.fancy-smoked-select-host:not([data-glass="on"]) .fancy-smoked-select-option[data-active] {
	background: var(--sg-line-10);
	box-shadow: inset 0 0 0 1px var(--sg-edge-14);
}

.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-canvas {
	visibility: hidden;
}

@media (forced-colors: active) {
	.fancy-smoked-select-canvas {
		display: none;
	}

	.fancy-smoked-select-trigger,
	.fancy-smoked-select-list,
	.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-trigger,
	.fancy-smoked-select-host:not([data-glass="on"]) > .fancy-smoked-select-list {
		background: Field;
		color: FieldText;
		border: 1px solid FieldText;
		box-shadow: none;
		backdrop-filter: none;
	}

	.fancy-smoked-select-option,
	.fancy-smoked-select-chevron,
	.fancy-smoked-select-check,
	[data-placeholder] > .fancy-smoked-select-value {
		color: FieldText;
	}

	.fancy-smoked-select-option[data-active],
	.fancy-smoked-select-host:not([data-glass="on"]) .fancy-smoked-select-option[data-active] {
		background: Highlight;
		color: HighlightText;
		box-shadow: none;
	}

	.fancy-smoked-select-option[data-active] .fancy-smoked-select-check {
		color: HighlightText;
	}

	.fancy-smoked-select-option[aria-disabled="true"] {
		color: GrayText;
	}
}
</style>
