<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { GlassBackdrop, GlassTone } from "../../internals/glass/glass-engine.js";
import type { SmokedPopoverAlign, SmokedPopoverSide } from "./smoked-popover-core.js";

export type { SmokedPopoverAlign, SmokedPopoverSide };

export interface SmokedPopoverProps {
	/** Whether the panel is open. Two-way through `v-model:open`. */
	open?: boolean;
	/** Called with the new value whenever the panel opens or closes, however it happened. */
	onOpenChange?: (open: boolean) => void;
	/** Side of the trigger the panel opens on. Flips when only the opposite side has room. */
	side?: SmokedPopoverSide;
	/** Alignment along the trigger's cross axis. Changes when the panel would leave the viewport. */
	align?: SmokedPopoverAlign;
	/** Gap between the trigger and the panel, CSS px. The glass neck crosses it. */
	offset?: number;
	/** Whether Escape and a press outside close the panel. */
	dismissible?: boolean;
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
	/** Additional CSS classes on the root (raise its `z-index` here if a later sibling paints over the panel). */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import {
	computed,
	onBeforeUnmount,
	onMounted,
	shallowRef,
	useTemplateRef,
	watch,
	type StyleValue,
} from "vue";
import { cn } from "../../utils.js";
import { useFancyId } from "../../internals/use-id.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachGlass,
	type GlassShape,
	type GlassShapeSpec,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import {
	SMOKED_POPOVER_NECK_DAMPING,
	SMOKED_POPOVER_NECK_FREQUENCY,
	SMOKED_POPOVER_POUR_DAMPING,
	SMOKED_POPOVER_POUR_FREQUENCY,
	SMOKED_POPOVER_NECK_RETRACT_DAMPING,
	SMOKED_POPOVER_NECK_RETRACT_FREQUENCY,
	SMOKED_POPOVER_RETRACT_DAMPING,
	SMOKED_POPOVER_RETRACT_FREQUENCY,
	SMOKED_POPOVER_RETRACT_MS,
	smokedPopoverLayout,
	smokedPopoverPlace,
	smokedPopoverUnion,
	type SmokedPopoverBox,
	type SmokedPopoverPlacement,
	type SmokedPopoverSize,
} from "./smoked-popover-core.js";
import { SMOKED_POPOVER_KEY, type SmokedPopoverContext } from "./types.js";

defineOptions({ name: "SmokedPopover", inheritAttrs: false });

const {
	onOpenChange,
	side = "bottom",
	align = "center",
	offset = 8,
	dismissible = true,
	glow = "violet",
	tone = "auto",
	backdrop = "none",
	class: className = "",
} = defineProps<SmokedPopoverProps>();

const open = defineModel<boolean>("open", { default: false });

defineSlots<{ default?: () => unknown }>();

/** Corner radius of the panel glass, CSS px (the panel element uses the same). */
const PANEL_RADIUS = 18;

const uid = useFancyId();
const contentId = `${uid}-content`;
const triggerId = `${uid}-trigger`;

const rootRef = useTemplateRef<HTMLDivElement>("root");
const hostRef = useTemplateRef<HTMLDivElement>("host");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
defineExpose({ ref: rootRef });

const triggerEl = shallowRef<HTMLElement | null>(null);
const panelEl = shallowRef<HTMLElement | null>(null);
// Shallow refs: the engine objects hold DOM nodes and GL state, never made reactive.
const view = shallowRef<GlassView | null>(null);
let triggerShape: GlassShape | null = null;
let triggerShapeAt = "";
let panelShape: GlassShape | null = null;
let neckShape: GlassShape | null = null;

const reduced = useReducedMotion();

// ---- open state ------------------------------------------------------------

function setOpen(next: boolean): void {
	if (open.value === next) return;
	open.value = next;
	onOpenChange?.(next);
}

// The panel stays mounted while the glass retracts, then leaves.
const mounted = shallowRef(false);
let retractTimer: ReturnType<typeof setTimeout> | undefined;
// Viewport rect of the trigger when this opening started, and the sizes the
// layout is computed from.
let triggerRect: SmokedPopoverBox | null = null;
const triggerSize = shallowRef<SmokedPopoverSize | null>(null);
const panelSize = shallowRef<SmokedPopoverSize | null>(null);
const placement = shallowRef<SmokedPopoverPlacement | null>(null);

function measure(el: Element): SmokedPopoverBox {
	const r = el.getBoundingClientRect();
	return { x: r.left, y: r.top, width: r.width, height: r.height };
}

function syncOpen(isOpen: boolean): void {
	if (isOpen) {
		clearTimeout(retractTimer);
		if (!mounted.value) {
			triggerRect = triggerEl.value ? measure(triggerEl.value) : null;
			if (triggerRect) triggerSize.value = { width: triggerRect.width, height: triggerRect.height };
			placement.value = null;
			mounted.value = true;
		}
	} else if (mounted.value) {
		returnFocus();
		clearTimeout(retractTimer);
		const ms = view.value && !reduced.value ? SMOKED_POPOVER_RETRACT_MS : 0;
		if (ms === 0) unmount();
		else retractTimer = setTimeout(unmount, ms);
	}
}

function unmount(): void {
	mounted.value = false;
	placement.value = null;
	panelSize.value = null;
}

// Focus goes back to the trigger when it was inside the panel (or was
// dropped to the page as the panel went inert), never away from a
// control the user moved to elsewhere.
function returnFocus(): void {
	const el = triggerEl.value;
	const doc = el?.ownerDocument;
	if (!el || !doc || !el.isConnected) return;
	const active = doc.activeElement;
	if (!active || active === doc.body || active === el || panelEl.value?.contains(active)) {
		el.focus();
	}
}

onMounted(() => syncOpen(open.value));
watch(open, (isOpen) => syncOpen(isOpen), { flush: "post" });
onBeforeUnmount(() => clearTimeout(retractTimer));

// ---- measuring and placing ---------------------------------------------------

// The trigger's size, kept current while closed (it is in the flow then).
watch(
	triggerEl,
	(el, _prev, onCleanup) => {
		if (!el) return;
		const read = () => {
			if (mounted.value) return;
			const r = measure(el);
			const prev = triggerSize.value;
			if (!prev || prev.width !== r.width || prev.height !== r.height)
				triggerSize.value = { width: r.width, height: r.height };
		};
		read();
		if (typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(read);
		ro.observe(el);
		onCleanup(() => ro.disconnect());
	},
	{ flush: "post", immediate: true }
);

// The panel's size, and the placement chosen once per opening from it.
watch(
	[panelEl, mounted],
	([el, isMounted], _prev, onCleanup) => {
		if (!el || !isMounted) return;
		const read = () => {
			const r = measure(el);
			const prev = panelSize.value;
			if (!prev || prev.width !== r.width || prev.height !== r.height)
				panelSize.value = { width: r.width, height: r.height };
		};
		read();
		if (typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(read);
		ro.observe(el);
		onCleanup(() => ro.disconnect());
	},
	{ flush: "post", immediate: true }
);

watch(
	[panelSize, () => side, () => align, () => offset],
	([size, s, a, o]) => {
		const t = triggerRect;
		if (!size || !t) return;
		const win = triggerEl.value?.ownerDocument.defaultView;
		const current = placement.value;
		const next = smokedPopoverPlace({
			trigger: t,
			panel: size,
			// The side and alignment are chosen once per opening; later size
			// changes keep them and only re-fit the cross position.
			side: current?.side ?? s,
			align: current?.align ?? a,
			offset: o,
			viewport: win
				? { width: win.innerWidth, height: win.innerHeight }
				: { width: Infinity, height: Infinity },
		});
		if (
			!current ||
			current.side !== next.side ||
			current.align !== next.align ||
			current.cross !== next.cross
		)
			placement.value = next;
	},
	{ flush: "post", immediate: true }
);

const layout = computed(() =>
	mounted.value && placement.value && panelSize.value && triggerSize.value
		? smokedPopoverLayout({
				trigger: triggerSize.value,
				panel: panelSize.value,
				side: placement.value.side,
				cross: placement.value.cross,
				offset,
				open: open.value,
			})
		: null
);

const rootStyle = computed<StyleValue>(() => {
	const style: Record<string, string> = {};
	if (mounted.value && triggerSize.value) {
		style.width = `${triggerSize.value.width}px`;
		style.height = `${triggerSize.value.height}px`;
	}
	const l = layout.value;
	if (l) {
		style["--fancy-smoked-popover-x"] = `${l.host.x}px`;
		style["--fancy-smoked-popover-y"] = `${l.host.y}px`;
		style["--fancy-smoked-popover-w"] = `${l.host.width}px`;
		style["--fancy-smoked-popover-h"] = `${l.host.height}px`;
	}
	return style;
});

// ---- glass -----------------------------------------------------------------

onMounted(() => {
	const host = hostRef.value;
	const canvas = canvasRef.value;
	if (!host || !canvas) return;
	const v = attachGlass({
		tone,
		host,
		canvas,
		backdrop,
		reducedMotion: reduced.value,
		union: smokedPopoverUnion(offset),
	});
	if (!v) return;
	view.value = v;
});

onBeforeUnmount(() => {
	const v = view.value;
	view.value = null;
	triggerShape = panelShape = neckShape = null;
	triggerShapeAt = "";
	v?.detach();
});

watch(
	[view, () => tone, () => backdrop, reduced, () => offset],
	([v, nextTone, nextBackdrop, isReduced, nextOffset]) => {
		v?.update({
			tone: nextTone,
			backdrop: nextBackdrop,
			reducedMotion: isReduced,
			union: smokedPopoverUnion(nextOffset),
		});
	},
	{ flush: "post" }
);

// Trigger, neck and panel: three bodies; the union rounds the neck into both ends.
watch(
	[view, triggerEl, triggerSize, layout, panelEl, () => glow],
	([v, el, size, l, panel, g]) => {
		if (!v || !el) return;
		const rect = l?.trigger ?? (size ? { x: 0, y: 0, ...size } : undefined);
		const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
		const spec: GlassShapeSpec = {
			kind: "body",
			rect,
			radius,
			glow: g,
			swell: true,
			press: true,
		};
		// The trigger never moves on screen, but it moves inside the host when
		// the panel opens above or before it: re-add it there, never animate it.
		const at = rect ? `${rect.x},${rect.y}` : "";
		if (triggerShape && triggerShapeAt !== at) {
			triggerShape.remove();
			triggerShape = null;
		}
		if (triggerShape) triggerShape.update(spec);
		else triggerShape = v.addShape(el, spec);
		triggerShapeAt = at;

		if (l && panel) {
			const isOpen = open.value;
			const pour = {
				layoutFrequency: isOpen ? SMOKED_POPOVER_POUR_FREQUENCY : SMOKED_POPOVER_RETRACT_FREQUENCY,
				layoutDamping: isOpen ? SMOKED_POPOVER_POUR_DAMPING : SMOKED_POPOVER_RETRACT_DAMPING,
			};
			const neckSpec: GlassShapeSpec = {
				kind: "body",
				rect: l.neck,
				radius: Math.min(l.neck.width, l.neck.height) / 2,
				glow: g,
				swell: false,
				press: false,
				layoutFrequency: isOpen
					? SMOKED_POPOVER_NECK_FREQUENCY
					: SMOKED_POPOVER_NECK_RETRACT_FREQUENCY,
				layoutDamping: isOpen ? SMOKED_POPOVER_NECK_DAMPING : SMOKED_POPOVER_NECK_RETRACT_DAMPING,
			};
			const panelSpec: GlassShapeSpec = {
				kind: "body",
				rect: l.panelGlass,
				radius: PANEL_RADIUS,
				glow: g,
				swell: false,
				press: false,
				...pour,
			};
			if (!neckShape || !panelShape) {
				// Added as threads inside the trigger, then poured out.
				const closed = smokedPopoverLayout({
					trigger: { width: l.trigger.width, height: l.trigger.height },
					panel: { width: l.panel.width, height: l.panel.height },
					side: placement.value!.side,
					cross: placement.value!.cross,
					offset,
					open: false,
				});
				neckShape ??= v.addShape(null, { ...neckSpec, rect: closed.neck });
				panelShape ??= v.addShape(panel, { ...panelSpec, rect: closed.panelGlass });
			}
			neckShape.update(neckSpec);
			panelShape.update(panelSpec);
		} else {
			neckShape?.remove();
			panelShape?.remove();
			neckShape = panelShape = null;
		}
	},
	{ flush: "post" }
);

// ---- context ---------------------------------------------------------------

const context: SmokedPopoverContext = {
	get open() {
		return open.value;
	},
	get mounted() {
		return mounted.value;
	},
	contentId,
	triggerId,
	get side() {
		return placement.value?.side ?? side;
	},
	get dismissible() {
		return dismissible;
	},
	get triggerBox() {
		return layout.value?.trigger ?? null;
	},
	get panelBox() {
		return layout.value?.panel ?? null;
	},
	get triggerEl() {
		return triggerEl.value;
	},
	setTrigger(el) {
		triggerEl.value = el;
	},
	setPanel(el) {
		panelEl.value = el;
	},
	toggle() {
		setOpen(!open.value);
	},
	close() {
		setOpen(false);
	},
};
SMOKED_POPOVER_KEY.provide(context);
</script>

<template>
	<div
		ref="root"
		v-bind="$attrs"
		:class="cn('fancy-smoked-popover', className)"
		:style="rootStyle"
		:data-state="open ? 'open' : 'closed'"
	>
		<div
			ref="host"
			class="fancy-smoked-popover-host"
			data-glass-host=""
			:data-glass-tone="tone === 'auto' ? undefined : tone"
			:data-side="placement?.side ?? side"
			:data-mounted="mounted ? '' : undefined"
			:data-placed="layout ? '' : undefined"
		>
			<canvas
				ref="canvas"
				class="fancy-smoked-popover-canvas"
				aria-hidden="true"
				data-glass-canvas=""
			></canvas>
			<slot />
		</div>
	</div>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-popover {
	--sg-ink: light-dark(#17171c, #f2f1ec);
}

[data-glass-host][data-glass-tone="night"] {
	color-scheme: dark;
}

[data-glass-host][data-glass-tone="day"] {
	color-scheme: light;
}

/* The root holds the trigger's place in the flow. While the panel is in
   the DOM it keeps the trigger's size and the host is lifted out of the
   flow, around trigger and panel. It is not portalled: it paints in the
   root's stacking context. */
.fancy-smoked-popover {
	position: relative;
	display: inline-flex;
	vertical-align: middle;
	color: var(--sg-ink);
}

.fancy-smoked-popover-host {
	position: relative;
	display: inline-flex;
	isolation: isolate;
	-webkit-tap-highlight-color: transparent;
}

.fancy-smoked-popover-host[data-mounted] {
	position: absolute;
	left: var(--fancy-smoked-popover-x, 0px);
	top: var(--fancy-smoked-popover-y, 0px);
	width: var(--fancy-smoked-popover-w, auto);
	height: var(--fancy-smoked-popover-h, auto);
	z-index: 40;
}

.fancy-smoked-popover-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

.fancy-smoked-popover-host:not([data-glass="on"]) > .fancy-smoked-popover-canvas {
	visibility: hidden;
}

@media (forced-colors: active) {
	.fancy-smoked-popover-canvas {
		display: none;
	}
}
</style>
