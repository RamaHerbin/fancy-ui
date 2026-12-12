<script lang="ts">
import type { HTMLAttributes } from "vue";

export interface SmokedAccordionItemProps {
	/** This item's value: what the accordion's `value` holds while it is open. */
	value: string;
	/** Disables this item. Its trigger is skipped by the arrow keys. */
	disabled?: boolean;
	/** Additional CSS classes. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from "vue";
import { cn } from "../../utils.js";
import {
	SMOKED_ACCORDION_ITEM_KEY,
	SMOKED_ACCORDION_KEY,
	type SmokedAccordionItemContext,
} from "./types.js";

defineOptions({ name: "SmokedAccordionItem", inheritAttrs: false });

const { value, disabled = false, class: className = "" } = defineProps<SmokedAccordionItemProps>();

defineSlots<{ default?: () => unknown }>();

const el = useTemplateRef<HTMLDivElement>("el");
defineExpose({ ref: el });

const root = SMOKED_ACCORDION_KEY.useOptional();

const open = computed(() => root?.isOpen(value) ?? false);
const isDisabled = computed(() => (root?.disabled ?? false) || disabled);
const overflow = computed(() => !root || root.isOverflow(el.value));

let leave: (() => void) | null = null;
onMounted(() => {
	if (root && el.value) leave = root.register(el.value, () => isDisabled.value);
});
onBeforeUnmount(() => {
	leave?.();
	leave = null;
});

const item: SmokedAccordionItemContext = {
	get value() {
		return value;
	},
	get open() {
		return open.value;
	},
	get disabled() {
		return isDisabled.value;
	},
	get locked() {
		return root?.isLocked(value) ?? false;
	},
	get triggerId() {
		return root?.triggerId(value) ?? `smoked-accordion-trigger-${value}`;
	},
	get contentId() {
		return root?.contentId(value) ?? `smoked-accordion-content-${value}`;
	},
	toggle() {
		if (!isDisabled.value) root?.toggle(value);
	},
};
SMOKED_ACCORDION_ITEM_KEY.provide(item);
</script>

<template>
	<div
		ref="el"
		v-bind="$attrs"
		:class="cn('fancy-smoked-accordion-item relative', className)"
		data-smoked-accordion-item=""
		:data-state="open ? 'open' : 'closed'"
		:data-disabled="isDisabled ? '' : undefined"
		:data-glass-overflow="overflow ? '' : undefined"
	>
		<slot />
	</div>
</template>
