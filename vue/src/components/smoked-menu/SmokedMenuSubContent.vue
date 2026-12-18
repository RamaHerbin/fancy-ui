<script lang="ts">
import type { HTMLAttributes } from "vue";

/** Native `<div>` attributes go to the panel; `role`, `id` and `tabindex` stay the component's. */
export interface SmokedMenuSubContentProps {
	/** Additional CSS classes on the panel. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { computed, nextTick, shallowRef, useAttrs, useTemplateRef, watch } from "vue";
import { cn } from "../../utils.js";
import { useDismissable } from "../../internals/use-dismissable.js";
import { useMenuFocus } from "../../internals/menu.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	attachGlass,
	type GlassShape,
	type GlassShapeSpec,
	type GlassView,
} from "../../internals/glass/glass-engine.js";
import type { SmokedPopoverSize } from "../smoked-popover/smoked-popover-core.js";
import { createOpenSubs, handleMenuKey, isRtl, ownsKey } from "./menu-keys.js";
import {
	SMOKED_MENU_DESTRUCTIVE_HUE,
	SMOKED_MENU_LENS_DAMPING,
	SMOKED_MENU_LENS_FREQUENCY,
	SMOKED_MENU_LENS_LIGHT,
	SMOKED_MENU_LENS_RADIUS,
	SMOKED_MENU_RADIUS,
	SMOKED_MENU_SUB_DAMPING,
	SMOKED_MENU_SUB_FREQUENCY,
	smokedMenuLensRect,
	smokedMenuSubGlass,
	smokedMenuSubPlace,
	type SmokedMenuSubPlacement,
} from "./smoked-menu-core.js";
import { SMOKED_MENU_LEVEL_KEY, SMOKED_MENU_SUB_KEY, type SmokedMenuLevel } from "./types.js";

defineOptions({ name: "SmokedMenuSubContent", inheritAttrs: false });

const { class: className = "" } = defineProps<SmokedMenuSubContentProps>();

defineSlots<{
	/** Items, labels, separators, groups and nested submenus. */
	default?: () => unknown;
}>();

const attrs = useAttrs();
const parent = SMOKED_MENU_LEVEL_KEY.useRequired();
const sub = SMOKED_MENU_SUB_KEY.useRequired();

const reduced = useReducedMotion();

const panelRef = useTemplateRef<HTMLDivElement>("panel");
const hostRef = useTemplateRef<HTMLDivElement>("host");
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas");
defineExpose({ ref: panelRef });

const focus = useMenuFocus();
const subs = createOpenSubs();

const activeEl = shallowRef<HTMLElement | null>(null);
const lensTick = shallowRef(0);

const level: SmokedMenuLevel = {
	get focus() {
		return focus;
	},
	get live() {
		return sub.live;
	},
	get glow() {
		return parent.glow;
	},
	get backdrop() {
		return parent.backdrop;
	},
	get tone() {
		return parent.tone;
	},
	get panel() {
		return panelRef.value;
	},
	closeAll(options) {
		parent.closeAll(options);
	},
	setActive(el) {
		if (activeEl.value === el) lensTick.value++;
		else activeEl.value = el;
	},
	...subs,
};
SMOKED_MENU_LEVEL_KEY.provide(level);

// ---- placement ---------------------------------------------------------------

const size = shallowRef<SmokedPopoverSize | null>(null);
const placement = shallowRef<SmokedMenuSubPlacement | null>(null);

