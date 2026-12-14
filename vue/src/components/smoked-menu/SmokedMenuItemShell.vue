<script lang="ts">
import type { HTMLAttributes } from "vue";

/** Internal: the row every SmokedMenu item kind renders. */
export interface SmokedMenuItemShellProps {
	role: "menuitem" | "menuitemcheckbox" | "menuitemradio";
	/** `aria-checked` for checkbox and radio items. */
	checked?: boolean;
	/** Leading mark drawn while checked. */
	indicator?: "check" | "dot";
	disabled?: boolean;
	variant?: "default" | "destructive";
	shortcut?: string;
	closeOnSelect?: boolean;
	onActivate?: () => void;
	class?: HTMLAttributes["class"];
}
</script>

<script setup lang="ts">
import { useAttrs, useTemplateRef } from "vue";
import { cn } from "../../utils.js";
import { useMenuItem } from "../../internals/menu.js";
import { SMOKED_MENU_LEVEL_KEY } from "./types.js";

defineOptions({ name: "SmokedMenuItemShell", inheritAttrs: false });

const {
	role,
	checked,
	indicator,
	disabled = false,
	variant = "default",
	shortcut,
	closeOnSelect = true,
	onActivate,
	class: className = "",
} = defineProps<SmokedMenuItemShellProps>();

defineSlots<{
	default?: () => unknown;
	icon?: () => unknown;
	trailing?: () => unknown;
}>();

const attrs = useAttrs();
const level = SMOKED_MENU_LEVEL_KEY.useRequired();

const buttonRef = useTemplateRef<HTMLButtonElement>("button");
defineExpose({ ref: buttonRef });

useMenuItem(level.focus, buttonRef);

function handleClick(): void {
	if (disabled) return;
	if (buttonRef.value) level.focus.focusItem(buttonRef.value);
	onActivate?.();
	if (closeOnSelect) level.closeAll();
}

// Real DOM focus is the highlight in a menu: hovering a row moves focus
// onto it, so the pointer and the keys always agree on the active row.
function handleMouseEnter(): void {
	if (!disabled && buttonRef.value) level.focus.focusItem(buttonRef.value);
}

function handleFocus(): void {
	level.setActive(buttonRef.value);
}
</script>

<template>
	<button
		ref="button"
		@click="handleClick"
		@mouseenter="handleMouseEnter"
		@focus="handleFocus"
		v-bind="attrs"
		type="button"
		:role="role"
		tabindex="-1"
		:disabled="disabled"
		:aria-disabled="disabled ? 'true' : undefined"
		:aria-checked="role === 'menuitem' ? undefined : !!checked"
		:data-variant="variant"
		:data-state="role === 'menuitem' ? undefined : checked ? 'checked' : 'unchecked'"
		:class="cn('fancy-smoked-menu-item', className)"
	>
		<span v-if="indicator" class="fancy-smoked-menu-item-mark" aria-hidden="true">
			<svg
				v-if="checked && indicator === 'check'"
				viewBox="0 0 16 16"
				fill="none"
				stroke="currentColor"
				stroke-width="1.8"
			>
				<path d="M3.5 8.4 6.6 11.4 12.5 4.8" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
			<i v-else-if="checked"></i>
		</span>
		<span v-else-if="$slots.icon" class="fancy-smoked-menu-item-mark" aria-hidden="true">
			<slot name="icon" />
		</span>
		<span class="fancy-smoked-menu-item-label"><slot /></span>
		<kbd v-if="shortcut" class="fancy-smoked-menu-item-shortcut" dir="ltr" aria-hidden="true">{{
			shortcut
		}}</kbd>
		<slot name="trailing" />
	</button>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-menu-item {
	--sg-edge-14: light-dark(rgb(23 23 28 / 0.12), rgb(242 241 236 / 0.14));
	--sg-glint-60: light-dark(rgb(23 23 28 / 0.3), rgb(242 241 236 / 0.6));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-ink-32: light-dark(rgb(23 23 28 / 0.54), rgb(242 241 236 / 0.32));
	--sg-ink-46: light-dark(rgb(23 23 28 / 0.65), rgb(242 241 236 / 0.46));
	--sg-ink-70: light-dark(rgb(23 23 28 / 0.82), rgb(242 241 236 / 0.7));
	--sg-ink-82: light-dark(rgb(23 23 28 / 0.92), rgb(242 241 236 / 0.82));
	--sg-line-06: light-dark(rgb(23 23 28 / 0.06), rgb(242 241 236 / 0.06));
}

