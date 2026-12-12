<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	export interface SmokedMenuGroupOwnProps {
		/** Accessible name of the group (pair it with a visible SmokedMenuLabel). */
		label?: string;
		/** Items. */
		children?: Snippet;
		/** Additional CSS classes. */
		class?: string;
	}

	export type SmokedMenuGroupProps = SmokedMenuGroupOwnProps &
		Omit<HTMLAttributes<HTMLDivElement>, keyof SmokedMenuGroupOwnProps | "role">;
</script>

<script lang="ts">
	import { cn } from "$lib/utils.js";

	let { label, children, class: className = "", ...rest }: SmokedMenuGroupProps = $props();
</script>

<div {...rest} role="group" aria-label={label} class={cn("fancy-smoked-menu-group", className)}>
	{@render children?.()}
</div>

<style>
	.fancy-smoked-menu-group {
		display: flex;
		flex-direction: column;
		gap: 1px;
	}
</style>
