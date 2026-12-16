<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { GlassBackdrop, GlassTone } from "../../internals/glass/glass-engine.js";
import type { SmokedToastPosition, SmokedToastVariant } from "./smoked-toast-core.js";

export interface SmokedToasterProps {
	/** Corner (or edge centre) the stack anchors to. */
	position?: SmokedToastPosition;
	/** Default time on screen, ms, for toasts that do not set their own. */
	duration?: number;
	/** Toasts kept at once (1 to 5); a new one past it pushes out the oldest. */
	max?: number;
	/** Accessible name of the list of toasts. */
	label?: string;
	/** Accessible name of each close button. */
	closeLabel?: string;
	/**
	 * What the glass shows through: `"none"` (flat smoke), `"page"` (the live page behind
	 * it), an `<img>` or `<canvas>` on the page, a detached image/canvas/bitmap, or a provider.
	 */
	backdrop?: GlassBackdrop;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the stack, again when the theme changes.
	 */
	tone?: GlassTone;
	/** Glow hue per variant, merged over the defaults. */
	glows?: Partial<Record<SmokedToastVariant, string>>;
	/** Additional CSS classes on the toaster box. */
	class?: HTMLAttributes["class"];
}

/** Hues the light takes per variant: house names or `#hex`. */
export const SMOKED_TOAST_GLOWS: Readonly<Record<SmokedToastVariant, string>> = Object.freeze({
	default: "violet",
	info: "blue",
	success: "green",
	error: "#f0525f",
	loading: "violet",
});
</script>

<script setup lang="ts">
import {
	computed,
	nextTick,
	onBeforeUnmount,
	onMounted,
	shallowRef,
	ref,
	useTemplateRef,
	watch,
} from "vue";
import { cn } from "../../utils.js";
import Portal from "../../internals/Portal.vue";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachGlass,
	type GlassShape,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import { createSpring, stepSpring, type GlassSpring } from "../../internals/glass/glass-spring.js";
import {
	SMOKED_TOAST_DAMPING,
	SMOKED_TOAST_FREQUENCY,
	SMOKED_TOAST_INSET,
	SMOKED_TOAST_PEEK,
	SMOKED_TOAST_RIPPLE_HOLD,
	smokedToastAnnouncement,
	smokedToastBox,
	smokedToastDrag,
	smokedToastEnterSlot,
	smokedToastExtent,
	smokedToastFromBottom,
	smokedToastRipple,
	smokedToastStack,
	smokedToastSwipeDismisses,
	smokedToastSwipeSide,
	type SmokedToastItem,
	type SmokedToastSlot,
} from "./smoked-toast-core.js";
import {
	claimSmokedToaster,
	smokedToastAnnouncer,
	smokedToastState,
	smokedToastStore,
} from "./smoked-toast.js";

defineOptions({ name: "SmokedToaster", inheritAttrs: false });

const {
	position = "bottom-right",
	duration = 5000,
	max = 3,
	label = "Notifications",
	closeLabel = "Dismiss",
	backdrop = "page",
	tone = "auto",
	glows,
	class: className = "",
} = defineProps<SmokedToasterProps>();

const rootRef = useTemplateRef<HTMLDivElement>("root");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");

defineExpose({ ref: rootRef });

/** The glass view holds 8 shapes. */
const SHAPE_CAP = 8;
/** A drag follows the pointer on a stiff spring (glass and text alike). */
const DRAG_SPRING = [16, 1] as const;
/** Leaving: quick, no overshoot. */
const EXIT_SPRING = [3.6, 1] as const;
/** How long a leaving toast stays (its glass has shrunk away by then), ms. */
const EXIT_MS = 380;
/** When the arrival light starts, ms after the toast appears. */
const RIPPLE_DELAY = 90;
/**
 * Smooth-union radius, CSS px: fillets the steps where older toasts peek out
 * behind the front one, and stays below half the gap, so expanded toasts
 * never bridge.
 */
const UNION = 8;
/** Pointer travel before a press becomes a drag, CSS px. */
const DRAG_SLOP = 4;

// Only the toaster mounted last shows the stack (see claimSmokedToaster).
const claim = shallowRef<ReturnType<typeof claimSmokedToaster> | null>(null);
const active = computed(() => claim.value?.active ?? false);
const shown = computed(() => (active.value ? smokedToastState.items : []));

// ---- live regions (same contract as Toaster) ---------------------------------

// Each announcement is a new node (keyed by `n`), so the same text twice is read twice.
const politeAnnouncement = shallowRef({ text: "", n: 0 });
const assertiveAnnouncement = shallowRef({ text: "", n: 0 });
let said = 0;

