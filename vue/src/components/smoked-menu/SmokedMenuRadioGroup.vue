<script lang="ts">
import type { HTMLAttributes } from "vue";

export interface SmokedMenuRadioGroupProps {
	/** Value of the checked radio item. Two-way through `v-model:value`. */
	value?: string;
	/** Called with the value of the radio item chosen. */
	onValueChange?: (value: string) => void;
	/** Accessible name of the group (pair it with a visible SmokedMenuLabel). */
	label?: string;
	/** Additional CSS classes. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { cn } from "../../utils.js";
import { SMOKED_MENU_RADIO_KEY, type SmokedMenuRadioContext } from "./types.js";

defineOptions({ name: "SmokedMenuRadioGroup", inheritAttrs: false });

const { onValueChange, label, class: className = "" } = defineProps<SmokedMenuRadioGroupProps>();

const value = defineModel<string | undefined>("value", { default: undefined });

defineSlots<{ default?: () => unknown }>();

const context: SmokedMenuRadioContext = {
	get value() {
		return value.value;
	},
	select(next) {
		if (value.value === next) return;
		value.value = next;
		onValueChange?.(next);
	},
};
SMOKED_MENU_RADIO_KEY.provide(context);
</script>

<template>
	<div
		v-bind="$attrs"
		role="group"
		:aria-label="label"
		:class="cn('fancy-smoked-menu-group', className)"
	>
		<slot />
	</div>
</template>

<style scoped>
.fancy-smoked-menu-group {
	display: flex;
	flex-direction: column;
	gap: 1px;
}
</style>
