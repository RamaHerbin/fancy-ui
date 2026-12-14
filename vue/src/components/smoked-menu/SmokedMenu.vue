<script lang="ts">
import type { HTMLAttributes } from "vue";
import type { GlassBackdrop, GlassTone } from "../../internals/glass/glass-engine.js";
import type {
	SmokedPopoverAlign,
	SmokedPopoverSide,
} from "../smoked-popover/smoked-popover-core.js";

export interface SmokedMenuProps {
	/** Whether the menu is open. Two-way through `v-model:open`. */
	open?: boolean;
	/** Called with the new value whenever the menu opens or closes, however it happened. */
	onOpenChange?: (open: boolean) => void;
	/** Side of the trigger the menu grows on. Flips when only the opposite side has room. */
	side?: SmokedPopoverSide;
	/** Alignment along the trigger's cross axis. Changes when the menu would leave the viewport. */
	align?: SmokedPopoverAlign;
	/** Gap between the trigger and the menu, CSS px. The glass neck crosses it. */
	offset?: number;
	/** Whether arrow keys wrap at the ends. */
	loop?: boolean;
	/** Colour of the light under the active item and of a press: a house hue name or a `#hex`. */
	glow?: string;
	/**
	 * `"night"` (smoked dark glass, ivory text), `"day"` (pale frosted glass, dark text), or
	 * `"auto"`: picked from what is behind the glass, again when the theme changes.
	 */
	tone?: GlassTone;
	/** What the glass shows through, as for SmokedGlass. */
	backdrop?: GlassBackdrop;
	/** Additional CSS classes on the root (raise its `z-index` here if a later sibling paints over the menu). */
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
} from "../smoked-popover/smoked-popover-core.js";
import {
	SMOKED_MENU_DESTRUCTIVE_HUE,
	SMOKED_MENU_LENS_DAMPING,
	SMOKED_MENU_LENS_FREQUENCY,
	SMOKED_MENU_LENS_LIGHT,
	SMOKED_MENU_LENS_RADIUS,
	SMOKED_MENU_RADIUS,
	smokedMenuLensRect,
} from "./smoked-menu-core.js";
import {
	SMOKED_MENU_ROOT_KEY,
	type SmokedMenuCloseOptions,
	type SmokedMenuRootContext,
} from "./types.js";

defineOptions({ name: "SmokedMenu", inheritAttrs: false });

const {
	onOpenChange,
	side = "bottom",
	align = "start",
	offset = 8,
	loop = true,
	glow = "violet",
	tone = "auto",
	backdrop = "none",
	class: className = "",
} = defineProps<SmokedMenuProps>();

const open = defineModel<boolean>("open", { default: false });

defineSlots<{ default?: () => unknown }>();

const uid = useFancyId();
const contentId = `${uid}-content`;
const triggerId = `${uid}-trigger`;

const rootRef = useTemplateRef<HTMLDivElement>("root");
const hostRef = useTemplateRef<HTMLDivElement>("host");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
defineExpose({ ref: rootRef });

const triggerEl = shallowRef<HTMLElement | null>(null);
const panelEl = shallowRef<HTMLElement | null>(null);
const activeEl = shallowRef<HTMLElement | null>(null);
// Shallow refs: the engine objects hold DOM nodes and GL state, never made reactive.
const view = shallowRef<GlassView | null>(null);
let triggerShape: GlassShape | null = null;
let triggerShapeAt = "";
let panelShape: GlassShape | null = null;
let neckShape: GlassShape | null = null;
let lensShape: GlassShape | null = null;

const reduced = useReducedMotion();

// ---- open state ------------------------------------------------------------

let focusEdge: "first" | "last" = "first";
// Set by a close that must leave focus where it is (Tab moves on by itself).
let keepFocus = false;

function setOpen(next: boolean, options: SmokedMenuCloseOptions = {}): void {
	if (open.value === next) return;
	keepFocus = !next && options.returnFocus === false;
	open.value = next;
	onOpenChange?.(next);
}

