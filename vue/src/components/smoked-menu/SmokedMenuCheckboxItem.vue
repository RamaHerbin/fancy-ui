<script lang="ts">
import type { HTMLAttributes } from "vue";

/** Native `<button>` attributes and listeners go to the row. */
export interface SmokedMenuCheckboxItemProps {
	/** Whether the item is checked. Two-way through `v-model:checked`. */
	checked?: boolean;
	/** Called with the new value when the item is toggled. */
	onCheckedChange?: (checked: boolean) => void;
	/** Skipped by the keys and typeahead, inert to the pointer. */
	disabled?: boolean;
	/** Shortcut text shown at the end of the row. Display only. */
	shortcut?: string;
	/** Whether toggling closes the whole menu. Off by default: several can be set in one visit. */
	closeOnSelect?: boolean;
	/** Additional CSS classes on the row. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { useAttrs } from "vue";
import ItemShell from "./SmokedMenuItemShell.vue";

defineOptions({ name: "SmokedMenuCheckboxItem", inheritAttrs: false });

const {
	onCheckedChange,
	disabled = false,
	shortcut,
	closeOnSelect = false,
	class: className = "",
} = defineProps<SmokedMenuCheckboxItemProps>();

const checked = defineModel<boolean>("checked", { default: false });

defineSlots<{
	/** The item's label. */
	default?: () => unknown;
}>();

const attrs = useAttrs();

function toggle(): void {
	// Under v-model the local value only follows the parent on its next render, so the
	// callback gets the value computed here, not a read back of the model.
	const next = !checked.value;
	checked.value = next;
	onCheckedChange?.(next);
}
</script>

<template>
	<ItemShell
		v-bind="attrs"
		role="menuitemcheckbox"
		indicator="check"
		:checked="checked"
		:disabled="disabled"
		:shortcut="shortcut"
		:close-on-select="closeOnSelect"
		:class="className"
		:onActivate="toggle"
	>
		<slot />
	</ItemShell>
</template>
