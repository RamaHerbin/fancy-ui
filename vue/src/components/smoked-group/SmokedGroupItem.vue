<script lang="ts">
import type { HTMLAttributes } from "vue";

export interface SmokedGroupItemProps {
	/** Disables this item. It stays part of the glass body. */
	disabled?: boolean;
	/** Native `type` of the `<button>`. */
	type?: "button" | "submit" | "reset";
	/** Additional CSS classes. */
	class?: HTMLAttributes["class"];
	/** Called after the component's own handling. */
	onFocus?: ((event: FocusEvent) => void) | ((event: FocusEvent) => void)[];
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useAttrs, useTemplateRef } from "vue";
import { callListener } from "../../internals/call-listener.js";
import { cn } from "../../utils.js";
import { SMOKED_GROUP_KEY } from "./types.js";

defineOptions({ name: "SmokedGroupItem", inheritAttrs: false });

const {
	disabled = false,
	type = "button",
	class: className = "",
	onFocus,
} = defineProps<SmokedGroupItemProps>();

defineSlots<{ default?: () => unknown }>();

const attrs = useAttrs();

const el = useTemplateRef<HTMLButtonElement>("el");
defineExpose({ ref: el });

// Outside a SmokedGroup the item is a plain button with its own CSS glass.
const group = SMOKED_GROUP_KEY.useOptional();

const size = computed(() => group?.size ?? "md");
const overflow = computed(() => !group || (el.value ? group.isOverflow(el.value) : false));
const tabindex = computed(() =>
	group?.toolbar ? (group.isTabStop(el.value) ? 0 : -1) : (attrs.tabindex ?? attrs.tabIndex)
);

let leave: (() => void) | null = null;
onMounted(() => {
	if (group && el.value) leave = group.register(el.value, () => disabled);
});
onBeforeUnmount(() => {
	leave?.();
	leave = null;
});

const SIZES = {
	sm: "h-9 px-3.5 text-[13px]",
	md: "h-11 px-5 text-sm",
	lg: "h-14 px-7 text-base",
} as const;

function handleFocus(event: FocusEvent) {
	if (el.value) group?.focused(el.value);
	callListener(onFocus, event);
}

const classes = computed(() =>
	cn(
		"fancy-smoked-group-item relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 font-medium tracking-tight whitespace-nowrap select-none",
		SIZES[size.value],
		className
	)
);

// Consumer attributes first, then the ones the item manages. A plain function:
// the `useAttrs()` proxy only tracks on a property GET.
function buttonAttrs(): Record<string, unknown> {
	return {
		...attrs,
		type,
		disabled,
		tabindex: tabindex.value,
		"data-smoked-group-item": "",
		"data-glass-overflow": overflow.value ? "" : undefined,
	};
}
</script>

<template>
	<button ref="el" v-bind="buttonAttrs()" :class="classes" @focus="handleFocus">
		<slot />
	</button>
</template>

<style scoped>
/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
   sets its color-scheme, so they follow the tone the engine resolved; before
   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
.fancy-smoked-group-item {
	--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
	--sg-edge-top-20: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.2));
	--sg-ink: light-dark(#17171c, #f2f1ec);
	--sg-line-07: light-dark(rgb(23 23 28 / 0.07), rgb(242 241 236 / 0.07));
	--sg-ring: light-dark(#17171c, #f2f1ec);
	--sg-sheen-07: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.07));
	--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
}

.fancy-smoked-group-item {
	color: inherit;
	border: 0;
	background: transparent;
	border-radius: inherit;
	-webkit-tap-highlight-color: transparent;
	touch-action: manipulation;
}

.fancy-smoked-group-item:disabled {
	cursor: default;
	opacity: 0.4;
}

/* A wash inset from the edges marks the item under the pointer: the glass
   swells as a whole, so this is what says which part you are on. */
.fancy-smoked-group-item::after {
	content: "";
	position: absolute;
	inset: 4px;
	border-radius: inherit;
	background: var(--sg-line-07);
	opacity: 0;
	transition: opacity var(--ft-duration-fast, 150ms)
		var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
	pointer-events: none;
}

/* Pointer hover only: a tap leaves :hover stuck on touch screens. */
@media (hover: hover) and (pointer: fine) {
	.fancy-smoked-group-item:hover:not(:disabled)::after {
		opacity: 1;
	}
}

/* The ring sits inside the item, where it is always over dark glass. */
.fancy-smoked-group-item:focus-visible {
	outline: 2px solid var(--sg-ring);
	outline-offset: -4px;
}

/* Past the shape cap, or outside a group: a CSS glass of its own. */
.fancy-smoked-group-item[data-glass-overflow] {
	color: var(--sg-ink);
	background: linear-gradient(180deg, var(--sg-sheen-07), transparent 45%), var(--sg-surface-84);
	box-shadow:
		inset 0 1px 0 var(--sg-edge-top-20),
		inset 0 0 0 1px var(--sg-edge-16);
}

@media (forced-colors: active) {
	.fancy-smoked-group-item,
	.fancy-smoked-group-item[data-glass-overflow] {
		color: ButtonText;
		background: ButtonFace;
		box-shadow: none;
	}

	.fancy-smoked-group-item:focus-visible {
		outline-color: Highlight;
	}
}
</style>
