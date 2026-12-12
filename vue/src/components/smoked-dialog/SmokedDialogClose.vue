<script lang="ts">
import type { SmokedButtonProps } from "../smoked-button/SmokedButton.vue";

/** SmokedButton props, without `href`: a Close is always a button. */
export type SmokedDialogCloseProps = Omit<SmokedButtonProps, "href" | "onClick"> & {
	/**
	 * The action that does harm (delete, discard). It glows rose, and in an alert dialog
	 * focus never starts on it.
	 */
	destructive?: boolean;
};
</script>

<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from "vue";
import { callListener } from "../../internals/call-listener.js";
import SmokedButton from "../smoked-button/SmokedButton.vue";
import { SMOKED_DIALOG_CONTEXT } from "./context.js";

defineOptions({ name: "SmokedDialogClose", inheritAttrs: false });

/** The press light of a destructive action: a rose outside the house hues. */
const DESTRUCTIVE_GLOW = "#fb7185";

const { destructive = false, glow = undefined } = defineProps<{
	destructive?: boolean;
	glow?: string;
}>();

defineSlots<{ default?: () => unknown }>();

const ctx = SMOKED_DIALOG_CONTEXT.useRequired();
const attrs = useAttrs();
const button = useTemplateRef<InstanceType<typeof SmokedButton>>("button");

defineExpose({
	ref: computed(() => (button.value?.ref as HTMLElement | null | undefined) ?? null),
});

// The caller's handler runs first; preventDefault() in it keeps the dialog open.
function handleClick(event: MouseEvent): void {
	callListener(attrs.onClick as ((event: MouseEvent) => void) | undefined, event);
	if (!event.defaultPrevented) ctx.setOpen(false);
}

function buttonAttrs(): Record<string, unknown> {
	const { href: _href, onClick: _onClick, ...rest } = attrs;
	return rest;
}
</script>

<template>
	<SmokedButton
		ref="button"
		v-bind="buttonAttrs()"
		:glow="glow ?? (destructive ? DESTRUCTIVE_GLOW : 'violet')"
		data-smoked-dialog-close=""
		:data-destructive="destructive ? '' : undefined"
		@click="handleClick"
	>
		<slot />
	</SmokedButton>
</template>
