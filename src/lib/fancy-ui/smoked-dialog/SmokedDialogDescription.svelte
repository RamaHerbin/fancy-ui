<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	export interface SmokedDialogDescriptionProps extends Omit<
		HTMLAttributes<HTMLParagraphElement>,
		"id"
	> {
		/** Additional CSS classes. */
		class?: string;
		/** The text. It describes the dialog (`aria-describedby`). */
		children?: Snippet;
	}
</script>

<script lang="ts">
	import { untrack } from "svelte";
	import { cn } from "$lib/utils.js";
	import { getSmokedDialogContext } from "./context.js";

	let { class: className = "", children, ...rest }: SmokedDialogDescriptionProps = $props();
	const ctx = getSmokedDialogContext("SmokedDialogDescription");
	// Untracked: registering writes the count it would otherwise read.
	$effect(() => untrack(() => ctx.registerDescription()));
</script>

<p
	{...rest}
	id={ctx.descriptionId}
	class={cn(
		"text-[13.5px] leading-relaxed text-pretty text-[color:light-dark(color-mix(in_oklab,#17171c_84%,transparent),color-mix(in_oklab,#f2f1ec_72%,transparent))]",
		className
	)}
>
	{@render children?.()}
</p>
