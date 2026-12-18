<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { GlassBackdrop, GlassTone } from "../../internals/glass/glass-engine.js";
import type { SmokedAccordionType, SmokedAccordionValue } from "./smoked-accordion-core.js";
import type { SmokedAccordionHeadingLevel } from "./types.js";

export interface SmokedAccordionProps {
	/** `"single"` keeps one item open at a time, `"multiple"` lets any number be. */
	type?: SmokedAccordionType;
	/** Called with the new value each time an item opens or closes. */
	onValueChange?: (value: SmokedAccordionValue) => void;
	/** With `type="single"`, lets the open item close again. Ignored for `"multiple"`. */
	collapsible?: boolean;
	/** Disables every item. */
	disabled?: boolean;
	/** Level of the heading that wraps each trigger, 1 to 6. */
	headingLevel?: SmokedAccordionHeadingLevel;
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
	/** Additional CSS classes. Set the tile corner radius here (`rounded-*`). */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import { cn } from "../../utils.js";
import { isDev } from "../../internals/env.js";
import { useFancyId } from "../../internals/use-id.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachGlass,
	type GlassShape,
	type GlassShapeSpec,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import { createSpring, stepSpring, type GlassSpring } from "../../internals/glass/glass-spring.js";
import {
	SMOKED_ACCORDION_DAMPING,
	SMOKED_ACCORDION_FREQUENCY,
	SMOKED_ACCORDION_MAX_TILES,
	SMOKED_ACCORDION_OVERSHOOT_HOLD,
	smokedAccordionCanClose,
	smokedAccordionIdPart,
	smokedAccordionMove,
	smokedAccordionOpen,
	smokedAccordionOvershoot,
	smokedAccordionShift,
	smokedAccordionStretch,
	smokedAccordionTiles,
	smokedAccordionToggle,
	smokedAccordionValueFor,
	type SmokedAccordionBox,
} from "./smoked-accordion-core.js";
import { SMOKED_ACCORDION_KEY, type SmokedAccordionContext } from "./types.js";

defineOptions({ name: "SmokedAccordion", inheritAttrs: false });

const {
	type = "single",
	onValueChange,
	collapsible = false,
	disabled = false,
	headingLevel = 3,
	glow = "violet",
	tone = "auto",
	backdrop = "none",
	class: className = "",
} = defineProps<SmokedAccordionProps>();

/**
 * The open item, `v-model:value`: a string for `type="single"` (`""` when none is open), a
 * string array for `type="multiple"`.
 */
const value = defineModel<SmokedAccordionValue | undefined>("value", { default: undefined });

defineSlots<{ default?: () => unknown }>();

const rootRef = useTemplateRef<HTMLDivElement>("root");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");

defineExpose({ ref: rootRef });

// SSR-stable ids: trigger and region must agree before hydration.
const uid = useFancyId();

const open = computed(() => smokedAccordionOpen(type, value.value));

interface Member {
	el: HTMLElement;
	disabled: () => boolean;
}

// Shallow refs: the engine objects hold DOM nodes and GL state, never made reactive.
const members = shallowRef<Member[]>([]);
const view = shallowRef<GlassView | null>(null);

function domOrder(list: Member[]): Member[] {
	return [...list].sort((a, b) =>
		a.el === b.el
			? 0
			: a.el.compareDocumentPosition(b.el) & 4 /* DOCUMENT_POSITION_FOLLOWING */
				? -1
				: 1
	);
}

const ordered = computed(() => domOrder(members.value));
const glassMembers = computed(() => ordered.value.slice(0, SMOKED_ACCORDION_MAX_TILES));
const overflow = computed(
	() => new Set(ordered.value.slice(SMOKED_ACCORDION_MAX_TILES).map((m) => m.el))
);

let warned = false;
watch(
	() => overflow.value.size,
	(count) => {
		if (isDev && !warned && count > 0) {
			warned = true;
			console.warn(
				`[SmokedAccordion] ${ordered.value.length} items: the glass holds ${SMOKED_ACCORDION_MAX_TILES}; the rest draw a CSS tile of their own.`
			);
		}
	},
	{ flush: "post" }
);

/** The enabled triggers of this accordion, in document order, read fresh. */
function enabledTriggers(): HTMLButtonElement[] {
	const host = rootRef.value;
	if (!host) return [];
	return Array.from(
		host.querySelectorAll<HTMLButtonElement>("[data-smoked-accordion-trigger]:not(:disabled)")
	).filter((b) => b.closest("[data-smoked-accordion]") === host);
}

function triggerOf(el: HTMLElement): HTMLElement | null {
	return el.querySelector<HTMLElement>("[data-smoked-accordion-trigger]");
}

// The context is a getter object built once and never replaced.
const context: SmokedAccordionContext = {
	get type() {
		return type;
	},
	get headingLevel() {
		return headingLevel;
	},
	get disabled() {
		return disabled;
	},
	isOpen: (item) => open.value.includes(item),
	isLocked: (item) => open.value.includes(item) && !smokedAccordionCanClose(type, collapsible),
	// The only place `value` changes: a plain function, never a watcher.
	toggle(item) {
		const next = smokedAccordionToggle(type, collapsible, open.value, item);
		if (next === null) return;
		const emitted = smokedAccordionValueFor(type, next);
		value.value = emitted;
		onValueChange?.(emitted);
	},
	reveal(item) {
		if (!open.value.includes(item)) context.toggle(item);
	},
	triggerId: (item) => `${uid}-trigger-${smokedAccordionIdPart(item)}`,
	contentId: (item) => `${uid}-content-${smokedAccordionIdPart(item)}`,
	navigate(origin, key) {
		const all = enabledTriggers();
		const to = smokedAccordionMove(all.length, all.indexOf(origin as HTMLButtonElement), key);
		if (to < 0) return false;
		all[to]?.focus();
		return true;
	},
	register(el, isDisabled) {
		const m: Member = { el, disabled: isDisabled };
		members.value = [...members.value, m];
		return () => {
			members.value = members.value.filter((x) => x !== m);
		};
	},
	isOverflow: (el) => !!el && overflow.value.has(el),
};
SMOKED_ACCORDION_KEY.provide(context);

// ---- motion -----------------------------------------------------------------
//
// The layout is the browser's: an item opens or closes at once in the DOM.
// What moves is what the eye follows. Each item's content slides from where
// it was to where it now is (a transform on the item, never on the host),
// and its glass tile moves with the same spring, so text and glass stay
// together. An opening tile reaches a little past its height, then settles.

const reducedMotion = useReducedMotion();

const shapes = new Map<HTMLElement, GlassShape>();
/** Layout top of each item at the last pass (offsetTop: transforms never feed back). */
const tops = new Map<HTMLElement, number>();
const slides = new Map<HTMLElement, GlassSpring>();
const tileHeights = new Map<HTMLElement, number>();
const wasOpen = new Map<HTMLElement, boolean>();
const holds = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
let radius = 0;
let frame = 0;
let last = 0;

function readRadius() {
	const host = rootRef.value;
	if (host) radius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
}

function boxOf(el: HTMLElement): SmokedAccordionBox {
	return { x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight };
}

function writeSlide(el: HTMLElement, sp: GlassSpring) {
	const y = sp.value;
	el.style.transform = Math.abs(y) < 0.05 ? "" : `translate3d(0, ${y.toFixed(2)}px, 0)`;
}

function step(now: number) {
	frame = 0;
	const dt = last ? (now - last) / 1000 : 1 / 60;
	last = now;
	let moving = false;
	for (const [el, sp] of slides) {
		if (stepSpring(sp, dt)) moving = true;
		writeSlide(el, sp);
	}
	if (moving) frame = requestAnimationFrame(step);
	else last = 0;
}

function startSlides() {
	if (frame || typeof requestAnimationFrame === "undefined") return;
	frame = requestAnimationFrame(step);
}

function stopSlides() {
	if (frame) cancelAnimationFrame(frame);
	frame = 0;
	last = 0;
}

/** Tiles of the glass members, host-local CSS px, with the joints pushed under. */
function tiles(list: HTMLElement[]): SmokedAccordionBox[] {
	const boxes = list.map(boxOf);
	const overlap = Math.min(radius, ...boxes.map((b) => Math.min(b.width, b.height) / 2));
	return smokedAccordionTiles(
		boxes,
		list.map((el) => el.dataset.state === "open"),
		overlap
	);
}

/**
 * Measure the items and move content and glass to the new layout. `animate`
 * slides from where things were; otherwise (first pass, reduced motion)
 * everything lands at once.
 */
function layout(animate: boolean) {
	if (!rootRef.value) return;
	readRadius();
	const list = ordered.value.map((m) => m.el);
	const moving = animate && !reducedMotion.value;

	const boxes = list.map(boxOf);
	const before = list.map((el) => {
		const top = tops.get(el);
		return top === undefined ? undefined : top + (slides.get(el)?.value ?? 0);
	});
	const shift = smokedAccordionShift(
		before,
		boxes.map((b) => b.y)
	);
	list.forEach((el, i) => {
		let sp = slides.get(el);
		if (!sp) {
			sp = createSpring(0, SMOKED_ACCORDION_FREQUENCY, SMOKED_ACCORDION_DAMPING);
			slides.set(el, sp);
		}
		sp.value = moving ? shift[i]! : 0;
		if (!moving) sp.velocity = 0;
		sp.target = 0;
		tops.set(el, boxes[i]!.y);
		writeSlide(el, sp);
	});
	if (moving) startSlides();

	const v = view.value;
	if (!v) return;
	const glass = list.slice(0, SMOKED_ACCORDION_MAX_TILES);
	const rects = tiles(glass);
	glass.forEach((el, i) => {
		const shape = shapes.get(el);
		const rect = rects[i]!;
		const isOpen = el.dataset.state === "open";
		const opened = isOpen && wasOpen.get(el) === false;
		const fromHeight = tileHeights.get(el);
		wasOpen.set(el, isOpen);
		tileHeights.set(el, rect.height);
		if (!shape) return;
		const reach =
			moving && opened && fromHeight !== undefined
				? smokedAccordionOvershoot(fromHeight, rect.height)
				: 0;
		clearTimeout(holds.get(el));
		holds.delete(el);
		if (reach > 0) {
			shape.update({ rect: smokedAccordionStretch(rect, reach) });
			holds.set(
				el,
				setTimeout(() => {
					holds.delete(el);
					shape.update({ rect });
				}, SMOKED_ACCORDION_OVERSHOOT_HOLD)
			);
		} else {
			shape.update({ rect });
		}
	});
}

function forget(el: HTMLElement) {
	tops.delete(el);
	slides.delete(el);
	tileHeights.delete(el);
	wasOpen.delete(el);
	clearTimeout(holds.get(el));
	holds.delete(el);
	el.style.transform = "";
}

// One view per mount; the members' shapes are kept by the watcher below.
onMounted(() => {
	const host = rootRef.value;
	const canvas = canvasRef.value;
	if (!host || !canvas) return;
	// Joined tiles overlap past their corners, so a hard union draws the
	// slab with no swell at a joint.
	const v = attachGlass({
		tone,
		host,
		canvas,
		backdrop,
		union: 0,
		reducedMotion: reducedMotion.value,
	});
	if (!v) return;
	view.value = v;
});

onBeforeUnmount(() => {
	const v = view.value;
	for (const t of holds.values()) clearTimeout(t);
	holds.clear();
	shapes.clear();
	view.value = null;
	v?.detach();
	stopSlides();
	for (const el of [...tops.keys()]) forget(el);
});

// One body shape per glass member, listening on its trigger.
watch(
	[
		view,
		glassMembers,
		() => glow,
		() => className,
		() => glassMembers.value.map((m) => m.disabled()),
	],
	([v, list, tint, , off]) => {
		if (!v) return;
		readRadius();
		const keep = new Set(list.map((m) => m.el));
		for (const [el, s] of shapes) {
			if (!keep.has(el)) {
				s.remove();
				shapes.delete(el);
			}
		}
		const rects = tiles(list.map((m) => m.el));
		list.forEach((m, i) => {
			const spec: GlassShapeSpec = {
				kind: "body",
				radius,
				glow: tint,
				press: !off[i],
				// No swell: one tile swelling inside a joined slab would step out of it.
				swell: false,
				layoutFrequency: SMOKED_ACCORDION_FREQUENCY,
				layoutDamping: SMOKED_ACCORDION_DAMPING,
			};
			const s = shapes.get(m.el);
			if (s) s.update(spec);
			else shapes.set(m.el, v.addShape(triggerOf(m.el), { ...spec, rect: rects[i] }));
		});
		layout(false);
	},
	{ flush: "post" }
);

// Opening or closing an item: the DOM has already changed, slide to it.
watch(
	[open, ordered],
	() => {
		for (const el of tops.keys()) if (!ordered.value.some((m) => m.el === el)) forget(el);
		layout(true);
	},
	{ flush: "post" }
);

// Content that reflows (a font, a width change, text that changes) moves
// everything below it: follow, with the same slide.
watch(
	[rootRef, ordered],
	([host, list], _prev, onCleanup) => {
		if (!host || typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(() => layout(true));
		ro.observe(host);
		for (const m of list) ro.observe(m.el);
		onCleanup(() => ro.disconnect());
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
	reducedMotion,
	(reduced) => {
		if (reduced) layout(false);
	},
	{ flush: "post" }
);
</script>

<template>
	<div
		ref="root"
		v-bind="$attrs"
		:class="
			cn('fancy-smoked-accordion relative isolate flex w-full flex-col rounded-[18px]', className)
		"
		data-smoked-accordion=""
		data-glass-host=""
		:data-glass-tone="tone === 'auto' ? undefined : tone"
		:data-disabled="disabled ? '' : undefined"
	>
		<canvas
			ref="canvas"
			class="fancy-smoked-accordion-canvas"
			aria-hidden="true"
			data-glass-canvas=""
		></canvas>
		<slot />
	</div>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-accordion {
	--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
	--sg-edge-top-12: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.12));
	--sg-edge-top-18: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.18));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-line-08: light-dark(rgb(23 23 28 / 0.08), rgb(242 241 236 / 0.08));
	--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
	--sg-sheen-05: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.05));
	--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
}

