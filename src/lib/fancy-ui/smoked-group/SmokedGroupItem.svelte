<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLButtonAttributes } from "svelte/elements";

	export interface SmokedGroupItemOwnProps {
		/** Disables this item. It stays part of the glass body. */
		disabled?: boolean;
		/** Additional CSS classes. */
		class?: string;
		/** The rendered `<button>`. */
		ref?: HTMLButtonElement | null;
		/** The item's label or icon. */
		children?: Snippet;
	}

	/** Native `<button>` attributes and listeners are forwarded; `tabindex` belongs to the group in toolbar mode. */
	export type SmokedGroupItemProps = SmokedGroupItemOwnProps &
		Omit<HTMLButtonAttributes, keyof SmokedGroupItemOwnProps>;
</script>

<script lang="ts">
	import { getContext } from "svelte";
	import { cn } from "$lib/utils.js";
	import { SMOKED_GROUP_KEY, type SmokedGroupContext } from "./types.js";

	let {
		disabled = false,
		class: className = "",
		ref = $bindable(null),
		children,
		type = "button",
		onfocus,
		...rest
	}: SmokedGroupItemProps = $props();

	// Outside a SmokedGroup the item is a plain button with its own CSS glass.
	const group = getContext<SmokedGroupContext | undefined>(SMOKED_GROUP_KEY);

	const size = $derived(group?.size ?? "md");
	const overflow = $derived(!group || (ref ? group.isOverflow(ref) : false));
	const tabindex = $derived(group?.toolbar ? (group.isTabStop(ref) ? 0 : -1) : rest.tabindex);

	$effect(() => {
		const el = ref;
		if (!group || !el) return;
		return group.register(el, () => disabled);
	});

	const SIZES = {
		sm: "h-9 px-3.5 text-[13px]",
		md: "h-11 px-5 text-sm",
		lg: "h-14 px-7 text-base",
	} as const;

	function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		if (ref) group?.focused(ref);
		(onfocus as ((e: typeof event) => void) | null | undefined)?.(event);
	}
</script>

<button
	bind:this={ref}
	{type}
	{...rest}
	class={cn(
		"fancy-smoked-group-item relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 font-medium tracking-tight whitespace-nowrap select-none",
		SIZES[size],
		className
	)}
	{disabled}
	{tabindex}
	data-smoked-group-item=""
	data-glass-overflow={overflow ? "" : undefined}
	onfocus={handleFocus}
>
	{@render children?.()}
</button>

<style>
	/* Tone colours as light-dark(day, night). A glass host's data-glass-tone
	   sets its color-scheme, so they follow the tone the engine resolved; before
	   that (server, first frame, no WebGL2) they follow the page's colour scheme. */
	.fancy-smoked-group-item {
		--sg-edge-16: light-dark(rgb(23 23 28 / 0.14), rgb(242 241 236 / 0.16));
		--sg-edge-top-20: light-dark(rgb(255 255 255 / 0.85), rgb(242 241 236 / 0.2));
		--sg-ink: light-dark(#17171c, #f2f1ec);
		--sg-line-07: light-dark(rgb(23 23 28 / 0.07), rgb(242 241 236 / 0.07));
		--sg-ring: light-dark(#17171c, #f2f1ec);
		--sg-sheen-07: light-dark(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.07));
		--sg-surface-84: light-dark(rgb(248 248 246 / 0.74), rgb(16 16 20 / 0.84));
	}

	.fancy-smoked-group-item {
		color: inherit;
		border: 0;
		background: transparent;
		border-radius: inherit;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.fancy-smoked-group-item:disabled {
		cursor: default;
		opacity: 0.4;
	}

	/* A wash inset from the edges marks the item under the pointer: the glass
	   swells as a whole, so this is what says which part you are on. */
	.fancy-smoked-group-item::after {
		content: "";
		position: absolute;
		inset: 4px;
		border-radius: inherit;
		background: var(--sg-line-07);
		opacity: 0;
		transition: opacity var(--ft-duration-fast, 150ms)
			var(--ft-ease-inout, cubic-bezier(0.4, 0, 0.2, 1));
		pointer-events: none;
	}

	/* Pointer hover only: a tap leaves :hover stuck on touch screens. */
	@media (hover: hover) and (pointer: fine) {
		.fancy-smoked-group-item:hover:not(:disabled)::after {
			opacity: 1;
		}
	}

	/* The ring sits inside the item, where it is always over dark glass. */
	.fancy-smoked-group-item:focus-visible {
		outline: 2px solid var(--sg-ring);
		outline-offset: -4px;
	}

	/* Past the shape cap, or outside a group: a CSS glass of its own. */
	.fancy-smoked-group-item[data-glass-overflow] {
		color: var(--sg-ink);
		background: linear-gradient(180deg, var(--sg-sheen-07), transparent 45%), var(--sg-surface-84);
		box-shadow:
			inset 0 1px 0 var(--sg-edge-top-20),
			inset 0 0 0 1px var(--sg-edge-16);
	}

	@media (forced-colors: active) {
		.fancy-smoked-group-item,
		.fancy-smoked-group-item[data-glass-overflow] {
			color: ButtonText;
			background: ButtonFace;
			box-shadow: none;
		}

		.fancy-smoked-group-item:focus-visible {
			outline-color: Highlight;
		}
	}
</style>
