<script lang="ts">
import type { HTMLAttributes } from "vue";

/** Native `<div>` attributes go to the panel; `role`, `id` and `tabindex` stay the component's. */
export interface SmokedMenuContentProps {
	/** Accessible name of the menu. Without it the menu is named by the trigger. */
	label?: string;
	/** Additional CSS classes on the panel (set a width here). */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, useAttrs, useTemplateRef, watch } from "vue";
import { cn } from "../../utils.js";
import { useDismissable } from "../../internals/use-dismissable.js";
import { useMenuFocus } from "../../internals/menu.js";
import { createOpenSubs, handleMenuKey, ownsKey } from "./menu-keys.js";
import { SMOKED_MENU_LEVEL_KEY, SMOKED_MENU_ROOT_KEY, type SmokedMenuLevel } from "./types.js";

defineOptions({ name: "SmokedMenuContent", inheritAttrs: false });

const { label, class: className = "" } = defineProps<SmokedMenuContentProps>();

defineSlots<{ default?: () => unknown }>();

const attrs = useAttrs();
const root = SMOKED_MENU_ROOT_KEY.useRequired();

const panelRef = useTemplateRef<HTMLDivElement>("panel");
defineExpose({ ref: panelRef });

watch(panelRef, (el) => root.setPanel(el), { flush: "post", immediate: true });
onBeforeUnmount(() => root.setPanel(null));

const focus = useMenuFocus({
	get loop() {
		return root.loop;
	},
});

const subs = createOpenSubs();

const level: SmokedMenuLevel = {
	get focus() {
		return focus;
	},
	get live() {
		return root.open;
	},
	get glow() {
		return root.glow;
	},
	get backdrop() {
		return root.backdrop;
	},
	get tone() {
		return root.tone;
	},
	get panel() {
		return panelRef.value;
	},
	closeAll(options) {
		root.close(options);
	},
	setActive(el) {
		root.setActive(el);
	},
	...subs,
};
SMOKED_MENU_LEVEL_KEY.provide(level);

// Focus the first (or last) item once the items have registered. A menu
// reopened while it still retracts is the same panel: focus moves in again.
watch(
	[() => root.open, panelRef],
	async ([isOpen, el]) => {
		if (!isOpen || !el) return;
		const edge = root.focusEdge;
		// Items register from a post-flush watcher, one tick after they mount.
		await nextTick();
		await nextTick();
		if (root.open) focus.moveToEdge(edge);
	},
	{ flush: "post", immediate: true }
);

function handleKeydown(event: KeyboardEvent): void {
	if (ownsKey(event, panelRef.value)) {
		handleMenuKey(event, focus, { onTab: () => root.close({ returnFocus: false }) });
	}
}

useDismissable(panelRef, () => ({
	onDismiss: () => root.close(),
	exclude: () => [root.triggerEl],
	active: () => root.open,
	keepFocus: true,
}));
</script>

<template>
	<div
		v-if="root.mounted"
		ref="panel"
		@keydown="handleKeydown"
		v-bind="attrs"
		:id="root.contentId"
		role="menu"
		:aria-label="label"
		:aria-labelledby="label ? undefined : root.triggerId"
		aria-orientation="vertical"
		tabindex="-1"
		:class="cn('fancy-smoked-menu-panel w-max max-w-[calc(100vw-32px)] min-w-[12rem]', className)"
		:data-state="root.open ? 'open' : 'closing'"
		:data-side="root.side"
		:data-placed="root.panelBox ? '' : undefined"
		:inert="!root.open ? true : undefined"
		:style="{
			left: root.panelBox ? `${root.panelBox.x}px` : undefined,
			top: root.panelBox ? `${root.panelBox.y}px` : undefined,
		}"
	>
		<slot />
	</div>
</template>

<!-- Unscoped on purpose: shared by the root panel and every submenu panel. -->
<style>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-menu-panel {
	--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
	--sg-edge-top-16: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.16));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
	--sg-sheen-06: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.06));
	--sg-surface-88: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.88));
}

.fancy-smoked-menu-panel {
	position: absolute;
	top: 0;
	left: 0;
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	gap: 1px;
	padding: 6px;
	border-radius: 16px;
	color: var(--sg-ink);
	font-size: 0.8125rem;
	line-height: 1.25;
	outline: none;
	opacity: 0;
}

.fancy-smoked-menu-panel[data-placed][data-state="open"] {
	opacity: 1;
}

@media (prefers-reduced-motion: no-preference) {
	.fancy-smoked-menu-panel {
		transition: opacity var(--ft-duration-fast, 150ms)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
	}

	/* Items arrive just behind the glass that pours under them. */
	.fancy-smoked-menu-panel[data-placed][data-state="open"] {
		animation: fancy-smoked-menu-in var(--ft-duration-base, 300ms)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) var(--ft-duration-micro, 80ms) both;
	}

	.fancy-smoked-menu-panel[data-side="top"] {
		--fancy-smoked-menu-from: 0 6px;
	}

	.fancy-smoked-menu-panel[data-side="left"] {
		--fancy-smoked-menu-from: 6px 0;
	}

	.fancy-smoked-menu-panel[data-side="right"] {
		--fancy-smoked-menu-from: -6px 0;
	}
}

@keyframes fancy-smoked-menu-in {
	from {
		opacity: 0;
		translate: var(--fancy-smoked-menu-from, 0 -6px);
	}
}

/* CSS glass: on the server, before the first frame, and without WebGL2. */
.fancy-smoked-menu-host:not([data-glass="on"]) > .fancy-smoked-menu-panel {
	background: linear-gradient(180deg, var(--sg-sheen-06), transparent 45%), var(--sg-surface-88);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-16),
		inset 0 0 0 1px var(--sg-edge-14),
		0 12px 28px -10px var(--sg-shadow-50);
	-webkit-backdrop-filter: blur(14px) saturate(140%);
	backdrop-filter: blur(14px) saturate(140%);
}

@media (forced-colors: active) {
	.fancy-smoked-menu-panel,
	.fancy-smoked-menu-host:not([data-glass="on"]) > .fancy-smoked-menu-panel {
		background: Canvas;
		color: CanvasText;
		border: 1px solid CanvasText;
		box-shadow: none;
		backdrop-filter: none;
	}
}
</style>
