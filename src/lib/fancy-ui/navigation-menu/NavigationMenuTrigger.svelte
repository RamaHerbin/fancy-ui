<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLButtonAttributes } from "svelte/elements";

	export interface NavigationMenuTriggerOwnProps {
		/** The trigger's label. */
		children?: Snippet;
		/** Additional CSS classes. */
		class?: string;
		/** Element reference. */
		ref?: HTMLButtonElement | null;
	}

	/** Native `<button>` attributes and listeners are forwarded to the trigger; `id`, `aria-expanded`, `aria-controls` and `tabindex` stay the component's. A forwarded `disabled` leaves the roving order and makes the trigger inert. */
	export type NavigationMenuTriggerProps = NavigationMenuTriggerOwnProps &
		Omit<HTMLButtonAttributes, keyof NavigationMenuTriggerOwnProps>;
</script>

<script lang="ts">
	import { getContext } from "svelte";
	import { cn } from "$lib/utils.js";
	import { NAVIGATION_MENU_KEY, type NavigationMenuContext } from "./types.js";
	import { NAVIGATION_MENU_ITEM_KEY, type NavigationMenuItemContext } from "./types.js";

	let {
		children,
		class: className,
		ref = $bindable(null),
		onclick,
		onpointerenter,
		onpointerleave,
		onkeydown,
		...rest
	}: NavigationMenuTriggerProps = $props();

	const item = getContext<NavigationMenuItemContext>(NAVIGATION_MENU_ITEM_KEY);
	const root = getContext<NavigationMenuContext>(NAVIGATION_MENU_KEY);

	const isOpen = $derived(root.value === item.value);
	const tabIndexAttr = $derived(root.focusedValue === item.value ? 0 : -1);

	// A forwarded native `disabled` keeps the trigger out of the roving order
	// (a disabled button cannot take focus, so it must never hold the tab
	// stop) and makes it inert: none of its handlers open, move or call the
	// consumer's listener.
	const disabled = $derived(Boolean(rest.disabled));

	$effect(() => {
		if (disabled) return;
		return root.registerTrigger(item.value);
	});

	// Click is immediate, no hover-intent delay — an explicit click is
	// already the user's decision, there is no "did they mean it" travel to
	// protect against the way there is for a pointer merely passing over the
	// row.
	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		if (disabled) return;
		handleClickCore();
		(onclick as ((e: typeof event) => void) | null | undefined)?.(event);
	}

	function handleClickCore() {
		root.toggle(item.value);
		root.focus(item.value);
		// Deliberate, not incidental, the same reasoning as ToggleGroupItem: a
		// plain `<button>` is only guaranteed to take focus on click in some
		// browsers (macOS Safari notably does not, by default). Without this,
		// clicking a trigger would open its panel but leave the roving tab
		// stop — and DOM focus — wherever it last was.
		ref?.focus();
	}

	function handlePointerEnter(
		event: PointerEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		if (disabled) return;
		handlePointerEnterCore();
		(onpointerenter as ((e: typeof event) => void) | null | undefined)?.(event);
	}

	function handlePointerEnterCore() {
		root.scheduleOpen(item.value);
	}

	function handlePointerLeave(
		event: PointerEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		// Leaving still schedules the close (the trigger can turn disabled while
		// its panel is open); only the consumer listener is guarded.
		handlePointerLeaveCore();
		if (disabled) return;
		(onpointerleave as ((e: typeof event) => void) | null | undefined)?.(event);
	}

	function handlePointerLeaveCore() {
		root.scheduleClose();
	}

	// There is deliberately no `onfocus` handler opening the panel here. A
	// keyboard user tabbing *past* a trigger on their way elsewhere must not
	// open it — only Enter/Space/ArrowDown, an explicit request, does that.
	// It also happens to be exactly what keeps Escape well-behaved: closing
	// returns focus to this trigger (see `close()`), and if focus opened the
	// panel, that same programmatic refocus would reopen it immediately —
	// the pointer-and-keyboard fight the panel's own test file pins down.
	function handleKeydown(
		event: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		if (disabled) return;
		handleKeydownCore(event);
		(onkeydown as ((e: typeof event) => void) | null | undefined)?.(event);
	}

	function handleKeydownCore(event: KeyboardEvent) {
		switch (event.key) {
			case "Enter":
			case " ":
			case "ArrowDown":
				event.preventDefault();
				root.open(item.value);
				root.focus(item.value);
				root.requestFocus(item.value);
				break;
			case "ArrowRight":
				event.preventDefault();
				root.move(item.value, 1);
				break;
			case "ArrowLeft":
				event.preventDefault();
				root.move(item.value, -1);
				break;
			case "Home":
				event.preventDefault();
				root.moveToEdge("first");
				break;
			case "End":
				event.preventDefault();
				root.moveToEdge("last");
				break;
		}
	}

	const classes = $derived(
		cn(
			"ft-navigation-menu-trigger text-muted-foreground inline-flex cursor-pointer items-center gap-1 rounded-[8px] px-[14px] py-[8px] text-[13px] font-medium transition-colors",
			"hover:bg-accent hover:text-accent-foreground focus-visible:outline-none",
			isOpen && "bg-accent text-accent-foreground",
			className
		)
	);
</script>

<button
	{...rest}
	bind:this={ref}
	type="button"
	id={item.triggerId}
	data-ft-nav-trigger
	data-value={item.value}
	class={classes}
	aria-expanded={isOpen}
	aria-controls={isOpen ? item.contentId : undefined}
	tabindex={tabIndexAttr}
	onclick={handleClick}
	onpointerenter={handlePointerEnter}
	onpointerleave={handlePointerLeave}
	onkeydown={handleKeydown}
>
	{@render children?.()}
	<span class="ft-navigation-menu-caret" aria-hidden="true">▾</span>
</button>

<style>
	/*
	 * Reduced motion keeps the whole rotation, not just its transition, out of
	 * the base rule set — the caret is decorative (open/closed state is
	 * already carried by `aria-expanded`), so under reduced motion it simply
	 * stays put rather than only losing the animated easing between states.
	 */
	@media (prefers-reduced-motion: no-preference) {
		.ft-navigation-menu-caret {
			display: inline-block;
			transition: transform 150ms ease;
		}

		.ft-navigation-menu-trigger[aria-expanded="true"] .ft-navigation-menu-caret {
			transform: rotate(180deg);
		}
	}

	/*
	 * Keyboard focus ring — the same 3px accent halo Button and Toggle draw. The
	 * accent has no semantic token, so it is declared locally with the same
	 * light-dark() fallback those components use. This rule is unlayered, so it
	 * wins over the layered `focus-visible:outline-none` utility on the element.
	 */
	.ft-navigation-menu-trigger:focus-visible {
		--ft-navigation-menu-focus-accent: var(
			--ft-accent,
			light-dark(oklch(0.5432 0.2528 300.22), oklch(0.604 0.2606 301.75))
		);
		box-shadow: 0 0 0 3px
			color-mix(in oklab, var(--ft-navigation-menu-focus-accent) 35%, transparent);
	}

	/* A forced-colors palette discards every box-shadow, so a real outline
	   carries the focus cue there instead. */
	@media (forced-colors: active) {
		.ft-navigation-menu-trigger:focus-visible {
			outline: 2px solid Highlight;
			outline-offset: 2px;
		}
	}
</style>
