<script lang="ts">
import type { HTMLAttributes } from "vue";

/** Native `<button>` attributes and listeners go to the row; `role`, `tabindex` and `disabled` stay the component's. */
export interface SmokedMenuItemProps {
	/** Called when the item is chosen, by a click or by Enter / Space. */
	onSelect?: () => void;
	/** Skipped by the keys and typeahead, inert to the pointer. */
	disabled?: boolean;
	/** `"destructive"` draws the row in rose, and lights the lens rose under it. */
	variant?: "default" | "destructive";
	/** Shortcut text shown at the end of the row. Display only: no key is bound. */
	shortcut?: string;
	/** Whether choosing the item closes the whole menu. */
	closeOnSelect?: boolean;
	/** Additional CSS classes on the row. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { useAttrs } from "vue";
import ItemShell from "./SmokedMenuItemShell.vue";

defineOptions({ name: "SmokedMenuItem", inheritAttrs: false });

const {
	onSelect,
	disabled = false,
	variant = "default",
	shortcut,
	closeOnSelect = true,
	class: className = "",
} = defineProps<SmokedMenuItemProps>();

defineSlots<{
	/** The item's label. */
	default?: () => unknown;
	/** Leading icon. */
	icon?: () => unknown;
}>();

const attrs = useAttrs();
</script>

<template>
	<ItemShell
		v-bind="attrs"
		role="menuitem"
		:disabled="disabled"
		:variant="variant"
		:shortcut="shortcut"
		:close-on-select="closeOnSelect"
		:class="className"
		:onActivate="() => onSelect?.()"
	>
		<template v-if="$slots.icon" #icon><slot name="icon" /></template>
		<slot />
	</ItemShell>
</template>
