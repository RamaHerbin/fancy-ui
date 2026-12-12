<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	export interface SmokedMenuRadioGroupOwnProps {
		/** Value of the checked radio item. Bindable. */
		value?: string;
		/** Called with the value of the radio item chosen. */
		onValueChange?: (value: string) => void;
		/** Accessible name of the group (pair it with a visible SmokedMenuLabel). */
		label?: string;
		/** `SmokedMenuRadioItem`s. */
		children?: Snippet;
		/** Additional CSS classes. */
		class?: string;
	}

	export type SmokedMenuRadioGroupProps = SmokedMenuRadioGroupOwnProps &
		Omit<HTMLAttributes<HTMLDivElement>, keyof SmokedMenuRadioGroupOwnProps | "role">;
</script>

<script lang="ts">
	import { setContext } from "svelte";
	import { cn } from "$lib/utils.js";
	import { SMOKED_MENU_RADIO_KEY, type SmokedMenuRadioContext } from "./types.js";

	let {
		value = $bindable(),
		onValueChange,
		label,
		children,
		class: className = "",
		...rest
	}: SmokedMenuRadioGroupProps = $props();

	const context: SmokedMenuRadioContext = {
		get value() {
			return value;
		},
		select(next) {
			if (value === next) return;
			value = next;
			onValueChange?.(next);
		},
	};
	setContext(SMOKED_MENU_RADIO_KEY, context);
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