watch(
	[panelRef, () => sub.mounted],
	([el, isMounted], _prev, onCleanup) => {
		if (!el || !isMounted) return;
		const read = () => {
			const next = { width: el.offsetWidth, height: el.offsetHeight };
			const prev = size.value;
			if (!prev || prev.width !== next.width || prev.height !== next.height) size.value = next;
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
	[size, () => sub.triggerEl, () => parent.panel],
	([s, row, panel]) => {
		if (!s || !row || !panel) return;
		const pr = panel.getBoundingClientRect();
		const rr = row.getBoundingClientRect();
		const win = panel.ownerDocument.defaultView;
		const next = smokedMenuSubPlace({
			panel: { x: pr.left, y: pr.top, width: panel.offsetWidth, height: panel.offsetHeight },
			row: { x: rr.left, y: rr.top, width: rr.width, height: rr.height },
			rowTop: row.offsetTop,
			size: s,
			rtl: isRtl(panel),
			viewport: win
				? { width: win.innerWidth, height: win.innerHeight }
				: { width: Infinity, height: Infinity },
		});
		placement.value = next;
		sub.setSide(next.side);
	},
	{ flush: "post", immediate: true }
);

// Focus moves in when the submenu was opened by a key or a click, once per request.
watch(
	[() => sub.focusRequest, panelRef],
	async ([request, el]) => {
		if (request > 0 && sub.open && el) {
			await nextTick();
			await nextTick();
			if (sub.open && sub.takeFocusRequest()) focus.moveToEdge("first");
		}
	},
	{ flush: "post", immediate: true }
);

const frameStyle = computed(() => {
	const p = placement.value;
	return p
		? `--fancy-smoked-menu-sub-x:${p.box.x}px;--fancy-smoked-menu-sub-y:${p.box.y}px;--fancy-smoked-menu-sub-w:${p.box.width}px;--fancy-smoked-menu-sub-h:${p.box.height}px`
		: undefined;
});

// ---- glass -----------------------------------------------------------------

const view = shallowRef<GlassView | null>(null);
let panelShape: GlassShape | null = null;
let lensShape: GlassShape | null = null;

watch(
	[hostRef, canvasRef],
	([h, c], _prev, onCleanup) => {
		if (!h || !c) return;
		const v = attachGlass({
			host: h,
			canvas: c,
			tone: parent.tone,
			backdrop: parent.backdrop,
			reducedMotion: reduced.value,
		});
		if (!v) return;
		view.value = v;
		onCleanup(() => {
			view.value = null;
			panelShape = lensShape = null;
			v.detach();
		});
	},
	{ flush: "post", immediate: true }
);

watch(
	[view, () => parent.tone, () => parent.backdrop, reduced],
	([v, tone, backdrop, isReduced]) => {
		v?.update({ tone, backdrop, reducedMotion: isReduced });
	},
	{ flush: "post" }
);

// The panel pours out of the row that opened it and draws back into it.
watch(
	[view, placement, () => sub.open, () => sub.triggerEl],
	([v, p, isOpen, row]) => {
		if (!v || !p || !row) return;
		const glass = (open: boolean) =>
			smokedMenuSubGlass({
				side: p.side,
				size: p.box,
				rowMiddle: row.offsetTop + row.offsetHeight / 2 - p.box.y,
				rowHeight: row.offsetHeight,
				open,
			});
		const spec: GlassShapeSpec = {
			kind: "body",
			rect: glass(isOpen),
			radius: SMOKED_MENU_RADIUS,
			swell: false,
			press: false,
			layoutFrequency: SMOKED_MENU_SUB_FREQUENCY,
			layoutDamping: SMOKED_MENU_SUB_DAMPING,
		};
		if (!panelShape) panelShape = v.addShape(null, { ...spec, rect: glass(false) });
		panelShape.update(spec);
	},
	{ flush: "post" }
);

watch(
	[view, activeEl, () => sub.open, panelRef, () => parent.glow, lensTick, placement],
	([v, el, isOpen, panel, glow]) => {
		if (!v) return;
		const rect =
			isOpen && el && panel?.contains(el)
				? smokedMenuLensRect(
						{ x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight },
						{ x: 0, y: 0 }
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
			glow: el?.dataset.variant === "destructive" ? SMOKED_MENU_DESTRUCTIVE_HUE : glow,
			light: SMOKED_MENU_LENS_LIGHT,
			swell: false,
			press: true,
			layoutFrequency: SMOKED_MENU_LENS_FREQUENCY,
			layoutDamping: SMOKED_MENU_LENS_DAMPING,
		};
		if (lensShape) lensShape.update(spec);
		else lensShape = v.addShape(panel, spec);
	},
	{ flush: "post" }
);

// ---- keys and pointer ------------------------------------------------------

function handleKeydown(event: KeyboardEvent): void {
	if (!ownsKey(event, panelRef.value)) return;
	// The key back toward the parent closes this level: Left, or Right in RTL.
	if (event.key === (isRtl(panelRef.value) ? "ArrowRight" : "ArrowLeft")) {
		event.preventDefault();
		sub.closeSub(true);
	} else {
		handleMenuKey(event, focus, {
			onTab: () => parent.closeAll({ returnFocus: false }),
		});
	}
}

useDismissable(panelRef, () => ({
	onDismiss: () => sub.closeSub(true),
	exclude: () => [sub.triggerEl],
	active: () => sub.live,
}));
</script>

<template>
	<div v-if="sub.mounted" class="fancy-smoked-menu-sub-frame" :style="frameStyle">
		<div
			ref="host"
			class="fancy-smoked-menu-sub-host"
			data-glass-host=""
			:data-glass-tone="parent.tone === 'auto' ? undefined : parent.tone"
			:data-side="sub.side"
			:data-placed="placement ? '' : undefined"
		>
			<canvas
				ref="canvas"
				class="fancy-smoked-menu-sub-canvas"
				aria-hidden="true"
				data-glass-canvas=""
			></canvas>
			<div
				ref="panel"
				@keydown="handleKeydown"
				@mouseenter="sub.keepOpen()"
				@mouseleave="sub.scheduleClose()"
				v-bind="attrs"
				:id="sub.contentId"
				role="menu"
				:aria-labelledby="sub.triggerId"
				aria-orientation="vertical"
				tabindex="-1"
				:class="
					cn('fancy-smoked-menu-panel w-max max-w-[calc(100vw-32px)] min-w-[10rem]', className)
				"
				:data-state="sub.open ? 'open' : 'closing'"
				:data-side="sub.side"
				:data-placed="placement ? '' : undefined"
				:inert="!sub.open ? true : undefined"
			>
				<slot />
			</div>
		</div>
	</div>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-menu-sub-frame {
	--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
	--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
	--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
	--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
	--sg-surface-90: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.9));
}

