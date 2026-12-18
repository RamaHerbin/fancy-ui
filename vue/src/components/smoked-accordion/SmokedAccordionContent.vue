<script lang="ts">
import type { HTMLAttributes } from "vue";

export interface SmokedAccordionContentProps {
	/** Additional CSS classes, on the inner body (so its padding hides with the region). */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { computed, onMounted, useTemplateRef, watch } from "vue";
import { cn } from "../../utils.js";
import { SMOKED_ACCORDION_ITEM_KEY } from "./types.js";

defineOptions({ name: "SmokedAccordionContent", inheritAttrs: false });

const { class: className = "" } = defineProps<SmokedAccordionContentProps>();

defineSlots<{ default?: () => unknown }>();

const el = useTemplateRef<HTMLDivElement>("el");
defineExpose({ ref: el });

const item = SMOKED_ACCORDION_ITEM_KEY.useOptional();
const open = computed(() => item?.open ?? false);

// Find in page reaches text in a closed item: open it.
function handleBeforeMatch() {
	if (!open.value) item?.toggle();
}

// The server renders a bare `hidden` (Vue writes boolean attributes without
// their value); the browser needs `until-found` for find in page to reach the
// text. Set it once mounted, and keep it in step through `:hidden.attr` below.
onMounted(() => {
	if (!open.value) el.value?.setAttribute("hidden", "until-found");
});
watch(open, (isOpen) => {
	if (!isOpen) el.value?.setAttribute("hidden", "until-found");
});
</script>

<!-- Closed content stays in the DOM, hidden until found, so the trigger's
     aria-controls always points at an element and find in page can open it.
     Only an open panel is a named region: a closed one would list as an empty
     landmark. -->
<template>
	<div
		ref="el"
		v-bind="$attrs"
		:id="item?.contentId"
		:role="open ? 'region' : undefined"
		:aria-labelledby="open ? item?.triggerId : undefined"
		:hidden.attr="open ? undefined : 'until-found'"
		class="fancy-smoked-accordion-content"
		:data-state="open ? 'open' : 'closed'"
		@beforematch="handleBeforeMatch"
	>
		<div
			:class="
				cn(
					'fancy-smoked-accordion-body px-5 pb-5 text-sm leading-relaxed text-[color:var(--sg-ink-72)]',
					className
				)
			"
		>
			<slot />
		</div>
	</div>
</template>

<style scoped>
/* Body text as light-dark(day, night), on the glass host's colour scheme. */
.fancy-smoked-accordion-content {
	--sg-ink-72: light-dark(rgb(23 23 28 / 0.84), rgb(242 241 236 / 0.72));
}

/* The text arrives once its tile has room: a short rise and fade, after a
   beat, while the glass grows around it. */
@media (prefers-reduced-motion: no-preference) {
	.fancy-smoked-accordion-content[data-state="open"] .fancy-smoked-accordion-body {
		animation: fancy-smoked-accordion-in var(--ft-duration-base, 300ms)
			var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) var(--ft-duration-micro, 80ms) both;
	}
}

@keyframes fancy-smoked-accordion-in {
	from {
		opacity: 0;
		transform: translate3d(0, -4px, 0);
	}
}

@media (forced-colors: active) {
	.fancy-smoked-accordion-body {
		color: CanvasText;
	}
}
</style>
