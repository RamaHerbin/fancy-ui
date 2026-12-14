<script lang="ts">
import type { ButtonHTMLAttributes, HTMLAttributes } from "vue";

/** Native `<button>` attributes and listeners go to the button; its ARIA, `id` and `type` stay the component's. */
export interface SmokedPopoverTriggerProps {
	/** Additional CSS classes on the button. */
	class?: HTMLAttributes["class"];
}

export type SmokedPopoverTriggerAttrs = ButtonHTMLAttributes;
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { cn } from "../../utils.js";
import { SMOKED_POPOVER_KEY } from "./types.js";

defineOptions({ name: "SmokedPopoverTrigger", inheritAttrs: false });

const { class: className = "" } = defineProps<SmokedPopoverTriggerProps>();

defineSlots<{ default?: () => unknown }>();

const attrs = useAttrs();
const ctx = SMOKED_POPOVER_KEY.useRequired();

const buttonRef = useTemplateRef<HTMLButtonElement>("button");
defineExpose({ ref: buttonRef });

onMounted(() => ctx.setTrigger(buttonRef.value));
onBeforeUnmount(() => ctx.setTrigger(null));

function handleClick(): void {
	const disabled = attrs.disabled;
	if (disabled !== undefined && disabled !== false) return;
	ctx.toggle();
}
</script>

<template>
	<button
		ref="button"
		@click="handleClick"
		v-bind="attrs"
		:id="ctx.triggerId"
		type="button"
		:class="cn('fancy-smoked-popover-trigger', className)"
		aria-haspopup="dialog"
		:aria-expanded="ctx.open"
		:aria-controls="ctx.mounted ? ctx.contentId : undefined"
		:data-state="ctx.open ? 'open' : 'closed'"
		:style="{
			left: ctx.triggerBox ? `${ctx.triggerBox.x}px` : undefined,
			top: ctx.triggerBox ? `${ctx.triggerBox.y}px` : undefined,
		}"
	>
		<slot />
	</button>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-popover-trigger {
	--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
	--sg-edge-top-20: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.2));
	--sg-halo-55: light-dark(rgb(255 255 255 / 0.72), rgb(16 16 20 / 0.55));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-ring: light-dark(#17171c, #f2f1ec);
	--sg-shadow-50: light-dark(rgb(22 24 36 / 0.16), rgb(0 0 0 / 0.5));
	--sg-sheen-07: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.07));
	--sg-sheen-10: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.1));
	--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
	--sg-surface-hover-86: light-dark(rgb(255 255 255 / 0.84), rgb(22 22 27 / 0.86));
}

.fancy-smoked-popover-trigger {
	position: relative;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 0.5em;
	height: 2.75rem;
	padding-inline: 1.25rem;
	margin: 0;
	border: 0;
	border-radius: 9999px;
	background: transparent;
	color: var(--sg-ink);
	font: inherit;
	font-size: 0.875rem;
	font-weight: 500;
	letter-spacing: -0.01em;
	white-space: nowrap;
	cursor: pointer;
	user-select: none;
	touch-action: manipulation;
	-webkit-tap-highlight-color: transparent;
}

.fancy-smoked-popover-trigger:disabled {
	cursor: not-allowed;
	opacity: 0.45;
}

/* The focus ring sits on the real element: an ivory line with a dark halo
   either side, so it reads over light and dark pages alike. */
.fancy-smoked-popover-trigger:focus-visible {
	outline: 2px solid var(--sg-ring);
	outline-offset: 3px;
	box-shadow: 0 0 0 6px var(--sg-halo-55);
}

@media (forced-colors: active) {
	.fancy-smoked-popover-trigger {
		background: ButtonFace;
		color: ButtonText;
		border: 1px solid ButtonText;
		box-shadow: none;
		backdrop-filter: none;
	}

	.fancy-smoked-popover-trigger:focus-visible {
		outline-color: Highlight;
	}
}
</style>

<!--
	Rules keyed on the host's state live in an unscoped block: in a scoped block a selector
	that holds :global(...) compiles to that part alone, which would style the host itself.
-->
<style>
.fancy-smoked-popover-host[data-mounted] > .fancy-smoked-popover-trigger {
	position: absolute;
}

/* CSS glass: on the server, before the first frame, and without WebGL2. */
.fancy-smoked-popover-host:not([data-glass="on"]) > .fancy-smoked-popover-trigger {
	background: linear-gradient(180deg, var(--sg-sheen-07), transparent 45%), var(--sg-surface-84);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-20),
		inset 0 0 0 1px var(--sg-edge-16),
		0 8px 20px -8px var(--sg-shadow-50);
	-webkit-backdrop-filter: blur(12px) saturate(140%);
	backdrop-filter: blur(12px) saturate(140%);
}

@media (hover: hover) and (pointer: fine) {
	.fancy-smoked-popover-host:not([data-glass="on"])
		> .fancy-smoked-popover-trigger:not(:disabled):hover {
		background:
			linear-gradient(180deg, var(--sg-sheen-10), transparent 45%), var(--sg-surface-hover-86);
	}
}

.fancy-smoked-popover-host:not([data-glass="on"]) > .fancy-smoked-popover-trigger:focus-visible {
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-20),
		inset 0 0 0 1px var(--sg-edge-16),
		0 0 0 6px var(--sg-halo-55);
}

@media (forced-colors: active) {
	.fancy-smoked-popover-host:not([data-glass="on"]) > .fancy-smoked-popover-trigger {
		background: ButtonFace;
		color: ButtonText;
		border: 1px solid ButtonText;
		box-shadow: none;
		backdrop-filter: none;
	}
}
</style>