[data-glass-host][data-glass-tone="night"] {
	color-scheme: dark;
}

[data-glass-host][data-glass-tone="day"] {
	color-scheme: light;
}

/* Carries the placement variables; takes no box of its own. */
.fancy-smoked-menu-sub-frame {
	display: contents;
}

/* A submenu is its own glass view, placed beside its parent panel and
   inside it in the DOM (never portalled), above the parent's rows. */
.fancy-smoked-menu-sub-host {
	position: absolute;
	left: var(--fancy-smoked-menu-sub-x, 0px);
	top: var(--fancy-smoked-menu-sub-y, 0px);
	width: var(--fancy-smoked-menu-sub-w, auto);
	height: var(--fancy-smoked-menu-sub-h, auto);
	isolation: isolate;
	z-index: 1;
}

.fancy-smoked-menu-sub-canvas {
	position: absolute;
	inset: -24px;
	width: calc(100% + 48px);
	height: calc(100% + 48px);
	z-index: -1;
	pointer-events: none;
}

.fancy-smoked-menu-sub-host:not([data-glass="on"]) > .fancy-smoked-menu-sub-canvas {
	visibility: hidden;
}

.fancy-smoked-menu-sub-host:not([data-glass="on"]) > .fancy-smoked-menu-panel {
	background: linear-gradient(180deg, var(--sg-sheen-06), transparent 45%), var(--sg-surface-90);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-16),
		inset 0 0 0 1px var(--sg-edge-14),
		0 12px 28px -10px var(--sg-shadow-50);
	-webkit-backdrop-filter: blur(14px) saturate(140%);
	backdrop-filter: blur(14px) saturate(140%);
}

@media (forced-colors: active) {
	.fancy-smoked-menu-sub-canvas {
		display: none;
	}
}
</style>
