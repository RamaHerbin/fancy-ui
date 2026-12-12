<script lang="ts">
import type { HTMLAttributes } from "vue";

export interface SmokedMenuLabelProps {
	/** Additional CSS classes. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { cn } from "../../utils.js";

defineOptions({ name: "SmokedMenuLabel", inheritAttrs: false });

const { class: className = "" } = defineProps<SmokedMenuLabelProps>();

defineSlots<{
	/** The heading's text. */
	default?: () => unknown;
}>();
</script>

<template>
	<!-- A heading inside the menu: never focusable, skipped by the keys. -->
	<div v-bind="$attrs" :class="cn('fancy-smoked-menu-label', className)">
		<slot />
	</div>
</template>

<style scoped>
.fancy-smoked-menu-label {
	padding: 8px 10px 4px;
	font-size: 11px;
	font-weight: 500;
	letter-spacing: 0.06em;
	text-transform: uppercase;
	color: rgb(242 241 236 / 0.5);
	user-select: none;
}

@media (forced-colors: active) {
	.fancy-smoked-menu-label {
		color: GrayText;
	}
}
</style>