const mounted = shallowRef(false);
let retractTimer: ReturnType<typeof setTimeout> | undefined;
let triggerRect: SmokedPopoverBox | null = null;
const triggerSize = shallowRef<SmokedPopoverSize | null>(null);
const panelSize = shallowRef<SmokedPopoverSize | null>(null);
const placement = shallowRef<SmokedPopoverPlacement | null>(null);
// Bumped when the active row asks for the lens again without changing.
const lensTick = shallowRef(0);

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
			activeEl.value = null;
			mounted.value = true;
		}
	} else if (mounted.value) {
		if (!keepFocus) returnFocus();
		keepFocus = false;
		activeEl.value = null;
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

// Back to the trigger when focus was in the menu, or dropped to the page
// as it went inert; never away from a control the user moved to.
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

// ---- measuring and placing -------------------------------------------------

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

watch(
	[panelEl, mounted],
	([el, isMounted], _prev, onCleanup) => {
		if (!el || !isMounted) return;
		const read = () => {
			// Offset sizes: a submenu inside the panel never counts.
			const r = { width: el.offsetWidth, height: el.offsetHeight };
			const prev = panelSize.value;
			if (!prev || prev.width !== r.width || prev.height !== r.height) panelSize.value = r;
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
		style["--fancy-smoked-menu-x"] = `${l.host.x}px`;
		style["--fancy-smoked-menu-y"] = `${l.host.y}px`;
		style["--fancy-smoked-menu-w"] = `${l.host.width}px`;
		style["--fancy-smoked-menu-h"] = `${l.host.height}px`;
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
	triggerShape = panelShape = neckShape = lensShape = null;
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

// Trigger, neck and panel: three bodies, as in SmokedPopover.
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
				radius: SMOKED_MENU_RADIUS,
				glow: g,
				swell: false,
				press: false,
				layoutFrequency: isOpen ? SMOKED_POPOVER_POUR_FREQUENCY : SMOKED_POPOVER_RETRACT_FREQUENCY,
				layoutDamping: isOpen ? SMOKED_POPOVER_POUR_DAMPING : SMOKED_POPOVER_RETRACT_DAMPING,
			};
			if (!neckShape || !panelShape) {
				const closed = smokedPopoverLayout({
					trigger: { width: l.trigger.width, height: l.trigger.height },
					panel: { width: l.panel.width, height: l.panel.height },
					side: placement.value!.side,
					cross: placement.value!.cross,
					offset,
					open: false,
				});
				neckShape ??= v.addShape(null, { ...neckSpec, rect: closed.neck });
				panelShape ??= v.addShape(null, { ...panelSpec, rect: closed.panelGlass });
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

// The active item: a lens holding a soft light, sliding between rows.
watch(
	[view, layout, activeEl, panelEl, () => glow, lensTick],
	([v, l, el, panel, g]) => {
		if (!v) return;
		const rect =
			l && open.value && el && panel?.contains(el)
				? smokedMenuLensRect(
						{ x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight },
						l.panel
					)
				: null;
		if (!rect || !panel) {
			lensShape?.remove();
			lensShape = null;
			return;
		}
		const spec: GlassShapeSpec = {
			kind: "lens",
			rect,
			radius: SMOKED_MENU_LENS_RADIUS,
			glow: el?.dataset.variant === "destructive" ? SMOKED_MENU_DESTRUCTIVE_HUE : g,
			light: SMOKED_MENU_LENS_LIGHT,
			swell: false,
			press: true,
			layoutFrequency: SMOKED_MENU_LENS_FREQUENCY,
			layoutDamping: SMOKED_MENU_LENS_DAMPING,
		};
		if (lensShape) lensShape.update(spec);
		// On the panel: a press in the menu lights the lens from the press point.
		else lensShape = v.addShape(panel, spec);
	},
	{ flush: "post" }
);

// ---- context ---------------------------------------------------------------

const context: SmokedMenuRootContext = {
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
	get loop() {
		return loop;
	},
	get glow() {
		return glow;
	},
	get backdrop() {
		return backdrop;
	},
	get tone() {
		return tone;
	},
	get focusEdge() {
		return focusEdge;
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
	setActive(el) {
		if (activeEl.value === el) lensTick.value++;
		else activeEl.value = el;
	},
	openWithFocus(edge) {
		focusEdge = edge;
		setOpen(true);
	},
	close(options) {
		setOpen(false, options);
	},
};
SMOKED_MENU_ROOT_KEY.provide(context);
</script>

<template>
	<div
		ref="root"
		v-bind="$attrs"
		:class="cn('fancy-smoked-menu', className)"
		:style="rootStyle"
		:data-state="open ? 'open' : 'closed'"
	>
		<div
			ref="host"
			class="fancy-smoked-menu-host"
			data-glass-host=""
			:data-glass-tone="tone === 'auto' ? undefined : tone"
			:data-side="placement?.side ?? side"
			:data-mounted="mounted ? '' : undefined"
			:data-placed="layout ? '' : undefined"
		>
			<canvas
				ref="canvas"
				class="fancy-smoked-menu-canvas"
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
.fancy-smoked-menu {
	--sg-ink: light-dark(#17171c, #f2f1ec);
}

[data-glass-host][data-glass-tone="night"] {
	color-scheme: dark;
}

[data-glass-host][data-glass-tone="day"] {
	color-scheme: light;
}

/* The root holds the trigger's place in the flow; while the menu is in the
   DOM the host is lifted out of the flow around trigger and panel. It is
   not portalled: it paints in the root's stacking context. */
.fancy-smoked-menu {
	position: relative;
	display: inline-flex;
	vertical-align: middle;
	color: var(--sg-ink);
}

.fancy-smoked-menu-host {
	position: relative;
	display: inline-flex;
	isolation: isolate;
	-webkit-tap-highlight-color: transparent;
}

.fancy-smoked-menu-host[data-mounted] {
	position: absolute;
	left: var(--fancy-smoked-menu-x, 0px);
	top: var(--fancy-smoked-menu-y, 0px);
	width: var(--fancy-smoked-menu-w, auto);
	height: var(--fancy-smoked-menu-h, auto);
	z-index: 40;
}

.fancy-smoked-menu-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

.fancy-smoked-menu-host:not([data-glass="on"]) > .fancy-smoked-menu-canvas {
	visibility: hidden;
}

@media (forced-colors: active) {
	.fancy-smoked-menu-canvas {
		display: none;
	}
}
</style>
