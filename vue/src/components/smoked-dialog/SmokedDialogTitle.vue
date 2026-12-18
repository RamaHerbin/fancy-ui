<script lang="ts">
import type { HTMLAttributes } from "vue";

export interface SmokedDialogTitleProps {
	/** Additional CSS classes. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import { cn } from "../../utils.js";
import { SMOKED_DIALOG_CONTEXT } from "./context.js";

defineOptions({ name: "SmokedDialogTitle", inheritAttrs: false });

const { class: className = "" } = defineProps<SmokedDialogTitleProps>();

defineSlots<{
	/** The heading text. It names the dialog (`aria-labelledby`). */ default?: () => unknown;
}>();

const ctx = SMOKED_DIALOG_CONTEXT.useRequired();
// Registered from lifecycle hooks, which track nothing: registering writes the count it would otherwise read.
let unregister: (() => void) | null = null;
onMounted(() => {
	unregister = ctx.registerTitle();
});
onBeforeUnmount(() => unregister?.());
</script>

<template>
	<h2
		v-bind="$attrs"
		:id="ctx.titleId"
		:class="cn('text-[17px] leading-snug font-semibold tracking-tight text-balance', className)"
	>
		<slot />
	</h2>
</template>
