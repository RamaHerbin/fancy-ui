<script lang="ts">
import type { HTMLAttributes } from "vue";

/** Native `<button>` attributes and listeners go to the row; its ARIA, `id` and `role` stay the component's. */
export interface SmokedMenuSubTriggerProps {
	/** Skipped by the keys and typeahead; the submenu cannot open. */
	disabled?: boolean;
	/** Additional CSS classes on the row. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { onBeforeUnmount, shallowRef, useAttrs, useTemplateRef, watch } from "vue";
import ItemShell from "./SmokedMenuItemShell.vue";
import { isRtl } from "./menu-keys.js";
import { SMOKED_MENU_OPEN_INTENT_MS } from "./smoked-menu-core.js";
import { SMOKED_MENU_SUB_KEY } from "./types.js";

defineOptions({ name: "SmokedMenuSubTrigger", inheritAttrs: false });

const { disabled = false, class: className = "" } = defineProps<SmokedMenuSubTriggerProps>();

defineSlots<{
	/** The row's label. */
	default?: () => unknown;
	/** Leading icon. */
	icon?: () => unknown;
}>();

const attrs = useAttrs();
const sub = SMOKED_MENU_SUB_KEY.useRequired();

const shell = useTemplateRef<InstanceType<typeof ItemShell>>("shell");
const rowEl = shallowRef<HTMLButtonElement | null>(null);
defineExpose({ ref: rowEl });
let intent: ReturnType<typeof setTimeout> | undefined;

watch(
	() => (shell.value?.ref as HTMLButtonElement | null | undefined) ?? null,
	(el) => {
		rowEl.value = el;
		sub.setTrigger(el);
	},
	{ flush: "post", immediate: true }
);
onBeforeUnmount(() => {
	clearTimeout(intent);
	sub.setTrigger(null);
});

function handleEnter(): void {
	if (disabled) return;
	sub.keepOpen();
	clearTimeout(intent);
	intent = setTimeout(() => sub.openSub(false), SMOKED_MENU_OPEN_INTENT_MS);
}

function handleLeave(): void {
	clearTimeout(intent);
	if (sub.open) sub.scheduleClose();
}

// The key toward the submenu opens it: Right, or Left in a right-to-left menu.
function handleKeydown(event: KeyboardEvent): void {
	if (!disabled && event.key === (isRtl(rowEl.value) ? "ArrowLeft" : "ArrowRight")) {
		event.preventDefault();
		sub.openSub(true);
	}
}
</script>

<template>
	<ItemShell
		ref="shell"
		@mouseenter="handleEnter"
		@mouseleave="handleLeave"
		@keydown="handleKeydown"
		v-bind="attrs"
		:id="sub.triggerId"
		role="menuitem"
		:disabled="disabled"
		:close-on-select="false"
		:class="className"
		aria-haspopup="menu"
		:aria-expanded="sub.open"
		:aria-controls="sub.mounted ? sub.contentId : undefined"
		:data-open="sub.open ? '' : undefined"
		:onActivate="() => sub.openSub(true)"
	>
		<template v-if="$slots.icon" #icon><slot name="icon" /></template>
		<slot />
		<template #trailing>
			<svg
				class="fancy-smoked-menu-caret"
				:data-side="sub.mounted ? sub.side : undefined"
				viewBox="0 0 16 16"
				fill="none"
				stroke="currentColor"
				stroke-width="1.6"
				aria-hidden="true"
			>
				<path d="M6 3.5 10.5 8 6 12.5" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		</template>
	</ItemShell>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-menu-caret {
	--sg-ink-50: light-dark(rgb(23 23 28 / 0.68), rgb(242 241 236 / 0.5));
}

.fancy-smoked-menu-caret {
	flex: none;
	width: 14px;
	height: 14px;
	margin-inline-start: 12px;
	color: var(--sg-ink-50);
}

/* Points where the submenu opens: toward the reading end until it has
   been placed, then toward the side it was placed on. */
.fancy-smoked-menu-caret[data-side="left"],
.fancy-smoked-menu-caret:not([data-side]):dir(rtl) {
	transform: scaleX(-1);
}
</style>
