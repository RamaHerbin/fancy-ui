<script lang="ts">
import type { HTMLAttributes } from "vue";

/** Native `<button>` attributes and listeners go to the row. */
export interface SmokedMenuRadioItemProps {
	/** The value the group takes when this item is chosen. */
	value: string;
	/** Skipped by the keys and typeahead, inert to the pointer. */
	disabled?: boolean;
	/** Shortcut text shown at the end of the row. Display only. */
	shortcut?: string;
	/** Whether choosing closes the whole menu. Off by default. */
	closeOnSelect?: boolean;
	/** Additional CSS classes on the row. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { useAttrs } from "vue";
import ItemShell from "./SmokedMenuItemShell.vue";
import { SMOKED_MENU_RADIO_KEY } from "./types.js";

defineOptions({ name: "SmokedMenuRadioItem", inheritAttrs: false });

const {
	value,
	disabled = false,
	shortcut,
	closeOnSelect = false,
	class: className = "",
} = defineProps<SmokedMenuRadioItemProps>();

defineSlots<{
	/** The item's label. */
	default?: () => unknown;
}>();

const attrs = useAttrs();
const group = SMOKED_MENU_RADIO_KEY.useOptional();
</script>

<template>
	<ItemShell
		v-bind="attrs"
		role="menuitemradio"
		indicator="dot"
		:checked="group?.value === value"
		:disabled="disabled"
		:shortcut="shortcut"
		:close-on-select="closeOnSelect"
		:class="className"
		:onActivate="() => group?.select(value)"
	>
		<slot />
	</ItemShell>
</template>
