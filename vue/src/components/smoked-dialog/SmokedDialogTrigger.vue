<script lang="ts">
import type { SmokedButtonProps } from "../smoked-button/SmokedButton.vue";

/** SmokedButton props, without `href`: the trigger is always a button. */
export type SmokedDialogTriggerProps = Omit<SmokedButtonProps, "href" | "onClick">;
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { callListener } from "../../internals/call-listener.js";
import SmokedButton from "../smoked-button/SmokedButton.vue";
import { SMOKED_DIALOG_CONTEXT } from "./context.js";

// Every SmokedButton prop (size, glow, backdrop, ...) arrives as an attribute
// and is handed on; `href` is dropped, the trigger is always a button.
defineOptions({ name: "SmokedDialogTrigger", inheritAttrs: false });

defineSlots<{ default?: () => unknown }>();

const ctx = SMOKED_DIALOG_CONTEXT.useRequired();
const attrs = useAttrs();
const button = useTemplateRef<InstanceType<typeof SmokedButton>>("button");

const el = () => (button.value?.ref as HTMLElement | null | undefined) ?? null;
defineExpose({ ref: computed(el) });

onMounted(() => ctx.setTrigger(el()));
onBeforeUnmount(() => ctx.setTrigger(null));

function handleClick(event: MouseEvent): void {
	callListener(attrs.onClick as ((event: MouseEvent) => void) | undefined, event);
	if (!event.defaultPrevented) ctx.setOpen(true);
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
		aria-haspopup="dialog"
		:aria-expanded="ctx.open"
		:aria-controls="ctx.open ? ctx.contentId : undefined"
		@click="handleClick"
	>
		<slot />
	</SmokedButton>
</template>
