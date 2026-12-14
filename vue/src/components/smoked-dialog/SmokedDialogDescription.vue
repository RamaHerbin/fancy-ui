<script lang="ts">
import type { HTMLAttributes } from "vue";

export interface SmokedDialogDescriptionProps {
	/** Additional CSS classes. */
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import { cn } from "../../utils.js";
import { SMOKED_DIALOG_CONTEXT } from "./context.js";

defineOptions({ name: "SmokedDialogDescription", inheritAttrs: false });

const { class: className = "" } = defineProps<SmokedDialogDescriptionProps>();

defineSlots<{
	/** The text. It describes the dialog (`aria-describedby`). */ default?: () => unknown;
}>();

const ctx = SMOKED_DIALOG_CONTEXT.useRequired();
// Registered from lifecycle hooks, which track nothing: registering writes the count it would otherwise read.
let unregister: (() => void) | null = null;
onMounted(() => {
	unregister = ctx.registerDescription();
});
onBeforeUnmount(() => unregister?.());
</script>

<template>
	<p
		v-bind="$attrs"
		:id="ctx.descriptionId"
		:class="
			cn(
				'text-[13.5px] leading-relaxed text-pretty text-[color:light-dark(color-mix(in_oklab,#17171c_84%,transparent),color-mix(in_oklab,#f2f1ec_72%,transparent))]',
				className
			)
		"
	>
		<slot />
	</p>
</template>