.fancy-smoked-menu-item {
	position: relative;
	display: flex;
	align-items: center;
	gap: 10px;
	width: 100%;
	height: 34px;
	margin: 0;
	padding-inline: 10px;
	border: 0;
	border-radius: 10px;
	background: transparent;
	color: var(--sg-ink-82);
	font: inherit;
	text-align: start;
	white-space: nowrap;
	cursor: pointer;
	user-select: none;
	outline: none;
	-webkit-tap-highlight-color: transparent;
}

.fancy-smoked-menu-item:focus {
	color: var(--sg-ink);
}

.fancy-smoked-menu-item[data-variant="destructive"] {
	color: light-dark(#b4142e, rgb(253 164 175 / 0.86));
}

.fancy-smoked-menu-item[data-variant="destructive"]:focus {
	color: light-dark(#8f0f25, #fecdd3);
}

.fancy-smoked-menu-item:disabled {
	color: var(--sg-ink-32);
	cursor: default;
}

.fancy-smoked-menu-item-mark {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	flex: none;
	width: 16px;
	height: 16px;
	color: var(--sg-ink-70);
}

.fancy-smoked-menu-item-mark :deep(svg) {
	width: 16px;
	height: 16px;
}

.fancy-smoked-menu-item-mark i {
	width: 6px;
	height: 6px;
	border-radius: 9999px;
	background: var(--sg-ink);
	box-shadow: 0 0 6px var(--sg-glint-60);
}

.fancy-smoked-menu-item[aria-checked="true"] .fancy-smoked-menu-item-mark {
	color: var(--sg-ink);
}

.fancy-smoked-menu-item-label {
	flex: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
}

.fancy-smoked-menu-item-shortcut {
	margin-inline-start: 18px;
	font: inherit;
	font-size: 11px;
	letter-spacing: 0.04em;
	color: var(--sg-ink-46);
	font-variant-numeric: tabular-nums;
}

@media (forced-colors: active) {
	.fancy-smoked-menu-item,
	.fancy-smoked-menu-item-shortcut,
	.fancy-smoked-menu-item-mark {
		color: CanvasText;
	}

	.fancy-smoked-menu-item:focus {
		background: Highlight;
		color: HighlightText;
		box-shadow: none;
	}

	.fancy-smoked-menu-item:disabled {
		color: GrayText;
	}

	.fancy-smoked-menu-item-mark i {
		background: CanvasText;
		box-shadow: none;
	}
}
</style>

<!--
	Rules keyed on the host's state live in an unscoped block: in a scoped block a selector
	that holds :global(...) compiles to that part alone, which would style the host itself.
-->
<style>
/* CSS glass: the active row is a soft pill of light instead of the lens. */
.fancy-smoked-menu-host:not([data-glass="on"]) .fancy-smoked-menu-item:focus,
.fancy-smoked-menu-sub-host:not([data-glass="on"]) .fancy-smoked-menu-item:focus {
	background:
		radial-gradient(120% 140% at 50% 50%, rgb(139 92 246 / 0.28), rgb(139 92 246 / 0.06) 70%),
		var(--sg-line-06);
	box-shadow: inset 0 0 0 1px var(--sg-edge-14);
}

@media (forced-colors: active) {
	.fancy-smoked-menu-host:not([data-glass="on"]) .fancy-smoked-menu-item:focus,
	.fancy-smoked-menu-sub-host:not([data-glass="on"]) .fancy-smoked-menu-item:focus {
		background: Highlight;
		color: HighlightText;
		box-shadow: none;
	}
}
</style>
