<script lang="ts" module>
	import type { Snippet } from "svelte";

	export interface SmokedDialogProps {
		/** Whether the dialog is open; bindable. */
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
		/** The trigger and the content. */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { setSmokedDialogContext } from "./context.js";

	let {
		open = $bindable(false),
		onOpenChange,
		alert = false,
		dismissible = true,
		children,
	}: SmokedDialogProps = $props();

	const uid = $props.id();
	let trigger: HTMLElement | null = $state(null);
	let titles = $state(0);
	let descriptions = $state(0);

	// The one place `open` changes from inside: a change that changes nothing fires nothing.
	function setOpen(next: boolean): void {
		if (open === next) return;
		open = next;
		onOpenChange?.(next);
	}

	setSmokedDialogContext({
		get open() {
			return open;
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
			return titles > 0;
		},
		get described() {
			return descriptions > 0;
		},
		get trigger() {
			return trigger;
		},
		setTrigger(el) {
			trigger = el;
		},
		registerTitle() {
			titles++;
			return () => titles--;
		},
		registerDescription() {
			descriptions++;
			return () => descriptions--;
		},
		setOpen,
	});
</script>

{@render children?.()}
