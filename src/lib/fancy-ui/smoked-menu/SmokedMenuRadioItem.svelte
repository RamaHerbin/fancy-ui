<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLButtonAttributes } from "svelte/elements";

	export interface SmokedMenuRadioItemOwnProps {
		/** The value the group takes when this item is chosen. */
		value: string;
		/** Skipped by the keys and typeahead, inert to the pointer. */
		disabled?: boolean;
		/** Shortcut text shown at the end of the row. Display only. */
		shortcut?: string;
		/** Whether choosing closes the whole menu. Off by default. */
		closeOnSelect?: boolean;
		/** The item's label. */
		children?: Snippet;
		/** Additional CSS classes on the row. */
		class?: string;
	}

	/** Native `<button>` attributes and listeners go to the row. */
	export type SmokedMenuRadioItemProps = SmokedMenuRadioItemOwnProps &
		Omit<HTMLButtonAttributes, keyof SmokedMenuRadioItemOwnProps | "role">;
</script>

<script lang="ts">
	import { getContext } from "svelte";
	import ItemShell from "./SmokedMenuItemShell.svelte";
	import { SMOKED_MENU_RADIO_KEY, type SmokedMenuRadioContext } from "./types.js";

	let {
		value,
		disabled = false,
		shortcut,
		closeOnSelect = false,
		children,
		class: className = "",
		...rest
	}: SmokedMenuRadioItemProps = $props();

	const group = getContext<SmokedMenuRadioContext | undefined>(SMOKED_MENU_RADIO_KEY);
</script>

<ItemShell
	{...rest}
	role="menuitemradio"
	indicator="dot"
	checked={group?.value === value}
	{disabled}
	{shortcut}
	{closeOnSelect}
	class={className}
	onActivate={() => group?.select(value)}
>
	{@render children?.()}
</ItemShell>
