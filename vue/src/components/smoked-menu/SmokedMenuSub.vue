<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from "vue";
import { useFancyId } from "../../internals/use-id.js";
import { useReducedMotion } from "../../internals/motion/use-media-query.js";
import {
	SMOKED_MENU_CLOSE_INTENT_MS,
	SMOKED_MENU_SUB_RETRACT_MS,
	type SmokedMenuSubSide,
} from "./smoked-menu-core.js";
import { SMOKED_MENU_LEVEL_KEY, SMOKED_MENU_SUB_KEY, type SmokedMenuSubContext } from "./types.js";

defineOptions({ name: "SmokedMenuSub" });

defineSlots<{
	/** A `SmokedMenuSubTrigger` and a `SmokedMenuSubContent`. */
	default?: () => unknown;
}>();

// The level this submenu's row belongs to.
const parent = SMOKED_MENU_LEVEL_KEY.useRequired();

const uid = useFancyId();
const reduced = useReducedMotion();

const open = shallowRef(false);
const mounted = shallowRef(false);
const focusRequest = shallowRef(0);
const side = shallowRef<SmokedMenuSubSide>("right");
const triggerEl = shallowRef<HTMLElement | null>(null);
let closeTimer: ReturnType<typeof setTimeout> | undefined;
let retractTimer: ReturnType<typeof setTimeout> | undefined;
let unregister: (() => void) | null = null;

function openSub(focus: boolean): void {
	clearTimeout(closeTimer);
	clearTimeout(retractTimer);
	if (focus) focusRequest.value++;
	if (open.value) return;
	if (triggerEl.value) {
		parent.closeSiblingSubs(triggerEl.value);
		unregister = parent.registerOpenSub(triggerEl.value, () => closeSub(false));
	}
	open.value = true;
	mounted.value = true;
}

function closeSub(returnFocus: boolean): void {
	clearTimeout(closeTimer);
	if (!open.value) return;
	open.value = false;
	unregister?.();
	unregister = null;
	if (returnFocus) triggerEl.value?.focus();
	clearTimeout(retractTimer);
	if (reduced.value) mounted.value = false;
	else retractTimer = setTimeout(() => (mounted.value = false), SMOKED_MENU_SUB_RETRACT_MS);
}

// A parent level that closes takes its open submenu with it.
watch(
	[() => parent.live, open],
	([live, isOpen]) => {
		if (!live && isOpen) closeSub(false);
	},
	{ flush: "post" }
);

onBeforeUnmount(() => {
	clearTimeout(closeTimer);
	clearTimeout(retractTimer);
	unregister?.();
});

const context: SmokedMenuSubContext = {
	get open() {
		return open.value;
	},
	get mounted() {
		return mounted.value;
	},
	contentId: `${uid}-content`,
	triggerId: `${uid}-trigger`,
	get triggerEl() {
		return triggerEl.value;
	},
	get side() {
		return side.value;
	},
	get focusRequest() {
		return focusRequest.value;
	},
	get live() {
		return open.value && parent.live;
	},
	setTrigger(el) {
		triggerEl.value = el;
	},
	setSide(next) {
		side.value = next;
	},
	openSub,
	closeSub,
	keepOpen() {
		clearTimeout(closeTimer);
	},
	scheduleClose() {
		clearTimeout(closeTimer);
		closeTimer = setTimeout(() => closeSub(false), SMOKED_MENU_CLOSE_INTENT_MS);
	},
};
SMOKED_MENU_SUB_KEY.provide(context);
</script>

<template>
	<slot />
</template>
