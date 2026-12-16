<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	export interface SmokedAccordionContentOwnProps {
		/** Additional CSS classes, on the inner body (so its padding hides with the region). */
		class?: string;
		/** The region element. */
		ref?: HTMLDivElement | null;
		/** The item's content. */
		children?: Snippet;
	}

	/**
	 * Native `<div>` attributes and listeners are forwarded to the region; `id`, `role`,
	 * `hidden` and `aria-labelledby` stay the component's.
	 */
	export type SmokedAccordionContentProps = SmokedAccordionContentOwnProps &
		Omit<
			HTMLAttributes<HTMLDivElement>,
			keyof SmokedAccordionContentOwnProps | "id" | "role" | "hidden"
		>;
</script>

<script lang="ts">
	import { getContext } from "svelte";
	import { cn } from "$lib/utils.js";
	import { SMOKED_ACCORDION_ITEM_KEY, type SmokedAccordionItemContext } from "./types.js";

	let {
		class: className = "",
		ref = $bindable(null),
		children,
		...rest
	}: SmokedAccordionContentProps = $props();

	const item = getContext<SmokedAccordionItemContext | undefined>(SMOKED_ACCORDION_ITEM_KEY);
	const open = $derived(item?.open ?? false);

	// Find in page reaches text in a closed item: open it.
	function handleBeforeMatch() {
		if (!open) item?.toggle();
	}
</script>

<!-- Closed content stays in the DOM, hidden until found, so the trigger's
     aria-controls always points at an element and find in page can open it.
     Only an open panel is a named region: a closed one would list as an empty
     landmark. -->
<div
	bind:this={ref}
	{...rest}
	id={item?.contentId}
	role={open ? "region" : undefined}
	aria-labelledby={open ? item?.triggerId : undefined}
	hidden={open ? undefined : "until-found"}
	class="fancy-smoked-accordion-content"
	data-state={open ? "open" : "closed"}
	onbeforematch={handleBeforeMatch}
>
	<div
		class={cn(
			"fancy-smoked-accordion-body px-5 pb-5 text-sm leading-relaxed text-[color:var(--sg-ink-72)]",
			className
		)}
	>
		{@render children?.()}
	</div>
</div>

<style>
	/* Body text as light-dark(day, night), on the glass host's colour scheme. */
	.fancy-smoked-accordion-content {
		--sg-ink-72: light-dark(rgb(23 23 28 / 0.84), rgb(242 241 236 / 0.72));
	}

	/* The text arrives once its tile has room: a short rise and fade, after a
	   beat, while the glass grows around it. */
	@media (prefers-reduced-motion: no-preference) {
		.fancy-smoked-accordion-content[data-state="open"] .fancy-smoked-accordion-body {
			animation: fancy-smoked-accordion-in var(--ft-duration-base, 300ms)
				var(--ft-ease-out, cubic-bezier(0.16, 1, 0.3, 1)) var(--ft-duration-micro, 80ms) both;
		}
	}

	@keyframes fancy-smoked-accordion-in {
		from {
			opacity: 0;
			transform: translate3d(0, -4px, 0);
		}
	}

	@media (forced-colors: active) {
		.fancy-smoked-accordion-body {
			color: CanvasText;
		}
	}
</style>