watch(
	shown,
	(current) => {
		if (!active.value) return;
		// The announcer is shared, so a toaster that takes over skips what was read already.
		for (const item of smokedToastAnnouncer.fresh(current)) {
			const next = { text: smokedToastAnnouncement(item), n: ++said };
			if (item.variant === "error") assertiveAnnouncement.value = next;
			else politeAnnouncement.value = next;
		}
	},
	{ flush: "post" }
);

// ---- entries: the store's toasts plus the ones on their way out ------------

type Leaving = false | "dismiss" | "swipe";

interface Entry {
	id: string;
	item: SmokedToastItem;
	leaving: Leaving;
	/** Swipe direction when leaving by swipe. */
	dir: number;
}

const entries = shallowRef<Entry[]>([]);

interface Motion {
	el: HTMLElement | null;
	body: HTMLElement | null;
	x: GlassSpring;
	y: GlassSpring;
	s: GlassSpring;
	/** Height the box is held at, CSS px (a collapsed older toast takes the front one's). */
	height: number;
	shape: GlassShape | null;
	/** Pointer drag offset, CSS px. */
	drag: number;
	dragging: boolean;
	entered: boolean;
	version: number;
	timers: ReturnType<typeof setTimeout>[];
}

const motions = new Map<string, Motion>();

function motionOf(id: string): Motion {
	let m = motions.get(id);
	if (!m) {
		m = {
			el: null,
			body: null,
			x: createSpring(0, SMOKED_TOAST_FREQUENCY, SMOKED_TOAST_DAMPING),
			y: createSpring(0, SMOKED_TOAST_FREQUENCY, SMOKED_TOAST_DAMPING),
			s: createSpring(1, SMOKED_TOAST_FREQUENCY, SMOKED_TOAST_DAMPING),
			height: 0,
			shape: null,
			drag: 0,
			dragging: false,
			entered: false,
			version: -1,
			timers: [],
		};
		motions.set(id, m);
	}
	return m;
}

const exits = new Map<string, ReturnType<typeof setTimeout>>();
/** Ids that left by swipe, with their direction, until their entry notices. */
const swiped = new Map<string, number>();

function drop(id: string) {
	const m = motions.get(id);
	if (m) {
		for (const t of m.timers) clearTimeout(t);
		m.shape?.remove();
	}
	motions.delete(id);
	swiped.delete(id);
	entries.value = entries.value.filter((e) => e.id !== id);
}

watch(
	shown,
	(current) => {
		const ids = new Set(current.map((i) => i.id));
		const next: Entry[] = [];
		for (const e of entries.value) {
			const item = current.find((i) => i.id === e.id);
			if (item) next.push({ ...e, item });
			else if (e.leaving) next.push(e);
			else next.push({ ...e, leaving: swiped.has(e.id) ? "swipe" : "dismiss" });
		}
		for (const item of current) {
			if (!next.some((e) => e.id === item.id)) {
				next.push({ id: item.id, item, leaving: false, dir: 0 });
			}
		}
		for (const e of next) {
			if (e.leaving && !ids.has(e.id) && !exits.has(e.id)) {
				exits.set(
					e.id,
					setTimeout(() => {
						exits.delete(e.id);
						drop(e.id);
					}, EXIT_MS)
				);
			}
		}
		entries.value = next;
	},
	{ flush: "post" }
);

// ---- stack state -------------------------------------------------------------

const hovered = ref(false);
const focusWithin = ref(false);
const pinned = ref(false);
const hidden = ref(false);
const expanded = computed(() => hovered.value || focusWithin.value || pinned.value);

const reducedMotion = useReducedMotion();

watch(
	[active, () => duration, () => max],
	([isActive]) => {
		if (isActive) smokedToastStore.configure({ duration, max });
	},
	{ flush: "post" }
);

// Timers stop while the stack is looked at or the tab is hidden.
watch(
	[active, hovered, focusWithin, pinned, hidden],
	([isActive, isHovered, isFocused, isPinned, isHidden]) => {
		if (!isActive) return;
		if (isHovered || isFocused || isPinned || isHidden) smokedToastStore.pause();
		else smokedToastStore.resume();
	},
	{ flush: "post" }
);

let teardown: (() => void) | null = null;

