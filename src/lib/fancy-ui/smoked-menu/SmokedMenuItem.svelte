<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLButtonAttributes } from "svelte/elements";

	export interface SmokedMenuItemOwnProps {
		/** Called when the item is chosen, by a click or by Enter / Space. */
		onSelect?: () => void;
		/** Skipped by the keys and typeahead, inert to the pointer. */
		disabled?: boolean;
		/** `"destructive"` draws the row in rose, and lights the lens rose under it. */
		variant?: "default" | "destructive";
		/** Shortcut text shown at the end of the row. Display only: no key is bound. */
		shortcut?: string;
		/** Whether choosing the item closes the whole menu. */
		closeOnSelect?: boolean;
		/** Leading icon. */
		icon?: Snippet;
		/** The item's label. */
		children?: Snippet;
		/** Additional CSS classes on the row. */
		class?: string;
	}

	/** Native `<button>` attributes and listeners go to the row; `role`, `tabindex` and `disabled` stay the component's. */
	export type SmokedMenuItemProps = SmokedMenuItemOwnProps &
		Omit<HTMLButtonAttributes, keyof SmokedMenuItemOwnProps | "role">;
</script>

<script lang="ts">
	import ItemShell from "./SmokedMenuItemShell.svelte";

	let {
		onSelect,
		disabled = false,
		variant = "default",
		shortcut,
		closeOnSelect = true,
		icon,
		children,
		class: className = "",
		...rest
	}: SmokedMenuItemProps = $props();
</script>

<ItemShell
	{...rest}
	role="menuitem"
	{disabled}
	{variant}
	{shortcut}
	{closeOnSelect}
	{icon}
	class={className}
	onActivate={() => onSelect?.()}
>
	{@render children?.()}
</ItemShell>
