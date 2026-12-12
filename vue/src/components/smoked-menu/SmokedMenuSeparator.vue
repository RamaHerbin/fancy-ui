<script lang="ts">
import type { HTMLAttributes } from "vue";

export interface SmokedMenuSeparatorProps {
	/** Additional CSS classes. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { cn } from "../../utils.js";

defineOptions({ name: "SmokedMenuSeparator", inheritAttrs: false });

const { class: className = "" } = defineProps<SmokedMenuSeparatorProps>();
</script>

<template>
	<div role="separator" :class="cn('fancy-smoked-menu-separator', className)"></div>
</template>

<style scoped>
/* A hairline etched into the glass: ivory fading out at both ends. */
.fancy-smoked-menu-separator {
	flex: none;
	height: 1px;
	margin: 5px 10px;
	background: linear-gradient(
		90deg,
		transparent,
		rgb(242 241 236 / 0.16) 18%,
		rgb(242 241 236 / 0.16) 82%,
		transparent
	);
}

@media (forced-colors: active) {
	.fancy-smoked-menu-separator {
		background: CanvasText;
	}
}
</style>