onMounted(() => {
	const c = claimSmokedToaster();
	claim.value = c;
	const onVisibility = () => (hidden.value = document.hidden);
	onVisibility();
	document.addEventListener("visibilitychange", onVisibility);
	// A tap outside lets a touch-opened stack collapse again.
	const onDown = (e: PointerEvent) => {
		const host = rootRef.value;
		if (pinned.value && host && !(e.target instanceof Node && host.contains(e.target))) {
			pinned.value = false;
		}
	};
	document.addEventListener("pointerdown", onDown, true);
	teardown = () => {
		document.removeEventListener("visibilitychange", onVisibility);
		document.removeEventListener("pointerdown", onDown, true);
		const wasActive = c.active;
		c.release();
		claim.value = null;
		if (wasActive) {
			smokedToastStore.resume();
			smokedToastStore.suspend();
		}
	};
});

// ---- glass -------------------------------------------------------------------

// Rendered only while this toaster is active, so it can come and go.
const view = shallowRef<GlassView | null>(null);
/** Corner radius of a toast, CSS px: the same as `.fancy-smoked-toast` in the style below. */
const radius = 18;
const extent = shallowRef<{ top: number; bottom: number } | null>(null);
let frame = 0;
let last = 0;

const fromBottom = computed(() => smokedToastFromBottom(position));

function glowOf(variant: SmokedToastVariant): string {
	return glows?.[variant] ?? SMOKED_TOAST_GLOWS[variant];
}

function width(): number {
	return Math.max((rootRef.value?.clientWidth ?? 0) - 2 * SMOKED_TOAST_INSET, 0);
}

function box(m: Motion) {
	const w = width();
	return {
		x: m.x.value + m.drag,
		slot: {
			y: m.y.value,
			height: m.height,
			scale: m.s.value,
			opacity: 1,
			depth: 0,
		} satisfies SmokedToastSlot,
		w,
	};
}

function writeEl(m: Motion) {
	if (!m.el) return;
	const { x, slot } = box(m);
	m.el.style.transform = `translate3d(${x.toFixed(2)}px, ${slot.y.toFixed(2)}px, 0) scale(${slot.scale.toFixed(4)})`;
	m.el.style.height = `${m.height}px`;
}

function step(now: number) {
	frame = 0;
	const dt = last ? (now - last) / 1000 : 1 / 60;
	last = now;
	let moving = false;
	for (const m of motions.values()) {
		for (const sp of [m.x, m.y, m.s]) if (stepSpring(sp, dt)) moving = true;
		writeEl(m);
	}
	if (moving) frame = requestAnimationFrame(step);
	else last = 0;
}

function run() {
	if (frame || typeof requestAnimationFrame === "undefined") return;
	frame = requestAnimationFrame(step);
}

function retune(m: Motion, [f, z]: readonly [number, number]) {
	for (const sp of [m.x, m.y, m.s]) {
		sp.frequency = f;
		sp.damping = z;
	}
	m.shape?.update({ layoutFrequency: f, layoutDamping: z });
}

function glassRect(x: number, slot: SmokedToastSlot, w: number) {
	return smokedToastBox(slot, x, w);
}

