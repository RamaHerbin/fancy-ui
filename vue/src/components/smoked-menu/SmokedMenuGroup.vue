<script lang="ts">
import type { HTMLAttributes } from "vue";

export interface SmokedMenuGroupProps {
	/** Accessible name of the group (pair it with a visible SmokedMenuLabel). */
	label?: string;
	/** Additional CSS classes. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { cn } from "../../utils.js";

defineOptions({ name: "SmokedMenuGroup", inheritAttrs: false });

const { label, class: className = "" } = defineProps<SmokedMenuGroupProps>();

defineSlots<{ default?: () => unknown }>();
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