[data-glass-host][data-glass-tone="night"] {
	color-scheme: dark;
}

[data-glass-host][data-glass-tone="day"] {
	color-scheme: light;
}

.fancy-smoked-accordion {
	color: var(--sg-ink);
}

/* The engine draws into a canvas larger than the host by the shadow bleed
   (24 px each side, GLASS_PAD), behind the items. */
.fancy-smoked-accordion-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

/* Tiles take the host's radius; the open one parts from the slab with a
   gap of SMOKED_ACCORDION_GAP (10 px) on each side. */
.fancy-smoked-accordion > :deep([data-smoked-accordion-item]) {
	border-radius: inherit;
}

.fancy-smoked-accordion > :deep([data-smoked-accordion-item][data-state="open"]) {
	margin-block: 10px;
}

.fancy-smoked-accordion > :deep([data-smoked-accordion-item][data-state="open"]:first-of-type) {
	margin-top: 0;
}

.fancy-smoked-accordion > :deep([data-smoked-accordion-item][data-state="open"]:last-of-type) {
	margin-bottom: 0;
}

/* A hairline where two closed tiles join: the glass itself has no seam.
   ::before sits inside the parentheses: written after them, the line break
   before ")" compiles to a descendant combinator and the rule lands on every
   positioned element inside the item instead of on the item. */