/** Lay the stack out and send text and glass to it with the same springs. */
function layout() {
	const host = rootRef.value;
	if (!host) return;
	const v = view.value;
	const H = host.clientHeight;
	const w = width();
	const x0 = SMOKED_TOAST_INSET;
	const snap = reducedMotion.value;
	const live = entries.value.filter((e) => !e.leaving).reverse();
	const heights = live.map((e) => motions.get(e.id)?.body?.offsetHeight ?? 0);
	const slots = smokedToastStack(heights, {
		expanded: expanded.value,
		position,
		hostHeight: H,
	});
	extent.value = smokedToastExtent(slots);
	const arrived: string[] = [];

	live.forEach((e, k) => {
		const m = motionOf(e.id);
		const slot = slots[k]!;
		if (!m.el) return;
		m.el.dataset.depth = String(k);
		// Past the glass cap a toast draws a CSS glass of its own.
		m.el.toggleAttribute("data-glass-overflow", !!v && m.entered && !m.shape);
		m.el.dataset.visible = slot.opacity > 0 ? "true" : "false";
		m.height = slot.height;
		if (!m.entered) {
			m.entered = true;
			const from = smokedToastEnterSlot(slot, position, H);
			m.x.value = m.x.target = x0;
			m.y.value = snap ? slot.y : from.y;
			m.s.value = snap ? slot.scale : from.scale;
			if (v && motions.size <= SHAPE_CAP) {
				m.shape = v.addShape(m.el, {
					kind: "body",
					radius,
					glow: glowOf(e.item.variant),
					swell: false,
					press: true,
					layoutFrequency: SMOKED_TOAST_FREQUENCY,
					layoutDamping: SMOKED_TOAST_DAMPING,
					rect: glassRect(x0, snap ? slot : from, w),
				});
			}
			m.version = e.item.version;
			arrived.push(e.id);
		}
		if (m.version !== e.item.version) {
			m.version = e.item.version;
			m.shape?.update({ glow: glowOf(e.item.variant) });
			light(m, 0);
		}
		m.x.target = x0;
		m.y.target = slot.y;
		m.s.target = slot.scale;
		if (snap) for (const sp of [m.x, m.y, m.s]) sp.value = sp.target;
		if (!m.dragging) m.shape?.update({ rect: glassRect(x0 + m.drag, slot, w) });
		writeEl(m);
	});

	for (const e of entries.value) {
		if (!e.leaving) continue;
		const m = motions.get(e.id);
		if (!m || m.el?.dataset.leaving) continue;
		if (m.el) {
			m.el.dataset.leaving = e.leaving;
			m.el.dataset.visible = "false";
		}
		m.dragging = false;
		retune(m, EXIT_SPRING);
		if (e.leaving === "swipe") {
			const dir = swiped.get(e.id) || 1;
			m.x.value += m.drag;
			m.drag = 0;
			m.x.target = x0 + dir * (w + 2 * SMOKED_TOAST_INSET);
			m.shape?.update({
				rect: glassRect(m.x.target, { ...box(m).slot, y: m.y.target, scale: m.s.target }, w),
			});
		} else {
			// Shrinks into itself: the glass draws in to its centre line.
			const slot = { ...box(m).slot, y: m.y.target, scale: m.s.target };
			const b = glassRect(m.x.target, slot, w);
			m.s.target = Math.max(m.s.target - 0.06, 0.5);
			m.shape?.update({
				rect: { x: b.x + b.width / 2, y: b.y + b.height / 2, width: 0, height: 0 },
			});
		}
		if (snap) {
			for (const sp of [m.x, m.y, m.s]) sp.value = sp.target;
		}
	}

	run();
	if (!snap && arrived.length) ripple(live.length);
}

/** Light one toast: from its visible strip while collapsed, its centre otherwise. */
function light(m: Motion, delay: number) {
	if (!m.shape || !rootRef.value || reducedMotion.value) return;
	const shape = m.shape;
	m.timers.push(
		setTimeout(() => {
			const host = rootRef.value;
			if (!host || !m.el) return;
			const hr = host.getBoundingClientRect();
			const { x, slot, w } = box(m);
			const b = smokedToastBox({ ...slot, y: m.y.target, scale: m.s.target }, x, w);
			const depth = Number(m.el.dataset.depth ?? 0);
			let y = b.y + b.height / 2;
			if (!expanded.value && depth > 0) {
				y = fromBottom.value ? b.y + SMOKED_TOAST_PEEK / 2 : b.y + b.height - SMOKED_TOAST_PEEK / 2;
			}
			shape.press(hr.left + b.x + b.width / 2, hr.top + y);
			m.timers.push(setTimeout(() => shape.release(), SMOKED_TOAST_RIPPLE_HOLD));
		}, delay)
	);
}

/** The arrival signal: one pass of light from the newest toast back through the stack. */
function ripple(count: number) {
	const live = entries.value.filter((e) => !e.leaving).reverse();
	for (const { depth, delay } of smokedToastRipple(count)) {
		const e = live[depth];
		const m = e && motions.get(e.id);
		if (m) light(m, RIPPLE_DELAY + delay);
	}
}

