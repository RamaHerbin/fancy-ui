<script lang="ts">
import type { HTMLAttributes } from "vue";

export interface SmokedAccordionTriggerProps {
	/** Additional CSS classes, on the button. */
	class?: HTMLAttributes["class"];
	/** Called before the component's own handling; `preventDefault()` keeps the item as it is. */
	onClick?: ((event: MouseEvent) => void) | ((event: MouseEvent) => void)[];
	/** Called after the component's own handling. */
	onKeydown?: ((event: KeyboardEvent) => void) | ((event: KeyboardEvent) => void)[];
}
</script>

<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from "vue";
import { callListener } from "../../internals/call-listener.js";
import { cn } from "../../utils.js";
import { SMOKED_ACCORDION_ITEM_KEY, SMOKED_ACCORDION_KEY } from "./types.js";

defineOptions({ name: "SmokedAccordionTrigger", inheritAttrs: false });

const { class: className = "", onClick, onKeydown } = defineProps<SmokedAccordionTriggerProps>();

defineSlots<{ default?: () => unknown }>();

const attrs = useAttrs();

const el = useTemplateRef<HTMLButtonElement>("el");
defineExpose({ ref: el });

const root = SMOKED_ACCORDION_KEY.useOptional();
const item = SMOKED_ACCORDION_ITEM_KEY.useOptional();

const open = computed(() => item?.open ?? false);
const disabled = computed(() => item?.disabled ?? false);
// The open item of a single accordion that may not collapse stays focusable
// and says so, rather than turning disabled.
const locked = computed(() => item?.locked ?? false);

function handleClick(event: MouseEvent) {
	callListener(onClick, event);
	if (!event.defaultPrevented) item?.toggle();
}

function handleKeydown(event: KeyboardEvent) {
	if (disabled.value) return;
	if (root?.navigate(event.currentTarget as HTMLElement, event.key)) event.preventDefault();
	callListener(onKeydown, event);
}

// Consumer attributes first, then the ones the trigger manages. A plain
// function: the `useAttrs()` proxy only tracks on a property GET.
function buttonAttrs(): Record<string, unknown> {
	const { id: _id, type: _type, disabled: _disabled, ...rest } = attrs;
	return {
		...rest,
		type: "button",
		id: item?.triggerId,
		"aria-expanded": open.value,
		"aria-controls": item?.contentId,
		"aria-disabled": locked.value ? "true" : attrs["aria-disabled"],
		disabled: disabled.value,
		"data-smoked-accordion-trigger": "",
		"data-state": open.value ? "open" : "closed",
	};
}
</script>

<template>
	<div
		role="heading"
		:aria-level="root?.headingLevel ?? 3"
		class="fancy-smoked-accordion-heading m-0 flex"
	>
		<button
			ref="el"
			v-bind="buttonAttrs()"
			:class="
				cn(
					'fancy-smoked-accordion-trigger relative flex min-h-14 flex-1 cursor-pointer items-center justify-between gap-4 px-5 py-4 text-start text-[15px] font-medium tracking-tight select-none',
					className
				)
			"
			@click="handleClick"
			@keydown="handleKeydown"
		>
			<span class="min-w-0 flex-1"><slot /></span>
			<svg
				class="fancy-smoked-accordion-chevron size-4 shrink-0"
				viewBox="0 0 16 16"
				fill="none"
				stroke="currentColor"
				stroke-width="1.5"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
				focusable="false"
			>
				<path d="m4 6 4 4 4-4" />
			</svg>
		</button>
	</div>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-accordion-trigger {
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-ink-62: light-dark(rgb(23 23 28 / 0.76), rgb(242 241 236 / 0.62));
	--sg-line-06: light-dark(rgb(23 23 28 / 0.06), rgb(242 241 236 / 0.06));
	--sg-ring: light-dark(#17171c, #f2f1ec);
}

.fancy-smoked-accordion-trigger {
	color: inherit;
	border: 0;
	background: transparent;
	border-radius: inherit;
	-webkit-tap-highlight-color: transparent;
	touch-action: manipulation;
}

.fancy-smoked-accordion-heading {
	border-radius: inherit;
}

.fancy-smoked-accordion-trigger:disabled {
	cursor: default;
	opacity: 0.4;
}

/* A wash inset from the edges marks the trigger under the pointer: the
   slab does not swell, so this is what says which item you are on. */
.fancy-smoked-accordion-trigger::after {
	content: "";
	position: absolute;
	inset: 5px;
	border-radius: 13px;
	background: var(--sg-line-06);
	opacity: 0;
	transition: opacity var(--ft-duration-fast, 150ms)
		var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
	pointer-events: none;
}

@media (hover: hover) and (pointer: fine) {
	.fancy-smoked-accordion-trigger:hover:not(:disabled)::after {
		opacity: 1;
	}
}

.fancy-smoked-accordion-chevron {
	color: var(--sg-ink-62);
	transition:
		transform var(--ft-duration-base, 300ms) var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)),
		color var(--ft-duration-fast, 150ms) var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
}

.fancy-smoked-accordion-trigger[data-state="open"] .fancy-smoked-accordion-chevron {
	transform: rotate(180deg);
	color: var(--sg-ink);
}

@media (hover: hover) and (pointer: fine) {
	.fancy-smoked-accordion-trigger:hover:not(:disabled) .fancy-smoked-accordion-chevron {
		color: var(--sg-ink);
	}
}

/* The ring sits inside the tile, where it is always over dark glass. */
.fancy-smoked-accordion-trigger:focus-visible {
	outline: 2px solid var(--sg-ring);
	outline-offset: -5px;
}

@media (prefers-reduced-motion: reduce) {
	.fancy-smoked-accordion-chevron {
		transition: none;
	}
}

@media (forced-colors: active) {
	.fancy-smoked-accordion-trigger {
		color: ButtonText;
	}

	.fancy-smoked-accordion-chevron,
	.fancy-smoked-accordion-trigger[data-state="open"] .fancy-smoked-accordion-chevron {
		color: ButtonText;
	}

	.fancy-smoked-accordion-trigger:focus-visible {
		outline-color: Highlight;
	}
}
</style>