.fancy-smoked-accordion
	> :deep(
		[data-smoked-accordion-item][data-state="closed"]
			+ [data-smoked-accordion-item][data-state="closed"]::before
	) {
	content: "";
	position: absolute;
	top: 0;
	inset-inline: 20px;
	height: 1px;
	background: var(--sg-line-08);
	pointer-events: none;
}

/* CSS glass: on the server, before the first frame, and without WebGL2.
   Each run of closed items is one slab; an open item is a tile of its own. */
.fancy-smoked-accordion:not([data-glass="on"]) > :deep([data-smoked-accordion-item]),
.fancy-smoked-accordion > :deep([data-smoked-accordion-item][data-glass-overflow]) {
	background: linear-gradient(180deg, var(--sg-sheen-05), transparent 40%), var(--sg-surface-84);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-12),
		inset 0 0 0 1px var(--sg-edge-top-12);
	-webkit-backdrop-filter: blur(12px) saturate(140%);
	backdrop-filter: blur(12px) saturate(140%);
}

.fancy-smoked-accordion:not([data-glass="on"])
	> :deep(
		[data-smoked-accordion-item][data-state="closed"]:has(
				+ [data-smoked-accordion-item][data-state="closed"]
			)
	) {
	border-end-start-radius: 0;
	border-end-end-radius: 0;
}

.fancy-smoked-accordion:not([data-glass="on"])
	> :deep(
		[data-smoked-accordion-item][data-state="closed"]
			+ [data-smoked-accordion-item][data-state="closed"]
	) {
	border-start-start-radius: 0;
	border-start-end-radius: 0;
}

.fancy-smoked-accordion:not([data-glass="on"])
	> :deep([data-smoked-accordion-item][data-state="open"]) {
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-18),
		inset 0 0 0 1px var(--sg-edge-14),
		0 10px 28px -10px var(--sg-shadow-50);
}

.fancy-smoked-accordion:not([data-glass="on"]) .fancy-smoked-accordion-canvas {
	visibility: hidden;
}

@media (forced-colors: active) {
	.fancy-smoked-accordion-canvas {
		display: none;
	}

	.fancy-smoked-accordion > :deep([data-smoked-accordion-item]),
	.fancy-smoked-accordion:not([data-glass="on"]) > :deep([data-smoked-accordion-item]) {
		background: Canvas;
		color: CanvasText;
		border: 1px solid CanvasText;
		box-shadow: none;
		backdrop-filter: none;
	}
}
</style>
