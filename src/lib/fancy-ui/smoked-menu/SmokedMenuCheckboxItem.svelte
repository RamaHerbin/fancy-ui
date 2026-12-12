<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLButtonAttributes } from "svelte/elements";

	export interface SmokedMenuCheckboxItemOwnProps {
		/** Whether the item is checked. Bindable. */
		checked?: boolean;
		/** Called with the new value when the item is toggled. */
		onCheckedChange?: (checked: boolean) => void;
		/** Skipped by the keys and typeahead, inert to the pointer. */
		disabled?: boolean;
		/** Shortcut text shown at the end of the row. Display only. */
		shortcut?: string;
		/** Whether toggling closes the whole menu. Off by default: several can be set in one visit. */
		closeOnSelect?: boolean;
		/** The item's label. */
		children?: Snippet;
		/** Additional CSS classes on the row. */
		class?: string;
	}

	/** Native `<button>` attributes and listeners go to the row. */
	export type SmokedMenuCheckboxItemProps = SmokedMenuCheckboxItemOwnProps &
		Omit<HTMLButtonAttributes, keyof SmokedMenuCheckboxItemOwnProps | "role">;
</script>

<script lang="ts">
	import ItemShell from "./SmokedMenuItemShell.svelte";

	let {
		checked = $bindable(false),
		onCheckedChange,
		disabled = false,
		shortcut,
		closeOnSelect = false,
		children,
		class: className = "",
		...rest
	}: SmokedMenuCheckboxItemProps = $props();
</script>

<ItemShell
	{...rest}
	role="menuitemcheckbox"
	indicator="check"
	{checked}
	{disabled}
	{shortcut}
	{closeOnSelect}
	class={className}
	onActivate={() => {
		checked = !checked;
		onCheckedChange?.(checked);
	}}
>
	{@render children?.()}
</ItemShell>
