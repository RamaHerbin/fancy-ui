<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	export interface SmokedDialogTitleProps extends Omit<HTMLAttributes<HTMLHeadingElement>, "id"> {
		/** Additional CSS classes. */
		class?: string;
		/** The heading text. It names the dialog (`aria-labelledby`). */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { getSmokedDialogContext } from "./context.js";

	let { class: className = "", children, ...rest }: SmokedDialogTitleProps = $props();
	const ctx = getSmokedDialogContext("SmokedDialogTitle");
	// Untracked: registering writes the count it would otherwise read.
	$effect(() => untrack(() => ctx.registerTitle()));
</script>

<h2
	{...rest}
	id={ctx.titleId}
	class={cn("text-[17px] leading-snug font-semibold tracking-tight text-balance", className)}
>
	{@render children?.()}
</h2>
