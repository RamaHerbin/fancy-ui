<script lang="ts">
export interface SmokedDialogProps {
	/** Whether the dialog is open. Two-way through `v-model:open`. */
	open?: boolean;
	/** Called whenever `open` changes: the trigger, a Close, Escape or an outside press. */
	onOpenChange?: (open: boolean) => void;
	/**
	 * An alert dialog (`role="alertdialog"`) for a decision that interrupts: an outside
	 * press never closes it, Escape does (as the safe choice), and focus starts on the
	 * least destructive action.
	 */
	alert?: boolean;
	/** Escape and an outside press close the dialog. Ignored with `alert`. */
	dismissible?: boolean;
}
</script>

<script setup lang="ts">
import { ref, shallowRef } from "vue";
import { useFancyId } from "../../internals/use-id.js";
import { SMOKED_DIALOG_CONTEXT } from "./context.js";

defineOptions({ name: "SmokedDialog" });

const { onOpenChange, alert = false, dismissible = true } = defineProps<SmokedDialogProps>();

defineSlots<{ default?: () => unknown }>();

const open = defineModel<boolean>("open", { default: false });

const uid = useFancyId();
const trigger = shallowRef<HTMLElement | null>(null);
const titles = ref(0);
const descriptions = ref(0);

// The one place `open` changes from inside: a change that changes nothing fires nothing.
function setOpen(next: boolean): void {
	if (open.value === next) return;
	open.value = next;
	onOpenChange?.(next);
}

SMOKED_DIALOG_CONTEXT.provide({
	get open() {
		return open.value;
	},
	get alert() {
		return alert;
	},
	get dismissible() {
		return dismissible;
	},
	contentId: `${uid}-content`,
	titleId: `${uid}-title`,
	descriptionId: `${uid}-description`,
	get titled() {
		return titles.value > 0;
	},
	get described() {
		return descriptions.value > 0;
	},
	get trigger() {
		return trigger.value;
	},
	setTrigger(el) {
		trigger.value = el;
	},
	registerTitle() {
		titles.value++;
		return () => {
			titles.value--;
		};
	},
	registerDescription() {
		descriptions.value++;
		return () => {
			descriptions.value--;
		};
	},
	setOpen,
});
</script>

<template>
	<slot />
</template>