watch(
	[rootRef, canvasRef],
	([host, surface], _prev, onCleanup) => {
		if (!host || !surface) return;
		const v = attachGlass({
			tone,
			host,
			canvas: surface,
			backdrop,
			union: UNION,
			reducedMotion: reducedMotion.value,
		});
		if (!v) return;
		view.value = v;
		onCleanup(() => {
			for (const m of motions.values()) m.shape = null;
			view.value = null;
			v.detach();
		});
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

// Re-lay out on any change of the list, the expansion or the anchor.
watch(
	[entries, expanded, () => position, view, reducedMotion],
	() => {
		void nextTick().then(layout);
	},
	{ flush: "post" }
);

// Toasts that change size (a promise toast's new text, a font) move the stack.
watch(
	[rootRef, () => entries.value.length],
	([host], _prev, onCleanup) => {
		if (!host || typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(() => layout());
		ro.observe(host);
		for (const m of motions.values()) if (m.body) ro.observe(m.body);
		onCleanup(() => ro.disconnect());
	},
	{ flush: "post" }
);

onBeforeUnmount(() => {
	teardown?.();
	teardown = null;
	if (frame) cancelAnimationFrame(frame);
	for (const t of exits.values()) clearTimeout(t);
	for (const m of motions.values()) for (const t of m.timers) clearTimeout(t);
});

// ---- per toast -----------------------------------------------------------------

function register(el: unknown, id: string) {
	if (!(el instanceof HTMLElement)) {
		const m = motions.get(id);
		if (m) {
			m.el = null;
			m.body = null;
		}
		return;
	}
	const m = motionOf(id);
	m.el = el;
	m.body = el.querySelector<HTMLElement>("[data-smoked-toast-body]");
}

let press: {
	id: string;
	pointer: number;
	x0: number;
	t: number;
	vx: number;
	moved: boolean;
} | null = null;

function onPointerDown(e: PointerEvent, id: string) {
	if (e.pointerType === "touch") pinned.value = true;
	if (e.button !== 0 || (e.target as Element).closest("button, a, input")) return;
	press = { id, pointer: e.pointerId, x0: e.clientX, t: e.timeStamp, vx: 0, moved: false };
	(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
}

function onPointerMove(e: PointerEvent) {
	if (!press || e.pointerId !== press.pointer) return;
	const m = motions.get(press.id);
	if (!m) return;
	const dx = e.clientX - press.x0;
	if (!press.moved && Math.abs(dx) < DRAG_SLOP) return;
	if (!press.moved) {
		press.moved = true;
		m.dragging = true;
		retune(m, DRAG_SPRING);
	}
	const dt = Math.max(e.timeStamp - press.t, 1);
	const side = smokedToastSwipeSide(position, getComputedStyle(rootRef.value!).direction === "rtl");
	const next = smokedToastDrag(dx, side);
	press.vx = (next - m.drag) / dt;
	press.t = e.timeStamp;
	m.drag = next;
	const { slot, w } = box(m);
	m.shape?.update({
		rect: glassRect(m.x.target + m.drag, { ...slot, y: m.y.target, scale: m.s.target }, w),
	});
	writeEl(m);
}

function onPointerUp(e: PointerEvent) {
	if (!press || e.pointerId !== press.pointer) return;
	const { id, moved, vx } = press;
	press = null;
	const m = motions.get(id);
	if (!m || !moved) return;
	const side = smokedToastSwipeSide(position, getComputedStyle(rootRef.value!).direction === "rtl");
	if (smokedToastSwipeDismisses(m.drag, vx, side)) {
		swiped.set(id, Math.sign(m.drag));
		smokedToastStore.dismiss(id, "swipe");
		return;
	}
	// Back to its place: the offset moves into the spring, which carries it home.
	m.x.value += m.drag;
	m.drag = 0;
	m.dragging = false;
	retune(m, [SMOKED_TOAST_FREQUENCY, SMOKED_TOAST_DAMPING]);
	layout();
}

/** Where focus was before it entered the stack: it goes back there when the last toast closes. */
let focusOrigin: HTMLElement | null = null;

/** `keyboard`: the toast was closed from the keyboard, so focus moves on with it. */
function dismiss(id: string, keyboard: boolean) {
	const root = rootRef.value;
	if (keyboard && root) {
		const liveEntries = entries.value.filter((e) => !e.leaving && e.id !== id);
		const nextId = liveEntries[liveEntries.length - 1]?.id;
		const el = nextId ? motions.get(nextId)?.el : null;
		const next = el?.querySelector<HTMLElement>("[data-smoked-toast-close]");
		if (next) next.focus();
		else if (focusOrigin?.isConnected) focusOrigin.focus();
		else if (
			document.activeElement instanceof HTMLElement &&
			root.contains(document.activeElement)
		) {
			document.activeElement.blur();
			focusWithin.value = false;
		}
	}
	smokedToastStore.dismiss(id);
}

function onKeydown(e: KeyboardEvent) {
	if (e.key !== "Escape") return;
	const li = (e.target as Element).closest<HTMLElement>("[data-smoked-toast]");
	const id = li?.dataset.id;
	if (!id) return;
	e.preventDefault();
	dismiss(id, true);
}

function onAction(item: SmokedToastItem) {
	smokedToastStore.settleAction(item.id);
	item.action?.onClick();
}

function onPointerOver() {
	hovered.value = true;
}

function onPointerOut(e: PointerEvent) {
	const to = e.relatedTarget;
	if (to instanceof Node && rootRef.value?.contains(to)) return;
	hovered.value = false;
}

/** Focus a pointer put on a button does not hold the stack open; keyboard focus does. */
function focusVisible(el: EventTarget | null): boolean {
	if (!(el instanceof Element)) return false;
	try {
		return el.matches(":focus-visible");
	} catch {
		return true;
	}
}

function onFocusIn(e: FocusEvent) {
	const from = e.relatedTarget;
	if (!(from instanceof Node && rootRef.value?.contains(from))) {
		focusOrigin = from instanceof HTMLElement ? from : null;
	}
	focusWithin.value = focusVisible(e.target);
}

function onFocusOut(e: FocusEvent) {
	const to = e.relatedTarget;
	if (to instanceof Node && rootRef.value?.contains(to)) return;
	focusWithin.value = false;
}

const POSITIONS: Record<SmokedToastPosition, string> = {
	"top-left": "top-0 left-0",
	"top-center": "top-0 inset-x-0 mx-auto",
	"top-right": "top-0 right-0",
	"bottom-left": "bottom-0 left-0",
	"bottom-center": "bottom-0 inset-x-0 mx-auto",
	"bottom-right": "bottom-0 right-0",
};
</script>

<template>
	<Portal>
		<div class="contents">
			<!-- Only the toaster mounted last shows the stack (and owns the live regions). -->
			<template v-if="active">
				<div aria-live="polite" aria-atomic="true" class="sr-only">
					<span :key="politeAnnouncement.n">{{ politeAnnouncement.text }}</span>
				</div>
				<div aria-live="assertive" aria-atomic="true" class="sr-only">
					<span :key="assertiveAnnouncement.n">{{ assertiveAnnouncement.text }}</span>
				</div>

				<div
					ref="root"
					:class="cn('fancy-smoked-toaster fixed isolate z-50', POSITIONS[position], className)"
					data-glass-host=""
					:data-glass-tone="tone === 'auto' ? undefined : tone"
					:data-position="position"
					:data-expanded="expanded ? 'true' : 'false'"
					@pointerover="onPointerOver"
					@pointerout="onPointerOut"
					@focusin="onFocusIn"
					@focusout="onFocusOut"
					@keydown="onKeydown"
				>
					<canvas
						ref="canvas"
						class="fancy-smoked-toaster-canvas"
						aria-hidden="true"
						data-glass-canvas=""
					></canvas>
					<div
						v-if="extent"
						class="fancy-smoked-toaster-hit"
						aria-hidden="true"
						:style="{
							top: `${extent.top - 8}px`,
							height: `${extent.bottom - extent.top + 16}px`,
						}"
					></div>
					<ol class="fancy-smoked-toaster-list" :aria-label="label">
						<li
							v-for="entry in entries"
							:key="entry.id"
							:ref="(el) => register(el, entry.id)"
							class="fancy-smoked-toast"
							data-smoked-toast=""
							:data-id="entry.id"
							:data-variant="entry.item.variant"
							data-visible="false"
							@pointerdown="onPointerDown($event, entry.id)"
							@pointermove="onPointerMove"
							@pointerup="onPointerUp"
							@pointercancel="onPointerUp"
						>
							<div class="fancy-smoked-toast-body" data-smoked-toast-body="">
								<span
									v-if="entry.item.variant !== 'default'"
									class="fancy-smoked-toast-icon"
									aria-hidden="true"
								>
									<span
										v-if="entry.item.variant === 'loading'"
										class="fancy-smoked-toast-spinner"
									></span>
									<svg
										v-else
										viewBox="0 0 16 16"
										fill="none"
										stroke="currentColor"
										stroke-width="1.6"
										stroke-linecap="round"
										stroke-linejoin="round"
									>
										<path v-if="entry.item.variant === 'success'" d="m4 8.4 2.6 2.6L12 5.4" />
										<path v-else-if="entry.item.variant === 'error'" d="M8 4.6v4.2M8 11.2v.2" />
										<path v-else d="M8 7.2v4.2M8 4.6v.2" />
									</svg>
								</span>
								<div class="fancy-smoked-toast-text">
									<p class="fancy-smoked-toast-title">{{ entry.item.title }}</p>
									<p v-if="entry.item.description" class="fancy-smoked-toast-description">
										{{ entry.item.description }}
									</p>
								</div>
								<button
									v-if="entry.item.action"
									type="button"
									class="fancy-smoked-toast-action"
									@click="onAction(entry.item)"
								>
									{{ entry.item.action.label }}
								</button>
								<button
									type="button"
									class="fancy-smoked-toast-close"
									:aria-label="closeLabel"
									data-smoked-toast-close=""
									@click="dismiss(entry.id, $event.detail === 0)"
								>
									<svg
										viewBox="0 0 16 16"
										fill="none"
										stroke="currentColor"
										stroke-width="1.6"
										stroke-linecap="round"
										aria-hidden="true"
									>
										<path d="m4.5 4.5 7 7m0-7-7 7" />
									</svg>
								</button>
							</div>
						</li>
					</ol>
				</div>
			</template>
		</div>
	</Portal>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-toaster {
	--sg-edge-12: light-dark(rgb(23 23 28 / 0.1), rgb(242 241 236 / 0.12));
	--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
	--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
	--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-ink-55: light-dark(rgb(23 23 28 / 0.71), rgb(242 241 236 / 0.55));
	--sg-ink-66: light-dark(rgb(23 23 28 / 0.79), rgb(242 241 236 / 0.66));
	--sg-line-08: light-dark(rgb(23 23 28 / 0.08), rgb(242 241 236 / 0.08));
	--sg-line-10: light-dark(rgb(23 23 28 / 0.1), rgb(242 241 236 / 0.1));
	--sg-line-16: light-dark(rgb(23 23 28 / 0.16), rgb(242 241 236 / 0.16));
	--sg-line-22: light-dark(rgb(23 23 28 / 0.22), rgb(242 241 236 / 0.22));
	--sg-ring: light-dark(#17171c, #f2f1ec);
	--sg-shadow-55: light-dark(rgb(22 24 36 / 0.18), rgb(0 0 0 / 0.55));
	--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
	--sg-surface-70: light-dark(rgb(248 248 246 / 0.7), rgb(16 16 20 / 0.7));
	--sg-surface-86: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.86));
}

[data-glass-host][data-glass-tone="night"] {
	color-scheme: dark;
}

[data-glass-host][data-glass-tone="day"] {
	color-scheme: light;
}

/* A fixed box at the anchored edge; only the toasts take the pointer. */
.fancy-smoked-toaster {
	width: min(388px, 100vw);
	height: min(100dvh, 560px);
	pointer-events: none;
	color: var(--sg-ink);
}

.fancy-smoked-toaster-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

/* Keeps the stack open while the pointer crosses the gaps between toasts. */
.fancy-smoked-toaster-hit {
	position: absolute;
	inset-inline: 16px;
	pointer-events: auto;
}

.fancy-smoked-toaster-list {
	margin: 0;
	padding: 0;
	list-style: none;
}

.fancy-smoked-toast {
	position: absolute;
	top: 0;
	left: 0;
	width: calc(100% - 32px);
	border-radius: 18px;
	transform-origin: 50% 0;
	pointer-events: auto;
	touch-action: pan-y;
	overflow: hidden;
	user-select: none;
}

.fancy-smoked-toast[data-depth]:not([data-depth="0"]) {
	pointer-events: none;
}

.fancy-smoked-toaster[data-expanded="true"] .fancy-smoked-toast:not([data-leaving]) {
	pointer-events: auto;
}

.fancy-smoked-toast[data-leaving] {
	pointer-events: none;
}

.fancy-smoked-toast-body {
	display: flex;
	align-items: flex-start;
	gap: 12px;
	padding: 14px 12px 14px 16px;
	transition: opacity var(--ft-duration-fast, 150ms)
		var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
}

.fancy-smoked-toast[data-visible="false"] .fancy-smoked-toast-body {
	opacity: 0;
}

.fancy-smoked-toast[data-visible="true"] .fancy-smoked-toast-body {
	transition-duration: var(--ft-duration-base, 300ms);
	transition-delay: var(--ft-duration-micro, 80ms);
}

.fancy-smoked-toast-icon {
	display: inline-flex;
	flex: none;
	align-items: center;
	justify-content: center;
	width: 22px;
	height: 22px;
	margin-top: -1px;
	border-radius: 999px;
	background: var(--sg-line-08);
	box-shadow: inset 0 0 0 1px var(--sg-edge-12);
}

.fancy-smoked-toast-icon svg {
	width: 14px;
	height: 14px;
}

.fancy-smoked-toast[data-variant="success"] .fancy-smoked-toast-icon {
	color: light-dark(#047857, #6ee7b7);
}

.fancy-smoked-toast[data-variant="error"] .fancy-smoked-toast-icon {
	color: light-dark(#be123c, #fda4af);
}

.fancy-smoked-toast[data-variant="info"] .fancy-smoked-toast-icon {
	color: light-dark(#3346c4, #a5b8ff);
}

.fancy-smoked-toast-spinner {
	width: 12px;
	height: 12px;
	border-radius: 999px;
	border: 1.5px solid var(--sg-line-22);
	border-top-color: var(--sg-ink);
}

@media (prefers-reduced-motion: no-preference) {
	.fancy-smoked-toast-spinner {
		animation: fancy-smoked-toast-spin 0.9s linear infinite; /* off-token: a spinner's period, not a transition */
	}
}

@keyframes fancy-smoked-toast-spin {
	to {
		transform: rotate(360deg);
	}
}

.fancy-smoked-toast-text {
	display: flex;
	min-width: 0;
	flex: 1;
	flex-direction: column;
	gap: 2px;
}

.fancy-smoked-toast-title {
	margin: 0;
	font-size: 14px;
	font-weight: 500;
	line-height: 20px;
	letter-spacing: -0.005em;
}

.fancy-smoked-toast-description {
	margin: 0;
	font-size: 13px;
	line-height: 18px;
	color: var(--sg-ink-66);
}

.fancy-smoked-toast-action {
	flex: none;
	height: 28px;
	margin-top: -4px;
	padding: 0 12px;
	border: 0;
	border-radius: 999px;
	background: var(--sg-line-10);
	box-shadow: inset 0 0 0 1px var(--sg-edge-16);
	color: var(--sg-ink);
	font-size: 13px;
	font-weight: 500;
	cursor: pointer;
	transition: background var(--ft-duration-fast, 150ms)
		var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
}

.fancy-smoked-toast-close {
	display: inline-flex;
	flex: none;
	align-items: center;
	justify-content: center;
	width: 28px;
	height: 28px;
	margin: -4px -2px 0 0;
	border: 0;
	border-radius: 999px;
	background: transparent;
	color: var(--sg-ink-55);
	cursor: pointer;
	transition: color var(--ft-duration-fast, 150ms)
		var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
}

.fancy-smoked-toast-close svg {
	width: 14px;
	height: 14px;
}

@media (hover: hover) and (pointer: fine) {
	.fancy-smoked-toast-action:hover {
		background: var(--sg-line-16);
	}

	.fancy-smoked-toast-close:hover {
		color: var(--sg-ink);
	}
}

.fancy-smoked-toast-action:focus-visible,
.fancy-smoked-toast-close:focus-visible {
	outline: 2px solid var(--sg-ring);
	outline-offset: 1px;
}

/* CSS glass: on the server, before the first frame, without WebGL2, and for
   a toast past the glass cap. */
.fancy-smoked-toaster:not([data-glass="on"]) .fancy-smoked-toast,
.fancy-smoked-toast[data-glass-overflow] {
	background: linear-gradient(180deg, var(--sg-sheen-06), transparent 40%), var(--sg-surface-86);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-16),
		inset 0 0 0 1px var(--sg-edge-14),
		0 12px 32px -12px var(--sg-shadow-55);
	-webkit-backdrop-filter: blur(14px) saturate(140%);
	backdrop-filter: blur(14px) saturate(140%);
}

.fancy-smoked-toaster:not([data-glass="on"]) .fancy-smoked-toaster-canvas {
	visibility: hidden;
}

/* Without the glass, a collapsed older toast shows only its rim. */
.fancy-smoked-toaster:not([data-glass="on"]) .fancy-smoked-toast[data-visible="false"] {
	background: var(--sg-surface-70);
}

@media (forced-colors: active) {
	.fancy-smoked-toaster-canvas {
		display: none;
	}

	.fancy-smoked-toast,
	.fancy-smoked-toaster:not([data-glass="on"]) .fancy-smoked-toast {
		background: Canvas;
		color: CanvasText;
		border: 1px solid CanvasText;
		box-shadow: none;
		backdrop-filter: none;
	}

	.fancy-smoked-toast-description,
	.fancy-smoked-toast-close {
		color: CanvasText;
	}

	.fancy-smoked-toast-action {
		background: ButtonFace;
		color: ButtonText;
		border: 1px solid ButtonText;
	}
}

/* A finger needs a 44 px target: the close button keeps its size, an
	   invisible margin around it takes the tap. */
@media (pointer: coarse) {
	.fancy-smoked-toast-close {
		position: relative;
	}

	.fancy-smoked-toast-close::before {
		content: "";
		position: absolute;
		inset: min(0px, calc(50% - 22px));
	}
}
</style>
