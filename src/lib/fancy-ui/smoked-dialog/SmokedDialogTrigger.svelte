<script lang="ts" module>
	import type { SmokedButtonProps } from "../smoked-button/SmokedButton.svelte";

	/** SmokedButton props, without `href`: the trigger is always a button. */
	export type SmokedDialogTriggerProps = Omit<SmokedButtonProps, "href" | "ref"> & {
		/** The trigger button. */
		ref?: HTMLButtonElement | null;
	};
</script>

<script lang="ts">
	import SmokedButton from "../smoked-button/SmokedButton.svelte";
	import { getSmokedDialogContext } from "./context.js";

	let { ref = $bindable(null), onclick, children, ...rest }: SmokedDialogTriggerProps = $props();
	const ctx = getSmokedDialogContext("SmokedDialogTrigger");

	let el: HTMLButtonElement | HTMLAnchorElement | null = $state(null);
	$effect(() => {
		ref = el as HTMLButtonElement | null;
		ctx.setTrigger(el);
		return () => ctx.setTrigger(null);
	});

	function handleClick(event: MouseEvent) {
		(onclick as ((event: MouseEvent) => void) | null | undefined)?.(event);
		if (!event.defaultPrevented) ctx.setOpen(true);
	}
</script>

<SmokedButton
	{...rest as SmokedButtonProps}
	bind:ref={el}
	aria-haspopup="dialog"
	aria-expanded={ctx.open}
	aria-controls={ctx.open ? ctx.contentId : undefined}
	onclick={handleClick}
>
	{@render children?.()}
</SmokedButton>
