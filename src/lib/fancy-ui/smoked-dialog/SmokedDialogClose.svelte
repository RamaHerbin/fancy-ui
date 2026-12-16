<script lang="ts" module>
	import type { SmokedButtonProps } from "../smoked-button/SmokedButton.svelte";

	/** SmokedButton props, without `href`: a Close is always a button. */
	export type SmokedDialogCloseProps = Omit<SmokedButtonProps, "href" | "ref"> & {
		/**
		 * The action that does harm (delete, discard). It glows rose, and in an alert dialog
		 * focus never starts on it.
		 */
		destructive?: boolean;
		/** The button. */
		ref?: HTMLButtonElement | null;
	};
</script>

<script lang="ts">
	import SmokedButton from "../smoked-button/SmokedButton.svelte";
	import { getSmokedDialogContext } from "./context.js";

	/** The press light of a destructive action: a rose outside the house hues. */
	const DESTRUCTIVE_GLOW = "#fb7185";

	let {
		destructive = false,
		glow,
		ref = $bindable(null),
		onclick,
		children,
		...rest
	}: SmokedDialogCloseProps = $props();
	const ctx = getSmokedDialogContext("SmokedDialogClose");

	let el: HTMLButtonElement | HTMLAnchorElement | null = $state(null);
	$effect(() => {
		ref = el as HTMLButtonElement | null;
	});

	// The caller's handler runs first; preventDefault() in it keeps the dialog open.
	function handleClick(event: MouseEvent) {
		(onclick as ((event: MouseEvent) => void) | null | undefined)?.(event);
		if (!event.defaultPrevented) ctx.setOpen(false);
	}
</script>

<SmokedButton
	{...rest as SmokedButtonProps}
	bind:ref={el}
	glow={glow ?? (destructive ? DESTRUCTIVE_GLOW : "violet")}
	data-smoked-dialog-close=""
	data-destructive={destructive ? "" : undefined}
	onclick={handleClick}
>
	{@render children?.()}
</SmokedButton>
