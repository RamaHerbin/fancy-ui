<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	export interface SmokedAccordionItemOwnProps {
		/** This item's value: what the accordion's `value` holds while it is open. */
		value: string;
		/** Disables this item. Its trigger is skipped by the arrow keys. */
		disabled?: boolean;
		/** Additional CSS classes. */
		class?: string;
		/** The item element. */
		ref?: HTMLDivElement | null;
		/** A `SmokedAccordionTrigger` and a `SmokedAccordionContent`. */
		children?: Snippet;
	}

	/** Native `<div>` attributes and listeners are forwarded to the item. */
	export type SmokedAccordionItemProps = SmokedAccordionItemOwnProps &
		Omit<HTMLAttributes<HTMLDivElement>, keyof SmokedAccordionItemOwnProps>;
</script>

<script lang="ts">
	import { getContext, setContext } from "svelte";
	import { cn } from "$lib/utils.js";
	import {
		SMOKED_ACCORDION_ITEM_KEY,
		SMOKED_ACCORDION_KEY,
		type SmokedAccordionContext,
		type SmokedAccordionItemContext,
	} from "./types.js";

	let {
		value,
		disabled = false,
		class: className = "",
		ref = $bindable(null),
		children,
		...rest
	}: SmokedAccordionItemProps = $props();

	const root = getContext<SmokedAccordionContext | undefined>(SMOKED_ACCORDION_KEY);

	const open = $derived(root?.isOpen(value) ?? false);
	const isDisabled = $derived((root?.disabled ?? false) || disabled);
	const overflow = $derived(!root || root.isOverflow(ref));

	$effect(() => {
		const el = ref;
		if (!root || !el) return;
		return root.register(el, () => isDisabled);
	});

	const item: SmokedAccordionItemContext = {
		get value() {
			return value;
		},
		get open() {
			return open;
		},
		get disabled() {
			return isDisabled;
		},
		get locked() {
			return root?.isLocked(value) ?? false;
		},
		get triggerId() {
			return root?.triggerId(value) ?? `smoked-accordion-trigger-${value}`;
		},
		get contentId() {
			return root?.contentId(value) ?? `smoked-accordion-content-${value}`;
		},
		toggle() {
			if (!isDisabled) root?.toggle(value);
		},
	};
	setContext(SMOKED_ACCORDION_ITEM_KEY, item);
</script>

<div
	bind:this={ref}
	{...rest}
	class={cn("fancy-smoked-accordion-item relative", className)}
	data-smoked-accordion-item=""
	data-state={open ? "open" : "closed"}
	data-disabled={isDisabled ? "" : undefined}
	data-glass-overflow={overflow ? "" : undefined}
>
	{@render children?.()}
</div>
